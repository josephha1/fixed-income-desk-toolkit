"""Relative value: which bonds pay more, or less, than others like them?

For each rating we fit   spread = a + b * ln(1 + years)
which rises quickly at short maturities and flattens out later, like real credit curves.
A bond above the line is "cheap" (it pays extra). Below the line is "rich".
"""

import math

from analytics.bonds import price_from_yield, risk_measures, treasury_yield

RATINGS = ["AA", "A", "BBB", "BB", "B"]


def fit_curve(bonds):
    """Least squares: the a and b that make the squared misses as small as possible."""
    if len(bonds) < 3:
        raise ValueError("At least three bonds are needed to fit a curve.")
    xs = [math.log(1 + bond["years"]) for bond in bonds]
    ys = [bond["spread"] for bond in bonds]
    mean_x, mean_y = sum(xs) / len(xs), sum(ys) / len(ys)
    spread_x = sum((x - mean_x) ** 2 for x in xs)
    if spread_x == 0:
        raise ValueError("The bonds need different maturities.")
    b = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys)) / spread_x
    return mean_y - b * mean_x, b


def fair_spread(curve, years):
    a, b = curve
    return a + b * math.log(1 + years)


def screen(bonds, par_yields, use_sector, threshold):
    """Score every bond against its rating curve.

    Each bond is compared with a curve fitted WITHOUT it. Otherwise an odd bond
    pulls the line towards itself and hides how odd it is.
    `threshold` is how many typical misses away counts as cheap or rich.
    """
    scored, curves = [], {}
    for rating in RATINGS:
        group = [bond for bond in bonds if bond["rating"] == rating]
        curves[rating] = fit_curve(group)
        for bond in group:
            others = [other for other in group if other is not bond]
            fair = fair_spread(fit_curve(others), bond["years"])
            scored.append({**bond, "fair": fair, "gap_share": bond["spread"] / fair - 1})

    if use_sector:
        # Sectors that always trade wide should not look cheap. Remove the usual sector gap.
        for bond in scored:
            peers = [b["gap_share"] for b in scored if b["sector"] == bond["sector"] and b is not bond]
            bond["sector_adjustment"] = median(peers) if peers else 0.0
        for bond in scored:
            bond["fair"] *= 1 + bond["sector_adjustment"]

    results = []
    for rating in RATINGS:
        group = [bond for bond in scored if bond["rating"] == rating]
        for bond in group:
            bond["gap"] = bond["spread"] - bond["fair"]
        # A typical miss, measured with the median so one outlier cannot distort it.
        # 1.4826 puts it on the same scale as a standard deviation.
        typical = 1.4826 * median([abs(bond["gap"]) for bond in group]) or 1.0
        for bond in group:
            score = bond["gap"] / typical
            bond_yield = treasury_yield(par_yields, bond["years"]) + bond["spread"] / 100
            risk = risk_measures(bond["coupon"], bond["years"], bond_yield)
            results.append({
                **bond, "score": score, "yield": bond_yield,
                "flag": "cheap" if score >= threshold else "rich" if score <= -threshold else "fair",
                "price": price_from_yield(bond["coupon"], bond["years"], bond_yield),
                "duration": risk["modified"], "dv01": risk["dv01"],
                # How far the spread can widen over 3 months before the extra carry is gone
                "breakeven": bond["spread"] * 0.25 / max(risk["modified"] - 0.25, 0.25),
            })

    return {
        "bonds": results,
        "curves": {
            rating: [[t / 4, fair_spread(curve, t / 4)] for t in range(8, 121, 2)]
            for rating, curve in curves.items()
        },
    }


def pair_trade(buy, sell, face_millions, close_share):
    """Buy one bond and short another so that a parallel move in yields nets to zero."""
    buy_dv01 = buy["dv01"] * face_millions * 10_000
    short_face = face_millions * buy["dv01"] / sell["dv01"]
    months = 3 / 12
    carry = (buy["yield"] * buy["price"] * face_millions - sell["yield"] * sell["price"] * short_face) * 100 * months
    return {
        "short_face": short_face,
        "dv01": buy_dv01,
        "gap_closing": buy_dv01 * (buy["gap"] - sell["gap"]) * close_share,
        "carry": carry,
        "ten_bp_against": -buy_dv01 * 10,
    }


def median(values):
    ordered = sorted(values)
    middle = len(ordered) // 2
    return ordered[middle] if len(ordered) % 2 else (ordered[middle - 1] + ordered[middle]) / 2
