"""Read the dates that move bonds from three official calendars.

  Federal Reserve   when its rate-setting committee (the FOMC) meets and publishes its minutes
  US Treasury       the tentative schedule of auctions
  New York Fed      when economic reports come out, such as inflation and jobs

No date is typed in by hand. When a page does not look the way we expect, we stop with an error
instead of guessing. The website then keeps the last dates that were read well.
"""

import re
import xml.etree.ElementTree as ET
from datetime import date
from html import unescape

MONTHS = "January February March April May June July August September October November December".split()

# What each kind of event is, and which way a surprise usually pushes yields. A rising yield means a
# falling bond price. weight is our own judgement of how much it tends to matter: 3 is most, 1 is least.
KINDS = {
    "fomc": {"title": "Fed decision", "short": "Fed", "group": "fed", "weight": 3,
             "what": "The Fed's rate-setting committee meets for two days and says what it will do with its interest rate.",
             "surprise": "Short yields usually rise if the Fed sounds more worried about inflation than traders expected, and fall if it sounds readier to cut rates."},
    "minutes": {"title": "Fed minutes", "short": "Minutes", "group": "fed", "weight": 2,
                "what": "A longer written record of the last Fed meeting. It shows what members agreed and disagreed on.",
                "surprise": "Short yields tend to rise if more members leaned toward higher rates than traders thought, and fall if more leaned toward cuts."},
    "auction": {"title": "Auction", "short": "", "group": "auction", "weight": 1,
                "what": "The US government borrows by selling new notes to the investors who accept the lowest yields.",
                "surprise": "Weak demand usually pushes yields up, because the government has to pay more to borrow. Strong demand tends to pull them down."},
    "long-auction": {"title": "Auction", "short": "", "group": "auction", "weight": 2,
                     "what": "The US government borrows for ten years or more. This is where buyers show what they want to be paid for a long wait.",
                     "surprise": "Weak demand usually pushes long yields up, and strong demand tends to pull them down. Mortgage rates often lean the same way."},
    "tips": {"title": "Auction", "short": "TIPS", "group": "auction", "weight": 1,
             "what": "The US government sells bonds whose value rises with consumer prices.",
             "surprise": "Weak demand usually pushes real yields up, which are the yields left after inflation. Strong demand tends to pull them down."},
    "jobs": {"title": "Jobs report", "short": "Jobs", "group": "report", "weight": 3,
             "what": "How many jobs employers added last month, what they paid, and how many people were out of work.",
             "surprise": "More jobs than expected usually push yields up, because rate cuts look less likely. Fewer usually pull them down."},
    "cpi": {"title": "Consumer prices (CPI)", "short": "CPI", "group": "report", "weight": 3,
            "what": "How much the prices that households pay went up last month and over the past year.",
            "surprise": "Higher inflation than expected usually pushes yields up. Lower inflation usually pulls them down."},
    "pce": {"title": "Household spending and PCE prices", "short": "PCE", "group": "report", "weight": 2,
            "what": "What people earned and spent last month, with the price measure the Fed uses for its 2% inflation goal.",
            "surprise": "Higher inflation than expected usually pushes yields up. Lower inflation usually pulls them down."},
    "ppi": {"title": "Producer prices (PPI)", "short": "PPI", "group": "report", "weight": 2,
            "what": "How much the prices that businesses get for their goods and services went up last month.",
            "surprise": "A bigger rise than expected tends to push yields up, because shop prices may follow. A smaller one tends to pull them down."},
    "gdp": {"title": "Economic growth (GDP)", "short": "GDP", "group": "report", "weight": 2,
            "what": "How fast the whole US economy grew in the last quarter. Each quarter is published three times, with corrections.",
            "surprise": "Faster growth than expected tends to push yields up, and slower growth tends to pull them down. The first release usually matters most."},
    "retail": {"title": "Retail sales", "short": "Retail", "group": "report", "weight": 2,
               "what": "How much shops, restaurants and online stores sold last month.",
               "surprise": "Stronger sales than expected tend to push yields up, and weaker sales tend to pull them down."},
    "factories": {"title": "Factory survey (ISM)", "short": "ISM", "group": "report", "weight": 2,
                  "what": "Factory managers across the country say whether business is better or worse. Above 50 means more growth than decline.",
                  "surprise": "A higher number than expected tends to push yields up, and a lower one tends to pull them down."},
    "services": {"title": "Services survey (ISM)", "short": "ISM", "group": "report", "weight": 2,
                 "what": "Managers of shops, hospitals, banks and other services say whether business is better or worse. Above 50 means more growth than decline.",
                 "surprise": "A higher number than expected tends to push yields up, and a lower one tends to pull them down."},
    "openings": {"title": "Job openings (JOLTS)", "short": "JOLTS", "group": "report", "weight": 2,
                 "what": "How many jobs were open, and how many people were hired, laid off or quit.",
                 "surprise": "More openings than expected tend to push yields up, because workers are in demand. Fewer tend to pull them down."},
    "claims": {"title": "New jobless claims", "short": "Claims", "group": "report", "weight": 1,
               "what": "How many people asked for unemployment pay for the first time last week.",
               "surprise": "More claims than expected tend to pull yields down, because the job market looks weaker. One week rarely matters much."},
    "expectations": {"title": "What households expect of inflation", "short": "Survey", "group": "report", "weight": 1,
                     "what": "The New York Fed asks households how fast they think prices will rise over the next years.",
                     "surprise": "If people expect more inflation than before, yields may edge up. If they expect less, yields may ease. The effect is usually small."},
    "empire": {"title": "New York factory survey", "short": "Empire", "group": "report", "weight": 1,
               "what": "Factories in New York State say whether business is better or worse. It is one of the first signs of how a month went.",
               "surprise": "A higher number than expected can push yields up a little, and a lower one can pull them down. The effect is usually small."},
}

