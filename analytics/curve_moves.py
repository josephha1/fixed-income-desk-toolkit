"""Compare two Treasury curves and name the move the way a desk would."""

from datetime import date, timedelta

from analytics.treasury import slope_bp

# Changes smaller than this are treated as noise. Published yields are already rounded to 1 bp.
PARALLEL_LIMIT_BP = 3


def describe_move(before, after, short="2Y", long="10Y"):
    """Name the move between two sets of yields.

    Bear = yields rose on average (bond prices fell). Bull = yields fell.
    Steepener = long minus short got bigger. Flattener = it got smaller.
    """
    if any(tenor not in yields for yields in (before, after) for tenor in (short, long)):
        return None
    short_bp = round((after[short] - before[short]) * 100, 1)
    long_bp = round((after[long] - before[long]) * 100, 1)
    slope_change = round(long_bp - short_bp, 1)
    average = (short_bp + long_bp) / 2

    if abs(slope_change) < PARALLEL_LIMIT_BP:
        if abs(average) < PARALLEL_LIMIT_BP:
            name = "Little changed"
        else:
            name = "Parallel shift up" if average > 0 else "Parallel shift down"
    else:
        shape = "steepener" if slope_change > 0 else "flattener"
        if average == 0:
            name = shape.capitalize()
        else:
            name = f"{'Bear' if average > 0 else 'Bull'} {shape}"

    return {"name": name, "short_bp": short_bp, "long_bp": long_bp, "slope_bp": slope_change}


def curve_days_ago(curves, days):
    """The last curve published at least `days` calendar days before the newest one."""
    cutoff = (date.fromisoformat(curves[-1]["date"]) - timedelta(days=days)).isoformat()
    earlier = [curve for curve in curves if curve["date"] <= cutoff]
    return earlier[-1] if earlier else curves[0]


def last_curve_each_week(curves):
    """Keep one curve per calendar week: the last one published."""
    weeks = {}
    for curve in sorted(curves, key=lambda c: c["date"]):
        weeks[date.fromisoformat(curve["date"]).isocalendar()[:2]] = curve
    return list(weeks.values())


def slopes(yields):
    return {
        "2s10s": slope_bp(yields, "2Y", "10Y"),
        "5s30s": slope_bp(yields, "5Y", "30Y"),
    }
