"""What might happen next: what the market implies, a statistical range, and your own view.

None of this is a forecast. Three different ideas are kept apart:
  - Implied curve: the future yields that make every Treasury earn the same as cash.
  - Fan chart:     how far yields have wandered in the past, drawn from today.
  - Scenario:      what a bond returns if you are right about yields.

Rates are in percent. Prices and returns are per 100 invested.
"""

import random
from datetime import date

from analytics.bonds import price_from_yield, treasury_yield, yield_from_price
from analytics.treasury import TENORS
from analytics.zero_curve import YEARS, build_zero_curve, discount

# ---------- 1. What the market has built in ----------

# The 30-year is left out: its future yield needs rates past 30 years, which nobody publishes.
CURVE_TENORS = ("3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y")


def implied_par_yield(curve, start, years):
    """The par yield for `years`, seen from `start` years in the future, that today's curve implies."""
    at_start = discount(curve, start)

    def worth(t):  # value at the future date of $1 paid t years after it
        return discount(curve, start + t) / at_start

    if years < 0.5:  # a bill makes one payment, with simple interest
        return 100 * (1 / worth(years) - 1) / years
    return 200 * (1 - worth(years)) / sum(worth(n / 2) for n in range(1, round(years * 2) + 1))


def future_curve(par_yields, months):
    """Today's curve beside the one implied for `months` from now."""
    curve = build_zero_curve(par_yields)
    return {"points": [
        {"label": label, "today": par_yields[label],
         "future": implied_par_yield(curve, months / 12, YEARS[label])}
        for label in CURVE_TENORS if label in par_yields
    ]}


# ---------- 2. The Fed against the market ----------

def market_policy_path(par_yields, curve_date, years):
    """The three-month Treasury rate the curve implies at the end of each calendar year.

    This stands in for fed funds futures, whose data needs a paid license.
    A year that ended before `curve_date` gets None.
    """
    curve = build_zero_curve(par_yields)
    path = []
    for year in years:
        start = (date(int(year), 12, 31) - date.fromisoformat(curve_date)).days / 365.25
        path.append(implied_par_yield(curve, start, 0.25) if start >= 0 else None)
    return path


# ---------- 3. The statistical range ----------

BLOCK = 13     # weeks. Copying whole quarters keeps the way yields trend from week to week.
PATHS = 1000   # number of made-up futures
SEED = 2026    # fixed, so the same inputs always draw the same chart
FEWEST_WEEKS = 156   # the back-test waits for three years of data before its first try
TEST_MONTHS = (3, 6, 9, 12, 15, 18, 21, 24)


def weeks_in(months):
    return round(months * 52 / 12)


def simulate(changes, weeks, paths=PATHS):
    """Block bootstrap: glue together random 13-week pieces of real history.

    Returns, for each number of weeks asked for, the sorted total change on every path.
    The average change is removed first, so the past trend is not carried forward.
    """
    if len(changes) < BLOCK:
        raise ValueError("There is not enough history for this yield.")
    average = sum(changes) / len(changes)
    level = [0.0]  # running total, so any piece's change is one subtraction
    for change in changes:
        level.append(level[-1] + change - average)

    # Which weeks fall inside the first block, the second block, and so on
    columns = [[] for _ in weeks]
    blocks = [[(column, week - first) for column, week in zip(columns, weeks) if first < week <= first + BLOCK]
              for first in range(0, max(weeks), BLOCK)]

    draw = random.Random(SEED).random
    starts = len(level) - BLOCK
    for _ in range(paths):
        total = 0.0
        for inside in blocks:
            start = int(draw() * starts)
            before = level[start]
            for column, step in inside:
                column.append(total + level[start + step] - before)
            total += level[start + BLOCK] - before
    return [sorted(column) for column in columns]


def quantile(ordered, share):
    """The value with `share` of the list below it."""
    place = share * (len(ordered) - 1)
    low = int(place)
    high = min(low + 1, len(ordered) - 1)
    return ordered[low] + (place - low) * (ordered[high] - ordered[low])


def fan_chart(tenor, months, centre, par_yields, history):
    """A range for one yield. `history` is that yield week by week, `centre` is "today" or "forward"."""
    last = weeks_in(months)
    weeks = [*range(4, last, 4), last]
    outcomes = simulate(weekly_changes(history), weeks)
    today = par_yields[tenor]
    curve = build_zero_curve(par_yields)

    rows = [[0, today, today, today, today, today]]
    for week, ordered in zip(weeks, outcomes):
        middle = implied_par_yield(curve, week / 52, YEARS[tenor]) if centre == "forward" else today
        rows.append([week, middle] + [middle + quantile(ordered, share) for share in (0.1, 0.25, 0.75, 0.9)])
    return {"rows": rows, "weeks_of_history": len(history)}


def weekly_changes(history):
    return [after - before for before, after in zip(history, history[1:])]


