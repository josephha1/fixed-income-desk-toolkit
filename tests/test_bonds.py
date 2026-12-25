import pytest

from analytics.bonds import (
    accrued_interest, bond_lab, dirty_price, price_change, price_from_yield, risk_measures,
    yield_from_price, z_spread,
)

CURVE = {"6M": 3.0, "1Y": 3.2, "2Y": 3.5, "5Y": 4.0, "10Y": 4.5, "30Y": 5.0}


@pytest.mark.parametrize("years", [1, 5, 30])
def test_bond_is_worth_100_when_coupon_equals_yield(years):
    assert price_from_yield(5, years, 5) == pytest.approx(100)


def test_one_year_bond_by_hand():
    # 3 after six months and 103 after a year, at 8%: 3/1.04 + 103/1.04^2
    assert price_from_yield(6, 1, 8) == pytest.approx(3 / 1.04 + 103 / 1.04**2)


@pytest.mark.parametrize("coupon, years, price", [(5, 10, 92), (0, 30, 20), (9, 7.25, 104)])
def test_price_and_yield_undo_each_other(coupon, years, price):
    y = yield_from_price(coupon, years, price)
    assert price_from_yield(coupon, years, y) == pytest.approx(price)


def test_accrued_halfway_between_coupons():
    assert accrued_interest(6, 9.75) == pytest.approx(1.5)
    assert accrued_interest(6, 10) == pytest.approx(0)


def test_zero_coupon_duration_equals_maturity():
    assert risk_measures(0, 10, 5)["macaulay"] == pytest.approx(10)


@pytest.mark.parametrize("coupon, years, y", [(5, 10, 6), (8, 7.25, 9), (0, 30, 4)])
def test_risk_measures_match_repricing(coupon, years, y):
    """Bump the yield a tiny amount and measure. The formulas must agree."""
    risk = risk_measures(coupon, years, y)
    up, mid, down = (dirty_price(coupon, years, y + bump) for bump in (0.01, 0, -0.01))
    assert risk["dv01"] == pytest.approx((down - up) / 2, rel=1e-5)
    assert risk["convexity"] == pytest.approx((up + down - 2 * mid) / mid / 0.0001**2, rel=1e-3)


def test_convexity_improves_the_estimate():
    risk, before = risk_measures(5, 30, 5), dirty_price(5, 30, 5)
    exact = dirty_price(5, 30, 7) - before
    straight, curved = price_change(risk, before, 200)
    assert abs(curved - exact) < abs(straight - exact)
    assert straight < exact  # duration alone overstates the loss


def test_treasury_has_no_z_spread():
    assert z_spread(4.5, 10, 100, CURVE) == pytest.approx(0, abs=1e-6)


def test_z_spread_is_positive_when_cheaper_than_treasuries():
    assert z_spread(4.5, 10, 95, CURVE) > 0


def test_hedge_matches_position_dv01():
    lab = bond_lab(6, 7, "yield", 7, 10, 50, CURVE | {"7Y": 4.2})
    ten = next(h for h in lab["hedges"] if h["label"] == "10Y")
    # Each hedge DV01 is in dollars per $1 million of face
    assert ten["face_millions"] * ten["dv01"] == pytest.approx(lab["position_dv01"])


def test_chart_still_covers_a_negative_yield():
    """A zero-coupon bond priced over 100 has a negative yield. The chart must still include it."""
    lab = bond_lab(0, 5, "price", 150, 10, 100, CURVE | {"7Y": 4.2})
    yields = [y for y, _, _ in lab["curve"]]
    assert yields == sorted(yields)
    assert yields[0] <= lab["yield"] <= yields[-1]


def test_impossible_price_is_refused():
    with pytest.raises(ValueError):
        yield_from_price(5, 10, -3)
