"""Bond math: price, yield, duration, convexity, DV01 and spreads.

The rules used here:
  - Prices are per 100 of face value. Yields and coupons are in percent.
  - Coupons are paid twice a year, and yields compound twice a year.
  - Clean price = what traders quote. Dirty price = what the buyer pays.
    The difference is accrued interest, the coupon earned since the last payment.
"""

from analytics.zero_curve import YEARS, build_zero_curve, interpolate, zero_rate


def cash_flows(coupon, years):
    """List of (years from now, amount). The last one includes the 100 of face value."""
    if years <= 0:
        raise ValueError("Maturity must be in the future.")
    times = []
    time = years
    while time > 1e-9:
        times.append(time)
        time -= 0.5
    times.reverse()
    return [(t, coupon / 2 + (100 if t == times[-1] else 0)) for t in times]


def accrued_interest(coupon, years):
    """Coupon earned since the last payment. Zero on a payment date."""
    next_payment = cash_flows(coupon, years)[0][0]
    return coupon / 2 * (1 - next_payment / 0.5)


def dirty_price(coupon, years, yield_pct):
    """Add up every cash flow, discounted at one yield."""
    growth = 1 + yield_pct / 200
    return sum(cash / growth ** (2 * t) for t, cash in cash_flows(coupon, years))


def price_from_yield(coupon, years, yield_pct):
    return dirty_price(coupon, years, yield_pct) - accrued_interest(coupon, years)


def yield_from_price(coupon, years, clean_price):
    """Search for the yield that gives this price. There is no direct formula."""
    if clean_price <= 0:
        raise ValueError("Price must be above zero.")
    return find_root(lambda y: price_from_yield(coupon, years, y) - clean_price, -50, 1000,
                     "No yield gives that price.")


def risk_measures(coupon, years, yield_pct):
    growth = 1 + yield_pct / 200
    price = dirty_price(coupon, years, yield_pct)
    present_values = [(t, cash / growth ** (2 * t)) for t, cash in cash_flows(coupon, years)]

    # Macaulay duration: the average wait for your money, weighted by present value
    macaulay = sum(t * pv for t, pv in present_values) / price
    # Modified duration: the % price fall when yield rises by one percentage point
    modified = macaulay / growth
    # Convexity: how much the price line curves
    convexity = sum(pv * 2 * t * (2 * t + 1) for t, pv in present_values) / (4 * price * growth**2)
    # DV01: dollars lost per 100 of face when yield rises by 0.01%
    dv01 = modified * price / 10_000
    return {"macaulay": macaulay, "modified": modified, "convexity": convexity, "dv01": dv01}


def g_spread(years, yield_pct, par_yields):
    """Yield minus the Treasury yield at the same maturity, in bp."""
    return (yield_pct - treasury_yield(par_yields, years)) * 100


def z_spread(coupon, years, clean_price, par_yields):
    """The constant bp added to every zero rate that makes the cash flows worth the price."""
    curve = build_zero_curve(par_yields)
    target = clean_price + accrued_interest(coupon, years)
    flows = [(t, cash, zero_rate(curve, t)) for t, cash in cash_flows(coupon, years)]

    def gap(spread_bp):
        rates = ((t, cash, zero + spread_bp / 100) for t, cash, zero in flows)
        return sum(cash / (1 + rate / 200) ** (2 * t) for t, cash, rate in rates) - target

    return find_root(gap, -4000, 100_000, "No spread gives that price.")


def treasury_yield(par_yields, years):
    points = sorted((YEARS[label], value) for label, value in par_yields.items())
    return interpolate(points, years)


def price_change(risk, dirty, shift_bp):
    """Estimate a price change from duration, then from duration plus convexity."""
    shift = shift_bp / 10_000
    straight = -risk["modified"] * shift * dirty
    curved = straight + 0.5 * risk["convexity"] * shift**2 * dirty
    return straight, curved


def find_root(function, low, high, message):
    """Bisection: keep halving the range until the answer is pinned down."""
    f_low, f_high = function(low), function(high)
    if f_low * f_high > 0:
        raise ValueError(message)
    for _ in range(100):
        middle = (low + high) / 2
        f_middle = function(middle)
        if f_low * f_middle <= 0:
            high = middle
        else:
            low, f_low = middle, f_middle
    return (low + high) / 2


def bond_lab(coupon, years, quote, value, face_millions, shift_bp, par_yields):
    """Everything the bond lab page shows. `quote` is "yield" or "price"."""
    yield_pct = value if quote == "yield" else yield_from_price(coupon, years, value)
    clean = price_from_yield(coupon, years, yield_pct)
    accrued = accrued_interest(coupon, years)
    dirty = clean + accrued
    risk = risk_measures(coupon, years, yield_pct)
    dollars = face_millions * 10_000  # dollars gained when the price rises by 1

    def scenario(shift):
        exact = price_from_yield(coupon, years, yield_pct + shift / 100) - clean
        straight, curved = price_change(risk, dirty, shift)
        return {"shift": shift, "exact": exact * dollars, "duration": straight * dollars,
                "convexity": curved * dollars}

    hedges = []
    for label in ("2Y", "5Y", "10Y", "30Y"):
        # A new Treasury has a coupon equal to its yield, so its price is 100
        hedge_risk = risk_measures(par_yields[label], YEARS[label], par_yields[label])
        hedges.append({"label": label, "dv01": hedge_risk["dv01"] * 10_000,  # per $1 million
                       "face_millions": risk["dv01"] * face_millions / hedge_risk["dv01"]})

    growth = 1 + yield_pct / 200
    lowest = min(max(0.0, yield_pct - 4), yield_pct)  # start at zero, unless the yield is negative
    line = [lowest + i * (yield_pct + 4 - lowest) / 80 for i in range(81)]
    return {
        "yield": yield_pct, "clean": clean, "accrued": accrued, "dirty": dirty, **risk,
        "position_dv01": risk["dv01"] * dollars,
        "market_value": dirty * dollars,
        "treasury": treasury_yield(par_yields, years),
        "g_spread": g_spread(years, yield_pct, par_yields),
        "z_spread": z_spread(coupon, years, clean, par_yields),
        "chosen": scenario(shift_bp),
        "scenarios": [scenario(s) for s in (-200, -100, -50, -25, 25, 50, 100, 200)
                      if yield_pct + s / 100 >= 0],
        "hedges": hedges,
        "flows": [[t, cash, cash / growth ** (2 * t)] for t, cash in cash_flows(coupon, years)],
        "curve": [[y, price_from_yield(coupon, years, y),
                   clean + price_change(risk, dirty, (y - yield_pct) * 100)[0]] for y in line],
    }
