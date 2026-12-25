"""Refresh the website's data. Run with: python -m scripts.update_data

Writes:
  public/daily.csv    every daily number since 2006, which visitors can download too
  data/treasury.json  the latest curve and the earlier ones it is compared with
  data/history.json   one curve a week since 2006, for the time machine
  data/markets.json   SOFR and corporate credit conditions
  data/candles/       weekly to yearly candles, one file for each line on the chart desk
  data/line_facts.json  where each of those lines stands, and its largest moves
  data/forwards.json  the past of the 5y5y forward rate, and how close it came to what happened

The first run downloads every year. Later runs only download the last two and read the rest from
public/daily.csv. If a download fails, the old files are left untouched.
"""

import csv
import json
from datetime import date
from pathlib import Path

from analytics.candles import candles, range_since
from analytics.curve_moves import (
    curve_days_ago, describe_move, last_curve_each_week, slopes,
)
from analytics.forward_history import forwards_view
from analytics.line_facts import line_facts
from analytics.money_and_credit import (
    AVERAGES_URL, CMDI_URL, EBP_URL, EFFR_URL, SOFR_URL, download, parse_averages,
    parse_bond_premium, parse_distress, parse_funding, percentile,
)
from analytics.treasury import REAL, REAL_TENORS, TENORS, breakeven, download_year, parse_curves, slope_bp

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DAILY = ROOT / "public" / "daily.csv"
FIRST_YEAR = 2006  # the 30-year bond returned to the curve in February 2006
QUARTER = 13  # weeks


LABELS = [label for label, _, _ in TENORS]
REAL_LABELS = [label for label, _, _ in REAL_TENORS]
COLUMNS = ["date", *LABELS, *(f"{label} real" for label in REAL_LABELS), "SOFR"]

# The lines on the chart desk: (file name, title, unit, how to read it from one day of public/daily.csv)
LINES = [
    ("3m", "3-month Treasury", "percent", lambda day: day.get("3M")),
    ("2y", "2-year Treasury", "percent", lambda day: day.get("2Y")),
    ("5y", "5-year Treasury", "percent", lambda day: day.get("5Y")),
    ("10y", "10-year Treasury", "percent", lambda day: day.get("10Y")),
    ("30y", "30-year Treasury", "percent", lambda day: day.get("30Y")),
    ("2s10s", "2s10s slope", "bp", lambda day: slope_bp(day, "2Y", "10Y")),
    ("5s30s", "5s30s slope", "bp", lambda day: slope_bp(day, "5Y", "30Y")),
    ("sofr", "SOFR", "percent", lambda day: day.get("SOFR")),
    ("real10y", "10-year real yield", "percent", lambda day: day.get("10Y real")),
    ("breakeven10y", "10-year breakeven inflation", "percent",
     lambda day: breakeven(day, {"10Y": day["10Y real"]} if "10Y real" in day else {}, "10Y")),
]


def main():
    this_year = date.today().year
    days = read_days()
    for year in range(this_year - 1 if days else FIRST_YEAR, this_year + 1):
        curves = parse_curves(download_year(year))
        if not curves and year < this_year:
            raise SystemExit("Treasury returned no curves, so the old files were kept.")
        for curve in curves:
            days.setdefault(curve["date"], {}).update(curve["yields"])
        for curve in parse_curves(download_year(year, REAL), REAL_TENORS):
            real = {f"{label} real": number for label, number in curve["yields"].items()}
            days.setdefault(curve["date"], {}).update(real)
    funding = parse_funding(download(SOFR_URL), download(EFFR_URL))
    for day in funding:
        days.setdefault(day["date"], {})["SOFR"] = day["sofr"]

    days = dict(sorted(days.items()))
    daily = [curve_on(day, numbers) for day, numbers in days.items() if any(t in numbers for t in LABELS)]
    markets = markets_view(funding)  # the last download, so nothing has been written if it fails

    write_days(days)
    save("treasury.json", latest_view(daily))
    save("history.json", history_view(last_curve_each_week(daily)))
    save("forwards.json", forwards_view(daily))
    save("markets.json", markets)
    save_candles(days, markets)
    print(f"Latest curve: {daily[-1]['date']} {daily[-1]['yields']}")


def curve_on(day, numbers):
    return {"date": day, "yields": {label: numbers[label] for label in LABELS if label in numbers},
            "real": {label: numbers[f"{label} real"] for label in REAL_LABELS if f"{label} real" in numbers}}


