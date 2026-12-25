"""Refresh the official projections. Run with: python -m scripts.update_projections

Writes data/projections.json, from two free official sources:
  sep        the Federal Reserve's Summary of Economic Projections, four times a year
  recession  the New York Fed's recession probability from the yield curve, monthly

If a source fails, or its layout changes, its last good numbers stay in the file
and this script ends with an error so that the problem is noticed.
"""

import json
import re
import statistics
import sys
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

FILE = Path(__file__).resolve().parent.parent / "data" / "projections.json"
FED = "https://www.federalreserve.gov/monetarypolicy/"
CALENDAR_URL = FED + "fomccalendars.htm"
RECESSION_URL = "https://www.newyorkfed.org/medialibrary/media/research/capital_markets/allmonth.xls"
VARIABLES = ["Change in real GDP", "Unemployment rate", "PCE inflation", "Core PCE inflation",
             "Federal funds rate"]


def main():
    content = json.loads(FILE.read_text()) if FILE.exists() else {}
    failed = False
    for name, fetch in (("sep", fetch_sep), ("recession", fetch_recession)):
        try:
            content[name] = fetch()
            print(f"Updated {name}")
        except Exception as problem:  # any failure keeps the old numbers
            failed = True
            print(f"FAILED {name}, so its old numbers were kept: {problem!r}", file=sys.stderr)
    FILE.write_text(json.dumps(content, separators=(",", ":")) + "\n")
    if failed:
        raise SystemExit(1)