# How the New York Fed's calendar starts the name of each report we show
REPORTS = {
    "Employment Situation": "jobs", "Consumer Price Index": "cpi", "Personal Income": "pce", "Producer Price Index": "ppi",
    "Gross Domestic Product": "gdp", "Advance Retail Sales": "retail", "ISM Manufacturing": "factories",
    "ISM Non-Manufacturing": "services", "JOLTS": "openings", "Initial Claims": "claims",
    "Survey of Consumer Expectations": "expectations", "Empire State Manufacturing": "empire",
}


def event(day, kind, source, time=None, **more):
    """One date for the website. time is New York time on a 24-hour clock, or None when the source gives none."""
    return {"date": day.isoformat(), "time": time, "kind": kind, "title": KINDS[kind]["title"],
            "short": KINDS[kind]["short"], "source": source, **more}


def month_number(name):
    return next(i for i, month in enumerate(MONTHS, 1) if month.startswith(name.strip()[:3]))


def parse_meetings(page):
    """Regular Fed meetings from federalreserve.gov/monetarypolicy/fomccalendars.htm.

    A star after the days means the Fed also publishes its own forecasts. Rows with a note in brackets,
    such as "22 (notation vote)", are not regular meetings, so they are skipped.
    """
    parts = re.split(r">(\d{4}) FOMC Meetings<", page)
    row = r'fomc-meeting__month[^>]*>\s*<strong>([^<]+)</strong>.*?fomc-meeting__date[^>]*>([^<]+)<'
    meetings = []
    for year, panel in zip(parts[1::2], parts[2::2]):
        for months, days in re.findall(row, panel, re.S):
            if "(" in days:
                continue
            found = re.fullmatch(r"(\d{1,2})-(\d{1,2})(\*?)", days.strip())
            if not found:
                raise ValueError(f"Cannot read the days '{days.strip()}' of a meeting in {year}")
            first, _, last = months.partition("/")  # "Apr/May" when a meeting runs into the next month
            starts = date(int(year), month_number(first), int(found[1]))
            decision = date(int(year), month_number(last or first), int(found[2]))
            if (decision - starts).days != 1:
                raise ValueError(f"A meeting from {starts} to {decision} is not two days long")
            meeting = event(decision, "fomc", "fed", starts=starts.isoformat())
            if found[3]:
                meeting["title"] = "Fed decision and forecasts"
            meetings.append(meeting)
    if not meetings:
        raise ValueError("No Fed meeting found")
    return meetings


def parse_minutes(page, year, month):
    """The days when the Fed publishes minutes, from one of its monthly pages. Often there is none."""
    if f"Calendar: {MONTHS[month - 1]} {year}" not in page:
        raise ValueError(f"This is not the Fed's page for {MONTHS[month - 1]} {year}")
    row = (r"<p>(\d{1,2}):(\d{2}) ([ap])\.m\.</p>\s*</div>\s*<div class=\"col-xs-7\">\s*<p>FOMC Minutes</p>"
           r".*?<div class=\"col-xs-3\">\s*<p>(\d{1,2})</p>")
    return [
        event(date(year, month, int(day)), "minutes", "fed", f"{int(hour) % 12 + (12 if half == 'p' else 0):02}:{minute}")
        for hour, minute, half, day in re.findall(row, page, re.S)
    ]


