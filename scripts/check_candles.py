"""Check every candle on the site a second time. Run with: python -m scripts.check_candles

The site reads Treasury's XML and builds its candles in analytics/candles.py. This script downloads Treasury's
CSV files instead, with the original files of the New York Fed and the Federal Reserve, and builds every candle
again with its own code. Then it compares the two. It also compares public/daily.csv, cell by cell.

It imports nothing from analytics/ on purpose. A mistake in there would show up here as a difference.
It changes no files, and stops with an error if anything is different.
"""

import csv
import io
import json
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parent.parent
TREASURY = (
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/"
    "{year}/all?type={kind}&field_tdr_date_value={year}&_format=csv"
)
SOFR = "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2018-04-01&endDate={today}"
SPREAD = "https://www.federalreserve.gov/econres/notes/feds-notes/ebp_csv.csv"
DISTRESS = "https://www.newyorkfed.org/medialibrary/research/interactives/data/cmdi/cmdi_interactive_data.xlsx"
MATURITIES = {
    "1M": "1mo", "2M": "2mo", "3M": "3mo", "4M": "4mo", "6M": "6mo", "1Y": "1yr", "2Y": "2yr",
    "3Y": "3yr", "5Y": "5yr", "7Y": "7yr", "10Y": "10yr", "20Y": "20yr", "30Y": "30yr",
}
CENT = Decimal("0.01")


def download(url):
    request = Request(url, headers={"User-Agent": "fixed-income-desk-toolkit"})
    with urlopen(request, timeout=60) as reply:
        return reply.read()


def treasury(kind):
    """{date: {"10yr": Decimal, ...}} for every day since 2006, from one CSV file a year."""
    urls = [TREASURY.format(year=year, kind=kind) for year in range(2006, date.today().year + 1)]
    with ThreadPoolExecutor(4) as pool:
        files = [raw.decode("utf-8-sig") for raw in pool.map(download, urls)]
    days = {}
    for row in (row for file in files for row in csv.DictReader(io.StringIO(file))):
        day = datetime.strptime(row.pop("Date"), "%m/%d/%Y").date().isoformat()
        # The headings changed over the years, from "10 YR" to "10 Yr".
        days[day] = {name.lower().replace(" ", ""): Decimal(cell) for name, cell in row.items() if cell not in ("", "N/A", None)}
    return days


def distress(raw):
    """The New York Fed's spreadsheet, read as the zip file of XML that it is. Returns one dictionary per week."""
    space = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    book = zipfile.ZipFile(io.BytesIO(raw))
    words = ["".join(part.text or "" for part in item.iter(space + "t")) for item in ElementTree.fromstring(book.read("xl/sharedStrings.xml"))]
    rows = []
    for row in ElementTree.fromstring(book.read("xl/worksheets/sheet1.xml")).iter(space + "row"):
        cells = {}
        for cell in row:
            value = cell.find(space + "v")
            if value is not None:
                column = cell.get("r").rstrip("0123456789")
                cells[column] = words[int(value.text)] if cell.get("t") == "s" else value.text
        rows.append(cells)
    names = rows[0]
    return [{names[column]: value for column, value in row.items() if column in names} for row in rows[1:]]


def official_lines():
    """The 13 lines of the chart desk as {date: Decimal}, oldest first, plus the two sets of Treasury yields."""
    nominal, real = treasury("daily_treasury_yield_curve"), treasury("daily_treasury_real_yield_curve")

    def line(days, name):
        return {day: days[day][name] for day in sorted(days) if name in days[day]}

    def gap(long, short, times):
        return {day: (long[day] - short[day]) * times for day in long if day in short}

    lines = {name.lower(): line(nominal, MATURITIES[name]) for name in ("3M", "2Y", "5Y", "10Y", "30Y")}
    lines["real10y"] = line(real, "10yr")
    lines["2s10s"] = gap(lines["10y"], lines["2y"], 100)
    lines["5s30s"] = gap(lines["30y"], lines["5y"], 100)
    lines["breakeven10y"] = gap(lines["10y"], lines["real10y"], 1)

    rates = json.loads(download(SOFR.format(today=date.today())), parse_float=Decimal)["refRates"]
    lines["sofr"] = {rate["effectiveDate"]: Decimal(rate["percentRate"]) for rate in reversed(rates) if "percentRate" in rate}

    months = csv.DictReader(io.StringIO(download(SPREAD).decode("utf-8-sig")))
    lines["spread"] = {month["date"]: two_places(Decimal(month["gz_spread"]) * 100) for month in months if month["gz_spread"]}

    weeks = distress(download(DISTRESS))
    for name, column in (("distress-hy", "HY CMDI"), ("distress-ig", "IG CMDI")):
        # Excel counts days from December 30, 1899.
        lines[name] = {
            (date(1899, 12, 30) + timedelta(days=int(week["eow_friday"]))).isoformat(): two_places(Decimal(week[column]))
            for week in weeks if week.get("eow_friday") and week.get(column)
        }
    return lines, nominal, real