def download(url):
    request = urllib.request.Request(url, headers={"User-Agent": "desk-toolkit/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


# ---------- The Fed's projections ----------

def fetch_sep():
    page = newest_sep_page(download(CALENDAR_URL).decode("utf-8"))
    return {"url": FED + page, **parse_sep(download(FED + page).decode("utf-8"), page)}


def newest_sep_page(calendar_html):
    """The dates are in the file names, so the last name in order is the newest."""
    pages = re.findall(r"fomcprojtabl\d{8}\.htm", calendar_html)
    if not pages:
        raise ValueError("No projections link on the Fed's calendar page.")
    return max(pages)


class Tables(HTMLParser):
    """Collect every table on a page as rows of plain text. Footnote marks are skipped."""

    def __init__(self):
        super().__init__()
        self.tables, self.in_cell, self.in_note = [], False, False

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self.tables.append([])
        elif tag == "tr" and self.tables:
            self.tables[-1].append([])
        elif tag in ("td", "th") and self.tables and self.tables[-1]:
            self.tables[-1][-1].append("")
            self.in_cell = True
        elif tag == "sup":
            self.in_note = True

    def handle_endtag(self, tag):
        if tag in ("td", "th"):
            self.in_cell = False
        elif tag == "sup":
            self.in_note = False

    def handle_data(self, text):
        if self.in_cell and not self.in_note:
            self.tables[-1][-1][-1] += text


def read_tables(html):
    reader = Tables()
    reader.feed(html)
    return [[[" ".join(cell.split()).rstrip("*") for cell in row] for row in table] for table in reader.tables]


def parse_sep(html, page):
    """Read Table 1 and the dot plot. Anything unexpected raises an error."""
    tables = read_tables(html)
    table = next((t for t in tables if t and [c.lower() for c in t[0]] ==
                  ["variable", "median", "central tendency", "range"]), None)
    if table is None:
        raise ValueError("Table 1 was not found.")

    # The second row repeats the years three times: median, central tendency, range
    size = len(table[1]) // 3
    years = table[1][:size]
    if table[1] != years * 3 or years[-1].lower() != "longer run" \
            or not all(re.fullmatch(r"20\d\d", y) for y in years[:-1]):
        raise ValueError(f"The years in Table 1 changed: {table[1]}")

    rows = []
    for name in VARIABLES:
        place = next((i for i, row in enumerate(table) if row[0].lower() == name.lower()), None)
        if place is None or len(table[place]) != 1 + 3 * size:
            raise ValueError(f"No complete row for {name}.")
        cells = table[place][1:]
        row = {
            "name": name,
            "median": [number(c) for c in cells[:size]],
            "central": [low_high(c) for c in cells[size:2 * size]],
            "range": [low_high(c) for c in cells[2 * size:]],
        }
        check_order(row, years)
        # The line below shows what the same people said last time
        before = table[place + 1] if place + 1 < len(table) else [""]
        if before[0].endswith("projection") and len(before) == 1 + 3 * size:
            row["before"] = [number(c) for c in before[1:size + 1]]
        rows.append(row)

    date = re.search(r"(\d{4})(\d\d)(\d\d)", page)
    return {"date": "-".join(date.groups()), "years": years, "variables": rows,
            "dots": parse_dots(tables, years, rows[-1]["median"])}


def number(text):
    """'4.1' -> 4.1. An empty cell means the Fed does not collect it."""
    if text in ("", "-", "–"):
        return None
    value = float(text.replace("−", "-"))
    if not -30 < value < 30:
        raise ValueError(f"{value} is not a believable projection.")
    return value


def low_high(text):
    """'2.8–2.9' -> [2.8, 2.9]. '4.1' -> [4.1, 4.1], because everyone agreed."""
    if text in ("", "-", "–"):
        return None
    match = re.fullmatch(r"([-−]?[\d.]+)(?:\s*(?:–|-|to)\s*([-−]?[\d.]+))?", text)
    if not match:
        raise ValueError(f"Cannot read the range {text!r}.")
    return [number(match[1]), number(match[2] or match[1])]


def check_order(row, years):
    """The range must hold the central tendency, which must hold the median."""
    for year, median, central, full in zip(years, row["median"], row["central"], row["range"]):
        if median is None and central is None and full is None and year.lower() == "longer run":
            continue
        if None in (median, central, full) or not full[0] <= central[0] <= median <= central[1] <= full[1]:
            raise ValueError(f"{row['name']} for {year} does not add up.")


def parse_dots(tables, years, medians):
    """The dot plot: how many officials chose each rate. None if the page has no such table."""
    table = next((t for t in tables if t and t[0][0].lower().startswith("midpoint of target range")), None)
    if table is None:
        return None
    if [c.lower() for c in table[0][1:]] != [y.lower() for y in years]:
        raise ValueError("The dot plot's years do not match Table 1.")
    dots = [[float(row[0]), [int(c) if c else 0 for c in row[1:]]] for row in table[1:]]
    for i, median in enumerate(medians):
        everyone = [rate for rate, counts in dots for _ in range(counts[i])]
        if not everyone or abs(statistics.median(everyone) - median) > 0.1:
            raise ValueError(f"The dots for {years[i]} do not match the published median.")
    return [row for row in dots if any(row[1])]


# ---------- The New York Fed's recession probability ----------

def fetch_recession():
    return {"url": "https://www.newyorkfed.org/research/capital_markets/ycfaq", **read_recession(download(RECESSION_URL))}


def read_recession(xls_bytes):
    import xlrd  # old .xls format, only needed when refreshing data

    book = xlrd.open_workbook(file_contents=xls_bytes)
    sheet = book.sheet_by_index(0)
    names = sheet.row_values(0)
    if not {"Date", "Spread", "Rec_prob", "NBER_Rec"} <= set(names):
        raise ValueError(f"The recession file's columns changed: {names}")
    rows = [dict(zip(names, sheet.row_values(i))) for i in range(1, sheet.nrows)]
    for row in rows:
        row["Date"] = xlrd.xldate_as_datetime(row["Date"], book.datemode).date().isoformat()
    return summarize_recession(rows)


def summarize_recession(rows):
    """Each date is the month being predicted. The curve reading behind it is 12 months older."""
    series = [[r["Date"], round(r["Rec_prob"] * 100, 2)] for r in rows if r["Rec_prob"] != ""]
    known = [r for r in rows if r["Spread"] != ""]
    if len(series) < 700 or not all(0 <= p <= 100 for _, p in series):
        raise ValueError("The recession probabilities look wrong.")
    if series[-1][0][:7] != f"{int(known[-1]['Date'][:4]) + 1}{known[-1]['Date'][4:7]}":
        raise ValueError("The last prediction is not 12 months after the last curve reading.")

    # What the model had said, a year earlier, about each recession
    chance = dict(series)
    record, months = [], []
    for row in known + [{"Date": "", "NBER_Rec": 0}]:
        if row["NBER_Rec"] == 1:
            months.append(row["Date"])
        elif months:
            values = [chance[m] for m in months if m in chance]
            record.append({"start": months[0], "end": months[-1], "first": values[0], "highest": max(values)})
            months = []
    return {
        "through": known[-1]["Date"], "spread": round(known[-1]["Spread"], 2),
        "series": series, "record": record,
        "in_recession": known[-1]["NBER_Rec"] == 1,
    }


if __name__ == "__main__":
    main()
