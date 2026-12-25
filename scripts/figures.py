"""The numbers of the day for the glossary, in one small file that every page can load.

scripts/build_defaults.py calls this and saves data/figures.json. The words around the numbers are in lib/terms.ts.
"""

from analytics.bonds import price_from_yield, risk_measures, treasury_yield
from analytics.paper import level


def figures(treasury, weeks, markets, defaults, candles):
    """Yields are in percent, spreads in basis points and prices per 100 of face value."""
    latest = treasury["latest"]
    curves = {row["label"]: row["curve"] for row in treasury["comparisons"]}
    yields, ten = latest["yields"], latest["yields"]["10Y"]
    old_coupon = curves["1 year"]["yields"]["10Y"]
    risk = risk_measures(ten, 10, ten)  # a new 10-year note costs 100, because its coupon is the par yield
    slopes = [week["slopes"]["2s10s"] for week in weeks if week["slopes"]["2s10s"] is not None]
    funding, spread, distress = markets["funding"][-1], markets["premium"][-1], markets["distress"][-1]
    bond, curve, deal = (defaults[name]["result"] for name in ("bond_lab", "curve_lab", "deal_lab"))
    loan_spread = defaults["deal_lab"]["args"]["deal"]["loan_spread"]
    hold = defaults["deal_lab"]["args"]["deal"]["hold"]
    exit_year = next(row for row in deal["plan"]["exits"] if row["year"] == hold)
    ten_year = next(row for row in defaults["scenario_returns"]["result"]["bonds"] if row["name"] == "10-year Treasury")
    week = candles["periods"]["week"][-1]
    return {
        "date": latest["date"],
        "lowest": min(yields.values()), "highest": max(yields.values()),
        "ten": ten, "ten_change": round((ten - curves["1 day"]["yields"]["10Y"]) * 100, 1),
        "long_minus_short": round((yields["30Y"] - yields["1M"]) * 100, 1),
        "half_year_payment": 1000 * ten / 200,
        "old_coupon": old_coupon, "old_date": curves["1 year"]["date"],
        "old_price": price_from_yield(old_coupon, 9, treasury_yield(yields, 9)),
        "duration": risk["modified"], "convexity": risk["convexity"],
        "dv01_per_million": risk["dv01"] * 10_000,  # dv01 is for 100 of face value
        "slope": latest["slopes"]["2s10s"], "butterfly": round(level("2s5s10s", yields), 1),
        "slope_change": round(latest["slopes"]["2s10s"] - curves["1 month"]["slopes"]["2s10s"], 1),
        "slope_since": curves["1 month"]["date"],
        "inverted": sum(slope < 0 for slope in slopes), "weeks": len(slopes), "weeks_from": weeks[0]["date"],
        "zero": curve["end_rate"], "forward": curve["forward_rate"],
        "sofr": funding["sofr"], "sofr_date": funding["date"], "sofr_billions": funding["volume"],
        "fed_low": funding["low"], "fed_high": funding["high"],
        "carry": ten - funding["sofr"], "roll_down": ten_year["roll_down"],
        "spread": spread["spread"], "spread_month": spread["date"],
        "distress_ig": distress["ig"], "distress_hy": distress["hy"], "distress_date": distress["date"],
        "g_spread": bond["g_spread"], "z_spread": bond["z_spread"],
        "hedge_millions": next(row["face_millions"] for row in bond["hedges"] if row["label"] == "10Y"),
        "loan_rate": funding["sofr"] + loan_spread / 100, "loan_spread": loan_spread,
        "ebitda": deal["plan"]["ebitda"], "leverage": deal["plan"]["debt"] / deal["plan"]["ebitda"],
        "hold": hold, "irr": exit_year["irr"], "moic": exit_year["moic"],
        "breakeven": latest["breakeven"]["10Y"], "real": latest["real"]["10Y"],
        "week_open": week[2], "week_close": week[5], "week_end": week[1],
    }
