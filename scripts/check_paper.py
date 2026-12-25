"""Work out every saved paper trade a second time. Run with: python -m scripts.check_paper

The site values its paper trades in analytics/paper.py, with one formula for each part of the profit. This script
follows the rules at the top of that file in another way. It keeps a cash account for each note: borrow 100, buy
the note, pay the lender every day, and take in each coupon. At the end it sells the note and counts the money.
Then it compares its answers with every result in data/paper.json.

It imports nothing from analytics/ on purpose. A mistake in there would show up here as a difference.
It changes no files, and stops with an error if anything is different.
"""

import csv
import json
import sys
from bisect import bisect_right
from calendar import monthrange
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
YEARS = {"6M": 0.5, "1Y": 1, "2Y": 2, "3Y": 3, "5Y": 5, "7Y": 7, "10Y": 10, "20Y": 20, "30Y": 30}
# What you hold if you think a line will rise, as shares of the size. Below zero is sold short.
HOLD = {
    "2y": {2: -1}, "5y": {5: -1}, "10y": {10: -1}, "30y": {30: -1},
    "2s10s": {2: 1, 10: -1}, "5s30s": {5: 1, 30: -1}, "2s5s10s": {2: 0.5, 5: -1, 10: 0.5},
}


def read_days():
    """[date, {years: yield}, cost of the loan] for each day with a curve."""
    days, loan = [], None
    with (ROOT / "public" / "daily.csv").open(newline="") as file:
        for row in csv.DictReader(file):
            if row["SOFR"]:
                loan = float(row["SOFR"]) * 365 / 360
            elif row["1M"] and date.fromisoformat(row["date"]) < date(2018, 4, 1):
                loan = float(row["1M"])
            curve = {years: float(row[name]) for name, years in YEARS.items() if row[name]}
            if curve:
                days.append((date.fromisoformat(row["date"]), curve, loan))
    return days


def smooth(curve, at):
    """The yield for any number of years, from a smooth curve that never overshoots the published yields (PCHIP)."""
    x = sorted(curve)
    y = [curve[years] for years in x]
    if at <= x[0]:
        return y[0]
    steps = [b - a for a, b in zip(x, x[1:])]
    rises = [(b - a) / step for a, b, step in zip(y, y[1:], steps)]

    def slope(i):
        if 0 < i < len(x) - 1:
            before, after = rises[i - 1], rises[i]
            if before * after <= 0:
                return 0.0
            near, far = 2 * steps[i] + steps[i - 1], steps[i] + 2 * steps[i - 1]
            return (near + far) / (near / before + far / after)
        return rises[0] if i == 0 else rises[-1]  # an end keeps the slope of its outer stretch

    i = min(bisect_right(x, at), len(x) - 1) - 1
    t, step = (at - x[i]) / steps[i], steps[i]
    return (y[i] * (1 + 2 * t) * (1 - t) ** 2 + step * slope(i) * t * (1 - t) ** 2
            + y[i + 1] * t * t * (3 - 2 * t) + step * slope(i + 1) * t * t * (t - 1))


def straight(curve, at):
    """The same from straight lines, to see how much the shape between the published yields matters."""
    x = sorted(curve)
    if at <= x[0]:
        return curve[x[0]]
    i = min(bisect_right(x, at), len(x) - 1) - 1
    return curve[x[i]] + (curve[x[i + 1]] - curve[x[i]]) * (at - x[i]) / (x[i + 1] - x[i])


def worth(coupon, rate, left):
    """What a buyer pays for a note: each payment still to come, for less the longer the wait."""
    total, payment = 0.0, 100 + coupon / 2
    while left > 1e-9:
        total += payment / (1 + rate / 200) ** (2 * left)
        payment, left = coupon / 2, left - 0.5
    return total


def months_later(day, months):
    year, month = divmod(day.year * 12 + day.month - 1 + months, 12)
    return date(year, month + 1, min(day.day, monthrange(year, month + 1)[1]))


def follow(days, start, years, ends, read):
    """Dollars made on each $1 of DV01 in a note that you own, at each place in `ends`."""
    first, curve, _ = days[start]
    coupon = curve[years]
    size = (worth(coupon, coupon - 0.01, years) - worth(coupon, coupon + 0.01, years)) / 2
    cash, coupons, made = -100.0, 0, {}
    for i in range(start, max(ends) + 1):
        day = days[i][0]
        if i > start:
            before, _, loan = days[i - 1]
            cash *= 1 + loan / 100 * (day - before).days / 365
        held = (day - first).days / 365.25
        if int(2 * held) > coupons:
            coupons, cash = coupons + 1, cash + coupon / 2
        if i in ends:
            made[i] = (worth(coupon, read(days[i][1], years - held), years - held) + cash) / size
    return made


def main():
    saved = json.loads((ROOT / "data" / "paper.json").read_text())
    days = read_days()
    dates = [day for day, _, _ in days]
    checked = dict.fromkeys(HOLD, 0)
    different = 0
    shape = 0.0
    for place, name in enumerate(saved["starts"]):
        start = dates.index(date.fromisoformat(name))
        ends = {}
        for months in saved["months"]:
            until = months_later(dates[start], months)
            if until <= dates[-1]:
                ends[months] = bisect_right(dates, until) - 1
        if not ends:
            continue
        notes = {years: follow(days, start, years, set(ends.values()), smooth) for years in (2, 5, 10, 30)}
        lines = {years: follow(days, start, years, set(ends.values()), straight) for years in (2, 5, 10, 30)}
        for line, shares in HOLD.items():
            for column, months in enumerate(saved["months"]):
                site = saved["earned"][line][column][place]
                if (site is None) != (months not in ends):
                    different += 1
                    print(line, name, months, "months: one of the two has no result")
                if site is None or months not in ends:
                    continue
                ours = sum(share * notes[years][ends[months]] for years, share in shares.items())
                shape = max(shape, abs(ours - sum(share * lines[years][ends[months]] for years, share in shares.items())))
                checked[line] += 1
                if abs(site - ours) > 0.06:  # the site saves tenths of a dollar, and rounds the cost of the loan
                    different += 1
                    print(line, name, months, "months: on the site", site, "here", round(ours, 3))
    for line, count in checked.items():
        print(f"{line:8} {count:6,} trades")
    print(f"{sum(checked.values()):,} paper trades checked, {different} different.")
    print(f"Straight lines between the published yields would change a result by up to ${1000 * shape:,.0f} at $1,000 a basis point.")
    return different


if __name__ == "__main__":
    sys.exit(1 if main() else 0)