def parse_auctions(xml_bytes):
    """Auctions of ordinary and inflation-protected notes and bonds, from Treasury's schedule.

    Bills are sold every week and floating-rate notes follow the bill rate, so both are left out.
    """
    auctions = []
    for row in ET.fromstring(xml_bytes).iter("AuctionCalendarDate"):
        if row.find("HolidayName") is not None:
            continue  # parse_holidays reads these
        kind = row.findtext("SecurityType")
        if kind not in ("BILL", "NOTE", "BOND"):
            raise ValueError(f"Unknown type of security: {kind}")
        if kind == "BILL" or row.findtext("FloatingRate") == "Y":
            continue
        years = int(re.fullmatch(r"(\d+)-Year", row.findtext("SecurityTermWeekYear"))[1])
        day = date.fromisoformat(row.findtext("AuctionDate"))
        if row.findtext("TIPS") == "Y":
            auction = event(day, "tips", "treasury")
            auction["title"] = f"Auction of {years}-year inflation-protected {kind.lower()}s (TIPS)"
        else:
            auction = event(day, "long-auction" if years >= 10 else "auction", "treasury")
            auction.update(title=f"Auction of {years}-year {kind.lower()}s", short=f"{years}-year")
        auctions.append(auction)
    if not auctions:
        raise ValueError("No auction found")
    return auctions


def parse_holidays(xml_bytes):
    """Public holidays that Treasury lists between its auctions."""
    rows = ET.fromstring(xml_bytes).iter("AuctionCalendarDate")
    return [{"date": date.fromisoformat(row.findtext("HolidayDate")).isoformat(), "name": row.findtext("HolidayName")}
            for row in rows if row.find("HolidayName") is not None]


def read_entries(cell, day):
    """The names and times inside one day of the New York Fed's calendar."""
    # Without its tags a day reads: name, name, (08:30), name, (10:00). A name can be cut in two by a tag.
    parts = [" ".join(unescape(part).split()) for part in re.split(r"<[^>]*>", cell)]
    entries, name = [], ""
    for part in [p for p in parts if p][1:]:  # the first part is the number of the day
        time = re.fullmatch(r"\((\d{2}:\d{2})\)", part)
        if time:
            entries.append((name.strip(), time[1]))
            name = ""
        else:
            name += f" {part}"
    if name or any(not name for name, _ in entries):
        raise ValueError(f"Cannot read the reports on {day}")
    return entries


def parse_reports(page):
    """One month of newyorkfed.org/research/calendars. Returns (year, month) and the reports we show.

    The page is a table with a column for each weekday. We check that every day sits under its own weekday.
    """
    heading = re.search(rf">\s*({'|'.join(MONTHS)})\s+(\d{{4}})\s*<", page)
    if not heading:
        raise ValueError("The New York Fed's calendar has no month in its heading")
    year, month = int(heading[2]), month_number(heading[1])
    reports, days = [], 0
    for week in re.findall(r'<tr valign="top">(.*?)</tr>', page, re.S):
        cells = re.findall(r"<td\b[^>]*>(.*?)</td>", week, re.S)[1:6]  # the first and last cells are margins
        for column, cell in enumerate(cells):
            number = re.match(r"\s*<div>\s*(\d{2})\b", cell)
            if not number:
                continue
            day = date(year, month, int(number[1]))
            if day.weekday() != column:
                raise ValueError(f"{day} is in the wrong column of the New York Fed's calendar")
            days += 1
            for name, time in read_entries(cell, day):
                kind = next((kind for start, kind in REPORTS.items() if name.startswith(start)), None)
                if kind:
                    reports.append(event(day, kind, "nyfed", time))
    if days < 20:  # every month has at least 20 weekdays
        raise ValueError(f"Only {days} weekdays found in the New York Fed's calendar")
    return (year, month), reports


def next_month_link(page):
    """The address behind "NEXT MONTH" on the New York Fed's calendar."""
    found = re.search(r'<a\b[^>]*href="(/research/calendars/[\w-]+\.html)"[^>]*>\s*NEXT MONTH', page)
    if not found:
        raise ValueError("The New York Fed's calendar has no link to the next month")
    return found[1]
