"""Turn a list of daily numbers into candles, the bars that traders read price moves from.

Treasury publishes one yield per day. A single day therefore has no high or low, and this file never
invents one. Each candle covers a week, a month, a quarter or a year, and uses only the published
numbers inside it:

    open   the last number before the period began, which is where the market stood
    close  the last number in the period
    high   the highest of the open and every number in the period
    low    the lowest of them

So the body of a weekly candle is exactly the change over that week.
"""

from datetime import date


def candles(points, period):
    """points is [(date, number), ...], oldest first. Returns one dictionary per period."""
    result = []
    for day, number in points:
        name = period_of(day, period)
        if not result or result[-1]["period"] != name:
            start = result[-1]["numbers"][-1] if result else number
            result.append({"period": name, "start": day, "open": start, "numbers": []})
        result[-1]["numbers"].append(number)
        result[-1]["end"] = day
    for candle in result:
        seen = [candle["open"], *candle["numbers"]]
        candle.update(high=max(seen), low=min(seen), close=candle["numbers"][-1])
    return result


def period_of(day, period):
    """The name of the week, month, quarter or year that a date such as "2026-12-24" falls in."""
    if period == "week":
        year, week, _ = date.fromisoformat(day).isocalendar()
        return f"{year}-W{week:02}"
    if period == "month":
        return day[:7]
    if period == "quarter":
        return f"{day[:4]}-Q{(int(day[5:7]) + 2) // 3}"
    if period == "year":
        return day[:4]
    raise ValueError("The period must be week, month, quarter or year.")


def range_since(points, start):
    """One candle from the number on `start` to the newest one. None if `start` has no number."""
    inside = [number for day, number in points if day >= start]
    if not inside or all(day != start for day, _ in points):
        return None
    return {"open": inside[0], "high": max(inside), "low": min(inside), "close": inside[-1]}
