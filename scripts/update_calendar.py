"""Refresh the coming dates on the News page. Run with: python -m scripts.update_calendar

Writes data/calendar.json. Each source is read on its own. If one fails, its old dates stay with the
day they were last read, the others are still updated, and the script ends with an error.
"""

import json
import sys
import urllib.request
from datetime import date, timedelta
from pathlib import Path

from analytics.events import (
    KINDS, MONTHS, next_month_link, parse_auctions, parse_holidays, parse_meetings, parse_minutes, parse_reports,
)

FILE = Path(__file__).resolve().parent.parent / "data" / "calendar.json"
FED, NY_FED = "https://www.federalreserve.gov", "https://www.newyorkfed.org"
MEETINGS = f"{FED}/monetarypolicy/fomccalendars.htm"
AUCTIONS = "https://home.treasury.gov/system/files/221/Tentative-Auction-Schedule.xml"
REPORTS = f"{NY_FED}/research/calendars/nationalecon_cal.html"
SOON = 45  # days


def download(url):
    request = urllib.request.Request(url, headers={"User-Agent": "calendar-reader/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def read_page(url):
    return download(url).decode("utf-8", "replace")


def fed_dates(today):
    """Meetings for as long as the Fed has planned them, and minutes for this month and the next."""
    dates = parse_meetings(read_page(MEETINGS))
    for year, month in [(today.year, today.month), (today.year + today.month // 12, today.month % 12 + 1)]:
        page = read_page(f"{FED}/newsevents/{year}-{MONTHS[month - 1].lower()}.htm")
        dates += parse_minutes(page, year, month)
    return dates


def auction_dates(today):
    schedule = download(AUCTIONS)
    holidays = [{**h, "kind": "holiday", "source": "treasury"} for h in parse_holidays(schedule)]
    return parse_auctions(schedule) + holidays


def report_dates(today):
    """This month and the next two, by following the link to the next month."""
    page, dates = read_page(REPORTS), []
    for step in range(3):
        if step:
            page = read_page(NY_FED + next_month_link(page))
        month, reports = parse_reports(page)
        expected = today.year * 12 + today.month + step
        # On the first day of a month the page may still show the old one.
        if month[0] * 12 + month[1] not in (expected, expected - 1):
            raise ValueError(f"The New York Fed's calendar shows {month}")
        dates += reports
    return dates


# id, name, the page a visitor can check, and how we read it
SOURCES = [
    ("fed", "Federal Reserve", MEETINGS, fed_dates),
    ("treasury", "US Treasury", AUCTIONS, auction_dates),
    ("nyfed", "New York Fed", REPORTS, report_dates),
]


def build(today, old):
    """Read every source. Returns the new calendar and a list of problems."""
    sources, events, problems = [], [], []
    for key, name, url, read in SOURCES:
        try:
            own = [e for e in read(today) if e["date"] >= today.isoformat()]
            if not any(e["kind"] != "holiday" for e in own):
                raise ValueError("no coming date found")
            checked, ok = today.isoformat(), True
        except Exception as problem:  # a network error, or a page that changed its layout
            problems.append(f"{name}: {problem}")
            own = [e for e in old["events"] + old["holidays"] if e["source"] == key and e["date"] >= today.isoformat()]
            checked, ok = next((s["checked"] for s in old["sources"] if s["id"] == key), None), False
        events += own
        sources.append({"id": key, "name": name, "url": url, "ok": ok, "checked": checked})
    holidays = sorted((e for e in events if e["kind"] == "holiday"), key=lambda e: e["date"])
    events = sorted((e for e in events if e["kind"] != "holiday"), key=lambda e: (e["date"], e["time"] or "24:00", e["title"]))
    # The two biggest reports. The New York Fed adds their dates later than its own, and the page says so.
    limit = (today + timedelta(days=SOON)).isoformat()
    unlisted = [KINDS[k]["title"] for k in ("jobs", "cpi") if not any(e["kind"] == k and e["date"] <= limit for e in events)]
    texts = {k: {name: KINDS[k][name] for name in ("group", "weight", "what", "surprise")} for k in sorted({e["kind"] for e in events})}
    return {"checked": today.isoformat(), "sources": sources, "kinds": texts, "unlisted": unlisted,
            "holidays": holidays, "events": events}, problems


def main():
    old = json.loads(FILE.read_text()) if FILE.exists() else {"sources": [], "holidays": [], "events": []}
    calendar, problems = build(date.today(), old)
    for source in calendar["sources"]:
        count = sum(e["source"] == source["id"] for e in calendar["events"])
        print(f"{source['name']}: {'read' if source['ok'] else 'FAILED'}, {count} coming dates")
    if len(problems) == len(SOURCES):
        sys.exit("No source could be read, so data/calendar.json was left alone.\n" + "\n".join(problems))
    FILE.write_text(json.dumps(calendar, indent=1) + "\n")
    if problems:
        sys.exit("\n".join(problems))


if __name__ == "__main__":
    main()
