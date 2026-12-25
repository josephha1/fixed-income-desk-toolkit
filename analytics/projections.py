"""What might happen next: what the market implies, a statistical range, and your own view.

None of this is a forecast. Three different ideas are kept apart:
  - Implied curve: the future yields that make every Treasury earn the same as cash.
  - Range:         how far yields have wandered in the past, drawn from today.
  - Scenario:      what a bond returns if you are right about yields.

Rates are in percent. Prices and returns are per 100 invested.
"""

from bisect import bisect_left
from collections import Counter
from datetime import date
from itertools import accumulate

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
FEWEST_WEEKS = 156   # the back-test waits for three years of data before its first try
TEST_MONTHS = (3, 6, 9, 12, 15, 18, 21, 24)
SHARES = (10, 25, 50, 75, 90)   # the percentiles a projected candle is drawn from


def weeks_in(months):
    return round(months * 52 / 12)


def every_future(history, horizons):
    """Where could a yield end up, if the future is made of 13-week pieces of its past? (A block bootstrap.)

    A year is four pieces in a row, and each can be any piece of the history. With 1,000 pieces that makes
    1,000 x 1,000 x 1,000 x 1,000 futures, a trillion. Drawing some at random would leave luck in the answer.
    This counts all of them, the way you work out the odds of two dice.

    Multiplying does the counting. A coin shows 0 or 1, one way each: write that as 11. Two coins are
    11 x 11 = 121: one way to get 0, two ways to get 1, one way to get 2. Here the "coin" has one side for each
    piece, a digit's place is the change in yield in basis points, and a digit is wide enough never to spill over.

    Returns for each horizon, in weeks: the lowest change in points, and how many futures end at or below
    that change, 0.01 higher, 0.02 higher, and so on.
    """
    level = [round(value * 100) for value in history]   # basis points, the steps that Treasury publishes in
    pieces = range(len(level) - BLOCK)                  # the week each piece starts in
    if not pieces:
        raise ValueError("There is not enough history for this yield.")
    average = (level[-1] - level[0]) / (len(level) - 1)   # taken out below, so an old trend is not carried forward
    width = 8 * ((len(pieces) ** (max(horizons) // BLOCK + 1)).bit_length() // 8 + 1)   # bits in one digit

    def as_digits(weeks):
        """The change over the first `weeks` weeks of every piece: the lowest one, and how often each one came up."""
        changes = Counter(level[start + weeks] - level[start] for start in pieces)
        lowest = min(changes)
        return lowest, sum(times << width * (change - lowest) for change, times in changes.items())

    lowest_whole, whole = as_digits(BLOCK)
    joined = [1]                                  # joined[n] holds every way to put n whole pieces in a row
    futures = []
    for weeks in horizons:
        count, rest = divmod(weeks, BLOCK)        # so many whole pieces, then the first weeks of one more
        while len(joined) <= count:
            joined.append(joined[-1] * whole)
        lowest, ways = count * lowest_whole, joined[count]
        if rest:
            lowest_rest, part = as_digits(rest)
            lowest, ways = lowest + lowest_rest, ways * part
        futures.append(((lowest - average * weeks) / 100, list(accumulate(read_digits(ways, width // 8)))))
    return futures


def read_digits(number, size):
    """Cut a whole number into digits of `size` bytes each, the smallest place first."""
    data = number.to_bytes(number.bit_length() // 8 + 1, "little")
    return [int.from_bytes(data[place:place + size], "little") for place in range(0, len(data), size)]


def edge(future, share):
    """The smallest change that at least this share of all futures end at or below."""
    lowest, at_or_below = future
    return lowest + bisect_left(at_or_below, share * at_or_below[-1]) / 100


def fan_chart(tenor, months, center, par_yields, history):
    """The range for one yield at the end of each coming month, up to `months` months ahead.

    `history` is that yield week by week. `center` is "today" to build the range around today's yield,
    or "forward" to build it around the yields the curve implies. Each row also gives that implied yield.
    """
    curve = build_zero_curve(par_yields)
    horizons = [weeks_in(month) for month in range(1, months + 1)]
    rows = []
    for weeks, future in zip(horizons, every_future(history, horizons)):
        implied = implied_par_yield(curve, weeks / 52, YEARS[tenor])
        middle = implied if center == "forward" else par_yields[tenor]
        rows.append({"months": len(rows) + 1, "weeks": weeks, "center": middle, "implied": implied,
                     **{f"p{share}": middle + edge(future, share / 100) for share in SHARES}})
    return {"tenor": tenor, "center": center, "pieces": len(history) - BLOCK, "rows": rows}


def backtest(weeks, tenor):
    """Would the 80% range have worked? Stand at past dates and use only the data known by then.

    Every fourth week is a start date. Returns the dates, and one row per horizon and center. Its "record" has a
    letter for each start date: i if the yield ended inside the range, a if above it, b if below it.
    """
    weeks = [week for week in weeks if tenor in week["yields"]]
    values = [week["yields"][tenor] for week in weeks]
    horizons = [weeks_in(months) for months in TEST_MONTHS]
    starts = range(FEWEST_WEEKS, len(values) - horizons[0], 4)
    records = {(center, months): "" for center in ("today", "forward") for months in TEST_MONTHS}

    for now in starts:
        futures = every_future(values[:now + 1], horizons)
        curve = build_zero_curve(weeks[now]["yields"])
        for months, ahead, future in zip(TEST_MONTHS, horizons, futures):
            if now + ahead >= len(values):
                continue  # this future has not happened yet
            low, high = edge(future, 0.1) - 1e-9, edge(future, 0.9) + 1e-9   # the margin is for computer rounding
            for center in ("today", "forward"):
                middle = values[now] if center == "today" else implied_par_yield(curve, ahead / 52, YEARS[tenor])
                change = values[now + ahead] - middle
                records[center, months] += "a" if change > high else "b" if change < low else "i"
    return {
        "starts": [weeks[now]["date"] for now in starts],
        "rows": [
            {"center": center, "months": months, "tests": len(record), "record": record,
             "above": record.count("a"), "below": record.count("b"),
             "inside": 100 * record.count("i") / len(record),
             # Start dates four weeks apart share most of their future. This counts separate ones.
             "separate": (len(values) - 1 - FEWEST_WEEKS) // weeks_in(months)}
            for (center, months), record in records.items() if record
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