def two_places(number):
    return number.quantize(CENT, ROUND_HALF_UP)


def build(line, period):
    """[start, end, open, high, low, close] for each period."""
    def bucket(day):
        when = date.fromisoformat(day)
        return {
            "week": when - timedelta(days=when.weekday()),  # the Monday
            "month": (when.year, when.month),
            "quarter": (when.year, (when.month - 1) // 3),
            "year": when.year,
        }[period]

    result, inside, before = [], [], None
    days = list(line)
    for place, day in enumerate(days):
        inside.append(day)
        last = place == len(days) - 1 or bucket(days[place + 1]) != bucket(day)
        if last:
            numbers = [line[each] for each in inside]
            start = numbers[0] if before is None else before
            result.append([inside[0], day, start, max(start, *numbers), min(start, *numbers), numbers[-1]])
            before, inside = numbers[-1], []
    return result


def check_candles(lines):
    checked = different = 0
    for path in sorted((ROOT / "data" / "candles").glob("*.json")):
        ours = json.loads(path.read_text(), parse_float=Decimal)["periods"]
        newest = max(candles[-1][1] for candles in ours.values())  # an official file may have a newer day than the site
        line = {day: number for day, number in lines[path.stem].items() if day <= newest}
        for period, candles in ours.items():
            theirs = build(line, period)
            wrong = [(a[:6], b) for a, b in zip(candles, theirs) if a[:6] != b]
            missing = abs(len(candles) - len(theirs))
            checked += len(theirs)
            different += len(wrong) + missing
            print(f"{path.stem:13} {period:8} {len(theirs):5} candles, {len(wrong) + missing} different")
            for site, official in wrong[:3]:
                print("   on the site:", *site, "\n   official:   ", *official)
    return checked, different


def check_daily(lines, nominal, real):
    with open(ROOT / "public" / "daily.csv", newline="") as file:
        rows = {row["date"]: row for row in csv.DictReader(file)}
    checked = different = 0
    for day, row in rows.items():
        for name, cell in row.items():
            if name == "date":
                continue
            if name == "SOFR":
                official = lines["sofr"].get(day)
            elif name.endswith(" real"):
                official = real.get(day, {}).get(MATURITIES[name.removesuffix(" real")])
            else:
                official = nominal.get(day, {}).get(MATURITIES[name])
            checked += 1
            if (Decimal(cell) if cell else None) != official:
                different += 1
                print("   daily.csv", day, name, "on the site:", cell or "empty", "official:", official)
    # A day without a single yield is skipped: Treasury's file has one, for the holiday of October 11, 2010.
    lost = [day for day, yields in nominal.items() if yields and day <= max(rows) and day not in rows]
    if lost:
        print("   daily.csv has no line for", *lost)
    return len(rows), checked, different + len(lost)


if __name__ == "__main__":
    lines, nominal, real = official_lines()
    candles, wrong_candles = check_candles(lines)
    days, cells, wrong_cells = check_daily(lines, nominal, real)
    print(f"{candles:,} candles checked, {wrong_candles} different.")
    print(f"{cells:,} daily numbers on {days:,} days checked, {wrong_cells} different.")
    sys.exit(1 if wrong_candles or wrong_cells else 0)
