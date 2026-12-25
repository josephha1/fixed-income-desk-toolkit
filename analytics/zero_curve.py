"""Turn Treasury par yields into zero rates and forward rates.

Par yield:    the coupon that makes a bond worth exactly 100.
Zero rate:    the yield on a single payment at one date, with no coupons.
Forward rate: the rate for a future period that today's curve already implies.

Rates go in and come out in percent, with interest compounded twice a year.
"""

import math

from analytics.treasury import TENORS

YEARS = {label: years for label, _, years in TENORS}


def build_zero_curve(par_yields):
    """Bootstrap discount factors every six months out to 30 years.

    A discount factor is today's value of $1 paid in the future. We start with
    six months and work outwards. Each bond's earlier coupons are already
    priced, so the only unknown is the discount factor on its last payment.
    """
    points = sorted((YEARS[label], value) for label, value in par_yields.items())
    curve = [(0.0, 1.0)]

    # Bills under six months make one payment, so no bootstrapping is needed.
    for years, value in points:
        if years < 0.5:
            curve.append((years, 1 / (1 + value / 100 * years)))

    sum_of_discounts = 0.0
    for half_years in range(1, 61):
        years = half_years / 2
        coupon = interpolate(points, years) / 100 / 2
        # 1 = coupon * (earlier discounts) + (1 + coupon) * this discount
        this_discount = (1 - coupon * sum_of_discounts) / (1 + coupon)
        sum_of_discounts += this_discount
        curve.append((years, this_discount))
    return curve


def discount(curve, years):
    """Today's value of $1 paid in `years` years."""
    if years <= 0:
        return 1.0
    for (t0, d0), (t1, d1) in zip(curve, curve[1:]):
        if years <= t1:
            share = (years - t0) / (t1 - t0)
            return math.exp(math.log(d0) + share * (math.log(d1) - math.log(d0)))
    last_years, last_discount = curve[-1]
    return last_discount ** (years / last_years)  # past 30 years: hold the zero rate flat


def zero_rate(curve, years):
    return _rate(1 / discount(curve, years), years)


def forward_rate(curve, start, length):
    """The rate from `start` for `length` years. forward_rate(c, 5, 5) is the "5y5y"."""
    growth = discount(curve, start) / discount(curve, start + length)
    return _rate(growth, length)


def par_yield(curve, years):
    """Work backwards from the zero curve. It should match Treasury's own number."""
    dates = [n / 2 for n in range(1, round(years * 2) + 1)]
    return 200 * (1 - discount(curve, years)) / sum(discount(curve, t) for t in dates)


def curve_lab(par_yields, start=5, length=5):
    """Everything the curve lab page shows."""
    curve = build_zero_curve(par_yields)
    points = sorted((YEARS[label], value) for label, value in par_yields.items())
    dates = [n / 2 for n in range(1, 61)]
    short, long = discount(curve, start), discount(curve, start + length)
    return {
        "par": [[t, interpolate(points, t)] for t in dates],
        "zero": [[t, zero_rate(curve, t)] for t in dates],
        "forward": [[t, forward_rate(curve, t, 1)] for t in range(0, 30)],
        "start_rate": zero_rate(curve, start) if start else None,
        "end_rate": zero_rate(curve, start + length),
        "forward_rate": forward_rate(curve, start, length),
        "grow_to_start": 100 / short,
        "grow_to_end": 100 / long,
    }


def _rate(growth, years):
    """The twice-a-year compounded rate, in percent, that turns 1 into `growth`."""
    return 200 * (growth ** (1 / (2 * years)) - 1)


def interpolate(points, x):
    """Read a smooth curve between known points, without inventing bumps.

    This is the Fritsch-Carlson monotone cubic, also known as PCHIP. At its first and last point the curve
    keeps the slope of the outer stretch.
    """
    if x <= points[0][0]:
        return points[0][1]
    if x >= points[-1][0]:
        return points[-1][1]
    xs, ys = zip(*points)
    gaps = [b - a for a, b in zip(xs, xs[1:])]
    slopes = [(b - a) / gap for a, b, gap in zip(ys, ys[1:], gaps)]

    bends = [slopes[0]]
    for i in range(1, len(slopes)):
        left, right = slopes[i - 1], slopes[i]
        if left * right <= 0:
            bends.append(0.0)  # a peak or a dip: stay flat here
        else:
            w1, w2 = 2 * gaps[i] + gaps[i - 1], gaps[i] + 2 * gaps[i - 1]
            bends.append((w1 + w2) / (w1 / left + w2 / right))
    bends.append(slopes[-1])

    i = max(n for n in range(len(gaps)) if xs[n] <= x)
    s = (x - xs[i]) / gaps[i]
    return (
        ys[i] * (1 + 2 * s) * (1 - s) ** 2
        + bends[i] * gaps[i] * s * (1 - s) ** 2
        + ys[i + 1] * s * s * (3 - 2 * s)
        + bends[i + 1] * gaps[i] * s * s * (s - 1)
    )