def backtest(weeks, tenor):
    """Would the 80% band have worked? Stand at past dates and use only the data known by then.

    Every fourth week is a start date. Returns one row per horizon and centre.
    """
    weeks = [week for week in weeks if tenor in week["yields"]]
    values = [week["yields"][tenor] for week in weeks]
    horizons = [weeks_in(months) for months in TEST_MONTHS]
    counts = {(centre, months): {"tests": 0, "above": 0, "below": 0}
              for centre in ("today", "forward") for months in TEST_MONTHS}

    for now in range(FEWEST_WEEKS, len(values) - horizons[0], 4):
        outcomes = simulate(weekly_changes(values[:now + 1]), horizons)
        curve = build_zero_curve(weeks[now]["yields"])
        for months, ahead, ordered in zip(TEST_MONTHS, horizons, outcomes):
            if now + ahead >= len(values):
                continue  # this future has not happened yet
            low, high, actual = quantile(ordered, 0.1), quantile(ordered, 0.9), values[now + ahead]
            for centre in ("today", "forward"):
                middle = values[now] if centre == "today" else implied_par_yield(curve, ahead / 52, YEARS[tenor])
                row = counts[centre, months]
                row["tests"] += 1
                row["above"] += actual > middle + high
                row["below"] += actual < middle + low
    return {
        "from": weeks[FEWEST_WEEKS]["date"],
        "rows": [
            {"centre": centre, "months": months, **row,
             "inside": 100 * (row["tests"] - row["above"] - row["below"]) / row["tests"],
             # Start dates four weeks apart share most of their future. This counts separate ones.
             "separate": (len(values) - 1 - FEWEST_WEEKS) // weeks_in(months)}
            for (centre, months), row in counts.items() if row["tests"]
        ],
    }


# ---------- 4. Your view ----------

# (name, years, spread over Treasuries in bp). Each pays a coupon equal to its yield, so it costs 100.
BONDS = [("2-year Treasury", 2, 0), ("5-year Treasury", 5, 0), ("10-year Treasury", 10, 0),
         ("30-year Treasury", 30, 0), ("10-year corporate (made up)", 10, 150)]


def total_return(coupon, years, spread_bp, par_yields, horizon, yield_bp, spread_change_bp):
    """Split a bond's return into parts, by moving one thing at a time.

    Start: price 100, at a yield equal to the coupon.
      carry      time passes and the bond's own yield does not change
      roll_down  the bond is now shorter, so it is priced off a shorter point on today's curve
      yields     Treasury yields move by your change
      spread     the bond's spread moves by your change
    """
    left = years - horizon
    income = coupon_income(coupon, build_zero_curve(par_yields), horizon)
    if left <= 0:  # it has matured, and pays 100 whatever yields do
        return {"carry": income, "roll_down": 0.0, "yields": 0.0, "spread": 0.0, "total": income}

    rolled = treasury_yield(par_yields, left) + spread_bp / 100
    steps = [coupon, rolled, rolled + yield_bp / 100, rolled + (yield_bp + spread_change_bp) / 100]
    same, roll, moved, final = (price_from_yield(coupon, left, y) for y in steps)
    return {"carry": income + same - 100, "roll_down": roll - same, "yields": moved - roll,
            "spread": final - moved, "total": income + final - 100}


def coupon_income(coupon, curve, horizon):
    """Coupons received, plus interest earned since the last one.

    Each coupon is put to work at the short rates that today's curve implies.
    """
    paid = [n / 2 for n in range(1, int(horizon * 2) + 1)]
    since_last = horizon - len(paid) / 2
    return coupon * since_last + sum(coupon / 2 * discount(curve, t) / discount(curve, horizon) for t in paid)


def scenario_returns(par_yields, months, yield_bp, spread_bp):
    """Every bond's return under your view, and the yield rise each can take."""
    horizon = months / 12
    curve = build_zero_curve(par_yields)
    cash = 100 * (1 / discount(curve, horizon) - 1)
    results = []
    for name, years, spread in BONDS:
        coupon = treasury_yield(par_yields, years) + spread / 100
        result = total_return(coupon, years, spread, par_yields, horizon, yield_bp,
                              spread_bp if spread else 0)  # a Treasury has no spread to change
        left = years - horizon

        def breakeven(target):
            """How far yields can rise from today's curve, in bp, before the return drops to `target`."""
            if left <= 0:
                return None  # it matures first, so no yield change matters
            unchanged = treasury_yield(par_yields, left) + spread / 100
            income = coupon_income(coupon, curve, horizon)
            return (yield_from_price(coupon, left, 100 + target - income) - unchanged) * 100

        results.append({"name": name, "yield": coupon, **result,
                        "breakeven": breakeven(0), "breakeven_cash": breakeven(cash)})
    return {"bonds": results, "cash": cash}
