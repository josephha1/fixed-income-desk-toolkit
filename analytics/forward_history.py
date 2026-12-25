"""Look back at forward rates: how they have moved, and how close they came to what happened.

A forward rate is worked out from the curve on one day. The 5y5y, for example, is the five-year rate that
starts five years later. Five years on, anyone can see which rate really came. This file lines the two up.

Rates are in percent, with interest compounded twice a year.
"""

from analytics.candles import candles
from analytics.zero_curve import build_zero_curve, forward_rate, zero_rate

CLOSE = 0.5  # percentage points. A miss smaller than this counts as close.


def forwards_view(daily, start=5, length=5):
    """Everything the curve lab shows about the past. `daily` is [{"date": ..., "yields": {...}}, ...], oldest first."""
    points = [(day["date"], round(forward_rate(build_zero_curve(day["yields"]), start, length), 2)) for day in daily]
    rows = said_and_came(daily, start, length)
    return {
        "start": start, "length": length,
        "periods": {period: [[c["start"], c["end"], c["open"], c["high"], c["low"], c["close"]]
                             for c in candles(points, period)] for period in ("quarter", "year")},
        "record": {**summary(rows), "years": last_of_each_year(rows)},
    }


def said_and_came(daily, start, length):
    """One row for the last curve of each month: what the curve `start` years earlier implied, and what came.

    The first months are left out, because there is no curve `start` years before them.
    """
    by_month = {day["date"][:7]: day for day in daily}  # a later day replaces an earlier one
    rows = []
    for now in by_month.values():
        then = curve_years_before(daily, now["date"], start)
        if then:
            rows.append({
                "date": now["date"], "asked": then["date"],
                "said": round(forward_rate(build_zero_curve(then["yields"]), start, length), 2),
                "came": round(zero_rate(build_zero_curve(now["yields"]), length), 2),
            })
    return rows


def curve_years_before(daily, day, years):
    """The last curve published on or before the same date `years` years earlier. None if we have none."""
    cutoff = f"{int(day[:4]) - years}{day[4:]}"
    earlier = [curve for curve in daily if curve["date"] <= cutoff]
    return earlier[-1] if earlier else None


def summary(rows):
    misses = [row["came"] - row["said"] for row in rows]
    return {
        "months": len(rows), "from": rows[0]["date"],
        "average_miss": round(sum(abs(miss) for miss in misses) / len(misses), 2),
        "too_high": sum(miss < 0 for miss in misses),  # the curve implied more than came
        "close": sum(abs(miss) <= CLOSE for miss in misses),
    }


def last_of_each_year(rows):
    return list({row["date"][:4]: row for row in rows}.values())
