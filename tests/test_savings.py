import json
from math import sqrt

import pytest

from analytics.bonds import accrued_interest, dirty_price, price_from_yield, risk_measures
from analytics.engine import call
from analytics.savings import (
    a_year_ago, add_months, bill_growth, duration, even_after, have, in_todays_money, market_inflation,
    moments, payments, received, sale_price, schedule, your_money,
)

YIELDS = {"1M": 3.0, "6M": 3.4, "1Y": 3.6, "2Y": 4.0, "5Y": 4.2, "10Y": 4.5, "30Y": 5.0}
MARKET = {"date": "2026-08-31", "yields": YIELDS, "breakeven": {"5Y": 2.0, "10Y": 2.2, "30Y": 2.4}}
YEAR_AGO = {"date": "2025-08-29", "yields": YIELDS | {"2Y": 3.0, "10Y": 3.5}}


# What you are paid

def test_two_year_note_by_hand():
    # $1,000 at 5% pays $25 every six months, and the $1,000 comes back with the last one
    assert payments(1000, 2, 5) == [(0.5, 25), (1, 25), (1.5, 25), (2, 1025)]


def test_bills_by_hand():
    assert payments(1000, 0.25, 4) == [(0.25, pytest.approx(1010))]  # a quarter of 4%
    assert payments(1000, 0.5, 4) == [(0.5, pytest.approx(1020))]    # half of 4%
    assert payments(1000, 1, 4) == [(1, pytest.approx(1040.40))]     # 1000 x 1.02 x 1.02


@pytest.mark.parametrize("years", [0.6, 0.75, 1])
def test_long_bill_agrees_with_treasurys_own_formula(years):
    """31 CFR part 356, appendix B, VI.D.2 solves a quadratic to get a bill's yield from its price."""
    price = 100 / bill_growth(4, years)
    a, b, c = years / 2 - 0.25, years, (price - 100) / price
    assert (-b + sqrt(b * b - 4 * a * c)) / (2 * a) == pytest.approx(0.04)


def test_interest_on_interest_by_hand():
    # 10% a year is 5% each half-year: 50, then 5% of 1050, of 1102.50 and of 1157.625
    rows = schedule(1000, 2, 10, "2026-08-31", reinvest=True)
    assert [row[2] for row in rows] == pytest.approx([50, 52.5, 55.125, 57.88125])
    assert rows[-1][3] == pytest.approx(1000 * 1.05**4 - 1000)
    assert [row[2] for row in schedule(1000, 2, 10, "2026-08-31")] == pytest.approx([50] * 4)


def test_payment_dates_use_the_last_day_of_a_short_month():
    assert add_months("2026-08-31", 6) == "2027-02-28"
    assert add_months("2027-08-31", 6) == "2028-02-29"
    assert add_months("2026-12-24", 1) == "2027-01-24"
    assert schedule(1000, 2, 5, "2026-08-31")[-1][1] == "2028-08-31"


# Today's money

def test_todays_money_by_hand():
    # Prices are 2% higher after a year and 4.04% higher after two
    assert in_todays_money([(1, 102), (2, 104.04)], 2) == pytest.approx(200)
    assert in_todays_money([(10, 1000)], 0) == 1000


def test_market_inflation_uses_the_nearest_published_maturity():
    assert market_inflation(MARKET["breakeven"], 1 / 12) == ("5Y", 2.0)
    assert market_inflation(MARKET["breakeven"], 10) == ("10Y", 2.2)
    assert market_inflation({"5Y": None, "10Y": 2.2}, 2) == ("10Y", 2.2)
    with pytest.raises(ValueError):
        market_inflation({"5Y": None}, 5)


# Selling before the end

def test_sale_by_hand():
    # A two-year note at 5%, sold at once after yields rise to 6%, which is 3% each half-year
    expected = 25 / 1.03 + 25 / 1.03**2 + 25 / 1.03**3 + 1025 / 1.03**4
    assert sale_price(1000, 2, 5, 0, 6) == pytest.approx(expected)
    assert expected == pytest.approx(981.41, abs=0.005)


@pytest.mark.parametrize("years, after, new_yield", [(2, 0.25, 6), (10, 3, 2.5), (10, 3.75, 7), (30, 11.5, 5)])
def test_sale_agrees_with_the_bond_lab(years, after, new_yield):
    left = years - after
    quoted = price_from_yield(4.5, left, new_yield) + accrued_interest(4.5, left)
    assert sale_price(1000, years, 4.5, after, new_yield) == pytest.approx(10 * quoted)


