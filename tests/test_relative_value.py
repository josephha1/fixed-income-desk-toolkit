import math

import pytest

from analytics.relative_value import fair_spread, fit_curve, median, pair_trade, screen

YIELDS = {"6M": 4, "1Y": 4, "2Y": 4, "5Y": 4, "10Y": 4, "30Y": 4}


def make_bonds(level, rating):
    return [
        {"id": f"{rating}{t}", "rating": rating, "sector": "Energy", "coupon": 5, "years": t,
         "spread": level + 30 * math.log(1 + t) + (1 if t % 2 else -1)}
        for t in range(2, 11)
    ]


def market():
    return [b for level, r in ((20, "AA"), (40, "A"), (80, "BBB"), (160, "BB"), (300, "B"))
            for b in make_bonds(level, r)]


def test_fit_recovers_a_known_curve():
    bonds = [{"years": t, "spread": 50 + 20 * math.log(1 + t)} for t in (2, 5, 10, 30)]
    assert fit_curve(bonds) == pytest.approx((50, 20))
    assert fair_spread((50, 20), 0) == 50


def test_wide_bond_is_flagged_cheap_and_tight_bond_rich():
    bonds = market()
    bonds[20]["spread"] += 60
    bonds[30]["spread"] -= 60
    flags = {b["id"]: b["flag"] for b in screen(bonds, YIELDS, False, 3)["bonds"]}
    assert flags[bonds[20]["id"]] == "cheap"
    assert flags[bonds[30]["id"]] == "rich"


def test_outlier_does_not_hide_itself():
    """The gap is measured against a curve fitted without the bond, so all 60 bp show up."""
    bonds = market()
    bonds[22]["spread"] += 60
    scored = {b["id"]: b for b in screen(bonds, YIELDS, False, 3)["bonds"]}
    assert scored[bonds[22]["id"]]["gap"] == pytest.approx(60, abs=3)


def test_pair_has_no_net_dv01():
    buy = {"dv01": 0.05, "yield": 6, "price": 98, "gap": 40}
    sell = {"dv01": 0.10, "yield": 5, "price": 101, "gap": -10}
    trade = pair_trade(buy, sell, 10, 0.5)
    assert trade["short_face"] * sell["dv01"] == pytest.approx(10 * buy["dv01"])
    assert trade["gap_closing"] == pytest.approx(5000 * 50 * 0.5)


def test_median():
    assert median([3, 1, 2]) == 2
    assert median([4, 1, 2, 3]) == 2.5
