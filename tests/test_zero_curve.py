import pytest

from analytics.zero_curve import (
    build_zero_curve, discount, forward_rate, par_yield, zero_rate,
)

SLOPED = {"6M": 3.0, "1Y": 3.2, "2Y": 3.5, "5Y": 4.0, "10Y": 4.5, "30Y": 5.0}


def test_flat_curve_has_equal_par_zero_and_forward_rates():
    curve = build_zero_curve({label: 4.0 for label in SLOPED})
    for years in (1, 5, 10, 30):
        assert zero_rate(curve, years) == pytest.approx(4.0)
    assert forward_rate(curve, 5, 5) == pytest.approx(4.0)


def test_one_year_by_hand():
    # 1.6 coupon in 6 months, then 101.6 in 1 year, must be worth 100
    curve = build_zero_curve(SLOPED)
    first = 1 / 1.015
    assert discount(curve, 0.5) == pytest.approx(first)
    assert discount(curve, 1) == pytest.approx((1 - 0.016 * first) / 1.016)


@pytest.mark.parametrize("label, years", [("1Y", 1), ("5Y", 5), ("10Y", 10), ("30Y", 30)])
def test_zero_curve_gives_back_the_par_yields(label, years):
    assert par_yield(build_zero_curve(SLOPED), years) == pytest.approx(SLOPED[label])


def test_upward_curve_puts_forwards_above_zeros_above_pars():
    curve = build_zero_curve(SLOPED)
    assert forward_rate(curve, 9, 1) > zero_rate(curve, 10) > SLOPED["10Y"]


def test_no_free_money_from_rolling():
    curve = build_zero_curve(SLOPED)
    direct = (1 + zero_rate(curve, 10) / 200) ** 20
    rolled = (1 + zero_rate(curve, 5) / 200) ** 10 * (1 + forward_rate(curve, 5, 5) / 200) ** 10
    assert direct == pytest.approx(rolled)