def latest_view(daily):
    latest = daily[-1]
    comparisons = [("1 day", daily[-2])] + [
        (label, curve_days_ago(daily, days))
        for label, days in (("1 week", 7), ("1 month", 30), ("1 year", 365))
    ]
    return {
        "source": "US Treasury, daily par yield curve",
        "tenors": [{"label": label, "years": years} for label, _, years in TENORS],
        "latest": full(latest),
        "comparisons": [
            {
                "label": label,
                "curve": full(curve),
                "move": describe_move(curve["yields"], latest["yields"]),
                "candles": {
                    tenor: range_since([(d["date"], d["yields"][tenor]) for d in daily[-400:] if tenor in d["yields"]],
                                       curve["date"])
                    for tenor in LABELS
                },
            }
            for label, curve in comparisons
        ],
    }


def full(curve):
    """One curve with its slopes and, for the maturities that have a real yield, breakeven inflation."""
    return {**curve, "slopes": slopes(curve["yields"]),
            "breakeven": {tenor: breakeven(curve["yields"], curve["real"], tenor) for tenor in curve["real"]}}


def history_view(weeks):
    result = []
    for i, week in enumerate(weeks):
        move = describe_move(weeks[i - QUARTER]["yields"], week["yields"]) if i >= QUARTER else None
        result.append({"date": week["date"], "yields": week["yields"], "slopes": slopes(week["yields"]), "quarter_move": move})
    return {"source": "US Treasury, last par yield curve of each week", "weeks": result}


def markets_view(funding):
    premium = parse_bond_premium(download(EBP_URL))
    distress = parse_distress(download(CMDI_URL))

    def rank(rows, field):
        return percentile([row[field] for row in rows], rows[-1][field])

    return {
        "funding": last_curve_each_week(funding),
        "averages": parse_averages(download(AVERAGES_URL)),
        "premium": premium,
        "distress": distress,
        "percentiles": {
            "spread": rank(premium, "spread"), "premium": rank(premium, "premium"),
            "ig": rank(distress, "ig"), "hy": rank(distress, "hy"),
        },
    }


def save_candles(days, markets):
    (DATA / "candles").mkdir(parents=True, exist_ok=True)
    facts = {}
    for name, title, unit, read in LINES:
        points = [(day, number) for day, numbers in days.items() if (number := read(numbers)) is not None]
        source = "New York Fed" if name == "sofr" else "US Treasury"
        facts[name] = save_line(name, title, unit, f"{source}, one number per business day", points, ["week", "month", "quarter", "year"])
    facts["spread"] = save_line(
        "spread", "Corporate bond spread", "bp", "Federal Reserve Board, one average per month",
        [(row["date"], row["spread"]) for row in markets["premium"]], ["quarter", "year"])
    for name, title in (("ig", "Investment grade distress"), ("hy", "High yield distress")):
        facts[f"distress-{name}"] = save_line(
            f"distress-{name}", title, "index", "New York Fed, one reading per week",
            [(row["date"], row[name]) for row in markets["distress"]], ["month", "quarter", "year"])
    save("line_facts.json", facts)


def save_line(name, title, unit, source, points, periods):
    """Weeks and months also keep the numbers inside each candle, so the site can show what a candle is made of.
    Returns the facts about the line, for data/line_facts.json."""
    def rows(period):
        for c in candles(points, period):
            inside = [c["numbers"]] if period in ("week", "month") else []
            yield [c["start"], c["end"], c["open"], c["high"], c["low"], c["close"], *inside]
    save(f"candles/{name}.json", {
        "id": name, "title": title, "unit": unit, "source": source,
        "periods": {period: list(rows(period)) for period in periods},
    })
    return line_facts(points, periods[0], unit)


def read_days():
    if not DAILY.exists():
        return {}
    with DAILY.open(newline="") as file:
        return {row.pop("date"): {name: float(text) for name, text in row.items() if text}
                for row in csv.DictReader(file)}


def write_days(days):
    with DAILY.open("w", newline="") as file:
        table = csv.DictWriter(file, COLUMNS, lineterminator="\n")
        table.writeheader()
        table.writerows({"date": day, **numbers} for day, numbers in days.items())


def save(name, content):
    DATA.mkdir(exist_ok=True)
    (DATA / name).write_text(json.dumps(content, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
