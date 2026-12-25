"""Prepare the paper desk: every daily curve a trade needs, and what each trade earned from every start since 2006.

Run with: python -m scripts.build_paper. It reads public/daily.csv, which scripts/update_data.py writes, and saves:
  data/paper.json          the days, the starts and the results, in the shapes of analytics/paper.py
  data/paper_opening.json  the trade on show when the page opens
"""

import csv
import json
from datetime import date
from pathlib import Path

from analytics.paper import MONTHS, TENORS, every_start, loan_cost, paper_trade, while_open

ROOT = Path(__file__).resolve().parent.parent
OPENING = {"line": "10y", "view": "up", "size": 1000}  # the same trade as OPENING in components/PaperDesk.tsx
OPENING_START = "2021-11-05"


def main():
    with (ROOT / "public" / "daily.csv").open(newline="") as file:
        days = read_days(csv.DictReader(file))
    starts = last_day_each_week(days)
    earned = {line: [[None if number is None else round(number, 1) for number in row] for row in rows]
              for line, rows in every_start(days, starts).items()}
    save("paper.json", {"tenors": TENORS, "months": MONTHS, "days": days, "starts": starts, "earned": earned})
    save("paper_opening.json", paper_trade(**OPENING, days=while_open(days, OPENING_START)))
    print(f"Saved {len(days):,} days and {len(starts):,} starts, up to {days[-1][0]}")


def read_days(rows):
    """Days with a curve, as [date, yields, cost of the loan]. A cost that is missing one day is taken from the day before."""
    days, sofr, bill = [], None, None
    for row in rows:
        sofr = float(row["SOFR"]) if row["SOFR"] else sofr
        bill = float(row["1M"]) if row["1M"] else bill
        curve = [float(row[tenor]) if row[tenor] else None for tenor in TENORS]
        if any(number is not None for number in curve):
            days.append([row["date"], curve, round(loan_cost(sofr, bill), 4)])
    return days


def last_day_each_week(days):
    """The starts: the last close of every week on which each maturity had a yield."""
    weeks = {}
    for day, curve, _ in days:
        if None not in curve:
            weeks[date.fromisoformat(day).isocalendar()[:2]] = day
    return list(weeks.values())


def save(name, content):
    (ROOT / "data" / name).write_text(json.dumps(content, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
