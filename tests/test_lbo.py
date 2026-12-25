import json
from pathlib import Path

import pytest

from analytics.lbo import breaking_points, close_deal, deal_lab, problems, rate_path, run_deal, sensitivities, value_bridge, recovery
from analytics.zero_curve import build_zero_curve, discount

YIELDS = {"6M": 4, "1Y": 4, "2Y": 4, "5Y": 4, "10Y": 4, "30Y": 4}
DEALS = json.loads((Path(__file__).parent.parent / "data" / "deals.json").read_text())
DEAL = DEALS[0]["deal"]


@pytest.mark.parametrize("deal", [d["deal"] for d in DEALS])
@pytest.mark.parametrize("miss, rates", [(0, 0), (30, 200), (60, 300)])
def test_books_balance_every_year(deal, miss, rates):
    start = close_deal(deal, YIELDS)
    assert sum(start["sources"].values()) == pytest.approx(sum(start["uses"].values()))
    for year in run_deal(deal, YIELDS, 4, miss, rates)["years"]:
        assert year["balance_check"] == pytest.approx(0, abs=1e-6)


def test_first_year_by_hand():
    """A simple deal that can be checked on paper."""
    deal = {**DEAL, "revenue": 1000, "margin": 20, "margin_gain": 0, "growth": 0, "entry_multiple": 10,
            "loan_turns": 4, "secured_turns": 0, "unsecured_turns": 0, "loan_spread": 400, "loan_price": 100,
            "floor": 0, "amortization": 1, "sweep": 100, "tax": 25, "capex": 3, "depreciation": 3,
            "working_capital": 10, "min_cash": 50, "revolver_size": 0, "financing_fee": 0, "deal_fee": 0,
            "follow_forwards": False}
    result = run_deal(deal, YIELDS, 4)
    year = result["years"][0]
    assert result["equity"] == pytest.approx(1250)         # 2,000 price + 50 cash - 800 loan
    assert year["interest"] == pytest.approx(64)           # 800 at 8%
    # Interest is capped at 60 (30% of 200), so tax is 25% of 200 - 30 - 60
    assert year["tax"] == pytest.approx(27.5)
    assert year["free_cash"] == pytest.approx(200 - 27.5 - 30 - 64)
    assert year["loan"] == pytest.approx(800 - 78.5)       # 8 scheduled, 70.5 swept


def test_no_debt_means_no_interest():
    deal = {**DEAL, "loan_turns": 0, "secured_turns": 0, "unsecured_turns": 0, "revolver_size": 0}
    result = run_deal(deal, YIELDS, 4)
    assert result["years"][0]["interest"] == 0
    deal_lab(deal, YIELDS, 4, 20, 100, 6)
    assert sensitivities(deal, YIELDS, 4)["leverage_rates"] is None


def test_bridge_adds_up():
    bridge = value_bridge(DEAL, run_deal(DEAL, YIELDS, 4))
    total = bridge.pop("Total gain")
    assert sum(bridge.values()) == pytest.approx(total)


def test_worse_plan_is_never_better_for_the_sponsor():
    returns = [run_deal(DEAL, YIELDS, 4, miss)["exits"][-1]["irr"] for miss in range(0, 60, 5)]
    assert returns == sorted(returns, reverse=True)
    assert run_deal(DEAL, YIELDS, 4, 0, 200)["exits"][-1]["irr"] < returns[0]


def test_breaking_point_is_where_the_test_flips():
    point = next(p for p in breaking_points(DEAL, YIELDS, 4) if p["name"] == "The company runs out of cash")
    texts = lambda miss: [t for _, _, t in problems(run_deal(DEAL, YIELDS, 4, miss))]
    assert "Runs out of cash" in texts(point["miss"])
    assert "Runs out of cash" not in texts(point["miss"] - 0.2)


def test_flat_curve_gives_flat_forwards():
    assert rate_path(YIELDS, 3, True) == pytest.approx([4] * 7)
    assert rate_path(YIELDS, 3, False, 100) == [4] * 7


def test_each_forward_covers_one_year():
    """On a sloped curve, year 3's rate is the one that links the year 2 and year 3 discount factors."""
    sloped = {"6M": 3, "1Y": 3.2, "2Y": 3.5, "5Y": 4, "10Y": 4.5, "30Y": 5}
    curve = build_zero_curve(sloped)
    for year, rate in enumerate(rate_path(sloped, 3, True)):
        assert (1 + rate / 200) ** 2 == pytest.approx(discount(curve, year) / discount(curve, year + 1))


def test_no_first_lien_debt_means_no_covenant():
    """With only unsecured notes there is no first lien leverage to test, however far the revolver is drawn."""
    deal = {**DEAL, "loan_turns": 0, "secured_turns": 0, "unsecured_turns": 5}
    result = run_deal(deal, YIELDS, 4, 50)
    assert result["years"][-1]["revolver"] > 0.4 * deal["revolver_size"]
    assert "Breaks the revolver covenant" not in [text for _, _, text in problems(result)]


def test_bridge_adds_up_when_equity_is_wiped_out():
    result = run_deal({**DEAL, "growth": -10, "exit_multiple": 4}, YIELDS, 4)
    assert result["exits"][-1]["equity"] == 0
    bridge = value_bridge(DEAL | {"growth": -10, "exit_multiple": 4}, result)
    total = bridge.pop("Total gain")
    assert sum(bridge.values()) == pytest.approx(total)


def test_unpaid_bills_are_paid_before_the_sponsor():
    result = run_deal(DEAL, YIELDS, 4, 60)
    unpaid = result["years"][-1]["unpaid"]
    assert unpaid > 0
    rows = recovery(result, 1000, 10)      # a price high enough to pay everyone
    assert sum(row["owed"] for row in rows[:-1]) == pytest.approx(result["years"][-1]["debt"])


def test_leverage_table_has_the_deal_in_the_middle_row():
    deal = {**DEAL, "loan_turns": 1, "secured_turns": 0, "unsecured_turns": 0}
    table = sensitivities(deal, YIELDS, 4)["leverage_irr"]
    assert table["rows"][2] == 1
    assert table["cells"][2][2] == pytest.approx(run_deal(deal, YIELDS, 4)["exits"][-1]["irr"])


def test_too_much_debt_is_refused():
    with pytest.raises(ValueError, match="no equity"):
        close_deal({**DEAL, "loan_turns": 20}, YIELDS)


def test_middle_of_the_table_matches_the_model():
    table = sensitivities(DEAL, YIELDS, 4)["entry_exit"]
    assert table["cells"][2][2] == pytest.approx(run_deal(DEAL, YIELDS, 4)["exits"][-1]["irr"])