def test_bill_and_one_coupon_bond_agree_at_six_months():
    assert sale_price(100, 0.5, 4, 0, 5) == pytest.approx(dirty_price(4, 0.5, 5))


@pytest.mark.parametrize("years", [2, 10, 30])
def test_nothing_is_lost_while_yields_stand_still(years):
    for after in range(years + 1):  # each year has paid 5% by its end, and the bond is still worth 1000
        assert sum(have(1000, years, 5, after)) == pytest.approx(1000 + 50 * after)


@pytest.mark.parametrize("years", [1 / 12, 1, 10])
@pytest.mark.parametrize("shift", [-300, 100, 300])
def test_holding_to_the_end_pays_the_same_whatever_yields_do(years, shift):
    flows = payments(1000, years, 4.5)
    assert have(1000, years, 4.5, years, shift) == (pytest.approx(received(flows, years)), 0)


@pytest.mark.parametrize("years", [0.5, 1, 2, 10, 30])
@pytest.mark.parametrize("reinvest", [False, True])
def test_the_wait_until_a_sale_breaks_even(years, reinvest):
    wait = even_after(1000, years, 5, 150, reinvest)
    assert 0 < wait < years
    assert sum(have(1000, years, 5, wait, 150, reinvest)) == pytest.approx(1000)
    assert sum(have(1000, years, 5, wait * 0.9, 150, reinvest)) < 1000
    assert even_after(1000, years, 5, 0, reinvest) == even_after(1000, years, 5, -50, reinvest) == 0


def test_reinvested_payments_make_up_the_price_loss_at_the_duration():
    """A textbook result: at the Macaulay duration, a small move either way costs next to nothing."""
    wait = risk_measures(5, 10, 5)["macaulay"]
    still, up, down = (sum(have(1000, 10, 5, wait, shift, reinvest=True)) for shift in (0, 10, -10))
    assert up == pytest.approx(still, abs=0.02) and down == pytest.approx(still, abs=0.02)
    assert min(up, down) >= still


@pytest.mark.parametrize("years", [1 / 12, 0.5, 1, 2, 10, 30])
def test_duration_matches_repricing(years):
    up, down = (sale_price(100, years, 5, 0, 5 + bump) for bump in (0.01, -0.01))
    assert duration(years, 5) == pytest.approx((down - up) / 0.02, rel=1e-5)


def test_a_fall_in_yields_stops_at_zero():
    assert have(1000, 2, 2, 0, -300)[1] == pytest.approx(1040)  # only the payments themselves are left


def test_a_real_year_by_hand():
    # Bought at 3%, collected two payments of 15, sold as a one-year note when those yield 3.6%
    case = a_year_ago(1000, "2Y", YEAR_AGO, MARKET)
    assert case["collected"] == pytest.approx(30)
    assert case["price"] == pytest.approx(15 / 1.018 + 1015 / 1.018**2)
    assert a_year_ago(1000, "1Y", YEAR_AGO, MARKET) is None


# The page

@pytest.mark.parametrize("tenor", YIELDS)
@pytest.mark.parametrize("reinvest", [False, True])
def test_the_page_agrees_with_itself(tenor, reinvest):
    page = your_money(2500, tenor, 0, None, reinvest, MARKET, YEAR_AGO)
    assert page["path"][0][1] == pytest.approx(2500)
    assert page["path"][-1][1:] == pytest.approx([page["total"]] * 4)  # by the end, all of it is paid out
    assert page["schedule"][-1][3] == pytest.approx(page["interest"])
    assert [row[0] for row in page["path"]] == moments(page["years"])
    assert len(page["compare"]) == len(YIELDS)
    assert next(row for row in page["compare"] if row["tenor"] == tenor)["total"] == page["total"]
    assert page["real_total"] < page["total"]


def test_reinvesting_grows_at_the_yield():
    page = your_money(1000, "10Y", 0, 0, True, MARKET, YEAR_AGO)
    assert page["total"] == page["real_total"] == pytest.approx(1000 * 1.0225**20)


def test_the_browser_can_call_it():
    arguments = {"amount": 1000, "tenor": "10Y", "shift_bp": 100, "inflation": None, "reinvest": False,
                 "market": MARKET, "year_ago": YEAR_AGO}
    assert json.loads(call("your_money", json.dumps(arguments)))["result"]["total"] == pytest.approx(1450)
