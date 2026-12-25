import json
import re
from pathlib import Path

import pytest

from analytics.lbo import deal_lab
from analytics.memo import RULES, credit_memo
from analytics.number_check import find_numbers, rounds_to

DATA = Path(__file__).parent.parent / "data"
YIELDS = json.loads((DATA / "treasury.json").read_text())["latest"]["yields"]
COMPANIES = json.loads((DATA / "deals.json").read_text())
SOFR, CURVE_DATE, SOFR_DATE = 4.19, "2026-12-24", "2026-12-23"


def write(deal, name="Test company", miss=20, rate=100, multiple=6):
    result = deal_lab(deal, YIELDS, SOFR, miss, rate, multiple)
    return result, credit_memo(deal, name, result, miss, rate, multiple, CURVE_DATE, SOFR_DATE, SOFR)


def allowed_numbers(deal, result, miss, rate, multiple):
    """Every number the memo may use, by unit, taken straight from the model and its inputs."""
    plan, stressed = result["plan"], result["stressed"]
    years = plan["years"] + stressed["years"]
    limits = {unit: [v for _, u, good, weak, _ in RULES if u == unit for v in (good, weak)] for unit in ("x", "%")}
    return {
        "date": [CURVE_DATE, SOFR_DATE],
        "$m": [plan["price"], plan["ebitda"], plan["equity"], plan["debt"], sum(plan["uses"].values()), deal["revolver_size"],
               *plan["sources"].values(), *[r["owed"] for r in result["recovery"]],
               *[y[key] for y in years for key in ("debt", "ebitda", "free_cash", "liquidity")]],
        "x": [deal["entry_multiple"], multiple, plan["debt"] / plan["ebitda"], *limits["x"],
              *[y[key] for y in years for key in ("leverage", "interest_cover", "fixed_charge_cover")],
              *[case["fixed_cover"] for case in result["grid"]]],
        "%": [SOFR, miss, deal["loan_price"], 40, 5, *limits["%"], *plan["coupons"].values(),     # 40 and 5 are fixed in lbo.py
              plan["equity"] / sum(plan["uses"].values()) * 100,
              plan["exits"][-1]["irr"], stressed["exits"][-1]["irr"],
              *[y[key] for y in years for key in ("loan_rate", "fcf_to_debt")],
              *[b["miss"] for b in result["breaks"] if b["miss"] is not None],
              *[r["share"] for r in result["recovery"] if r["share"] is not None]],
        "bp": [deal["loan_spread"], rate, 200],
        "number": [y["year"] for y in years] + [deal["margin_gain"]],
    }


def strays(text, allowed):
    def known(n):
        if n["unit"] == "date":
            return n["value"] in allowed["date"]
        return any(rounds_to(exact, n["value"], n["step"]) for exact in allowed[n["unit"]])
    return [n["text"] for n in find_numbers(text) if not known(n)]


@pytest.mark.parametrize("company", COMPANIES, ids=lambda c: c["name"])
@pytest.mark.parametrize("miss, rate, multiple", [(20, 100, 6), (0, 0, 8), (45, 300, 3)])
def test_memo_only_uses_numbers_from_the_model(company, miss, rate, multiple):
    result, memo = write(company["deal"], company["company"], miss, rate, multiple)
    allowed = allowed_numbers(company["deal"], result, miss, rate, multiple)
    assert len(find_numbers(memo["text"])) > 40
    assert strays(memo["text"], allowed) == []
    price = f"${result['plan']['price']:,.0f} million"
    assert strays(memo["text"].replace(price, "$9,999 million"), allowed) == ["$9,999 million"]


def test_recommendations_for_the_sample_companies():
    decisions = {c["name"]: write(c["deal"])[1]["decision"] for c in COMPANIES}
    assert decisions["Software"] == "Approve with conditions"      # 6.25x debt is over the 6.00x limit


def test_severe_case_is_declined():
    deal = {**COMPANIES[0]["deal"], "loan_turns": 6.5, "loan_spread": 700}
    _, memo = write(deal, miss=30, rate=200, multiple=4)
    assert memo["decision"] == "Decline"
    assert {t["name"]: t["result"] for t in memo["tests"]}["Debt to EBITDA at close"] == "fail"
    assert memo["conditions"] == [] and "8.50x" in memo["reason"]


@pytest.mark.parametrize("change", [
    {"loan_turns": 0, "secured_turns": 0, "unsecured_turns": 0},
    {"margin": 3, "margin_gain": -3},
    {"revolver_size": 0, "undrawn_fee": 0},
    {"loan_turns": 0},
    {"margin": 5, "margin_gain": -1},
])
def test_unusual_inputs_still_make_a_memo(change):
    _, memo = write({**COMPANIES[0]["deal"], **change})
    assert memo["decision"] and "99.00x" not in memo["text"] and not re.search(r"\b(nan|inf)\b", memo["text"])
