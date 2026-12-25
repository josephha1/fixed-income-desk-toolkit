"""Breakeven inflation: the rule behind "After inflation" on the rates page. Most numbers are made up."""

import pytest

from analytics.treasury import REAL, REAL_TENORS, breakeven, parse_curves


def protected(real, inflation):
    """What an inflation-protected Treasury earns a year, compounding everything.

    The real yield compounds twice a year, like any Treasury yield. Inflation then lifts every payment.
    The answer is in the same units as an ordinary yield, so the two can be compared.
    """
    growth_in_a_year = (1 + real / 200) ** 2 * (1 + inflation / 100)
    return 200 * (growth_in_a_year ** 0.5 - 1)


def test_breakeven_is_the_gap_between_the_two_yields():
    assert breakeven({"10Y": 5.04}, {"10Y": 2.87}, "10Y") == 2.17


def test_breakeven_can_be_negative():
    # It happened to short maturities in late 2008, when markets priced in falling prices.
    assert breakeven({"5Y": 1.50}, {"5Y": 1.75}, "5Y") == -0.25


def test_breakeven_needs_both_yields():
    assert breakeven({"2Y": 4.85}, {"5Y": 2.70}, "2Y") is None
    assert breakeven({}, {"5Y": 2.70}, "5Y") is None


def test_no_inflation_leaves_only_the_real_yield():
    assert protected(2.87, 0) == pytest.approx(2.87)


@pytest.mark.parametrize("real", [-1.0, 0.0, 1.5, 3.0, 4.0])
@pytest.mark.parametrize("inflation", [0.0, 2.0, 5.0])
def test_adding_the_two_rates_is_close_enough(real, inflation):
    # The page adds real yield and inflation, as desks do. Full compounding changes the answer by less than 0.1 points.
    assert protected(real, inflation) == pytest.approx(real + inflation, abs=0.1)


def test_at_breakeven_both_bonds_earn_almost_the_same():
    assert protected(2.87, breakeven({"10Y": 5.04}, {"10Y": 2.87}, "10Y")) == pytest.approx(5.04, abs=0.02)


def test_real_yields_have_their_own_names_in_the_feed():
    feed = b"""<feed xmlns:d="urn:d"><properties><d:NEW_DATE>2026-01-02T00:00:00</d:NEW_DATE>
    <d:TC_5YEAR>1.45</d:TC_5YEAR><d:TC_10YEAR>1.90</d:TC_10YEAR><d:BC_10YEAR>4.10</d:BC_10YEAR></properties></feed>"""
    assert REAL == "daily_treasury_real_yield_curve"
    assert parse_curves(feed, REAL_TENORS) == [{"date": "2026-01-02", "yields": {"5Y": 1.45, "10Y": 1.90}}]
