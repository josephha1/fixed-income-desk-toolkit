"""Facts about one line on the chart desk: where it stands, its usual move and its largest moves.

Everything comes from the full list of published numbers, so you can check it against public/daily.csv.
"""

from datetime import date, timedelta
from statistics import median

from analytics.candles import candles
from analytics.money_and_credit import percentile


def line_facts(points, period, unit):
    """points is [(date, number), ...], oldest first. period is the shortest candle the line has."""
    year_ago = (date.fromisoformat(points[-1][0]) - timedelta(weeks=52)).isoformat()
    # The first candle is left out: there is no number before it, so it does not show a whole move.
    moves = [(c["start"], c["end"], move(c["open"], c["close"], unit)) for c in candles(points, period)[1:]]
    return {
        "newest": list(points[-1]),
        "period": period,
        "year": standing([point for point in points if point[0] >= year_ago]),
        "all": standing(points),
        "usual_move": round(median(abs(size) for _, _, size in moves), 2),
        "largest_up": sorted(moves, key=lambda m: -m[2])[:5],
        "largest_down": sorted(moves, key=lambda m: m[2])[:5],
    }


def standing(points):
    """Where the newest number stands between the lowest and the highest of a list."""
    numbers = [number for _, number in points]
    newest, low, high = numbers[-1], min(numbers), max(numbers)
    return {
        "since": points[0][0],
        "low": last_time_at(low, points),
        "high": last_time_at(high, points),
        # 0 means at the low, 100 means at the high
        "share": round(100 * (newest - low) / (high - low)) if high > low else None,
        # Out of 100 numbers, how many were at or below the newest one
        "rank": percentile(numbers, newest),
    }


def last_time_at(level, points):
    """The newest [date, number] with this number."""
    return next([day, number] for day, number in reversed(points) if number == level)


def move(start, end, unit):
    """The change from start to end: in basis points for a yield or a slope, in points for an index."""
    if unit == "percent":
        return round((end - start) * 100, 1)
    return round(end - start, 1 if unit == "bp" else 2)
