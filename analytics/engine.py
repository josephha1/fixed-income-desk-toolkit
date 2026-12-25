"""The front door the website uses to run this Python code inside the browser."""

import json

from analytics.bonds import bond_lab
from analytics.lbo import deal_lab, sensitivities
from analytics.memo import credit_memo
from analytics.paper import paper_book, paper_trade
from analytics.projections import fan_chart, future_curve, scenario_returns
from analytics.relative_value import pair_trade, screen
from analytics.savings import your_money
from analytics.zero_curve import curve_lab

FUNCTIONS = {
    "bond_lab": bond_lab,
    "credit_memo": credit_memo,
    "curve_lab": curve_lab,
    "deal_lab": deal_lab,
    "fan_chart": fan_chart,
    "future_curve": future_curve,
    "pair_trade": pair_trade,
    "paper_book": paper_book,
    "paper_trade": paper_trade,
    "scenario_returns": scenario_returns,
    "screen": screen,
    "sensitivities": sensitivities,
    "your_money": your_money,
}


def call(name, arguments):
    """Run one function. Arguments and results travel as JSON text."""
    try:
        return json.dumps({"result": FUNCTIONS[name](**json.loads(arguments))})
    except (ValueError, ZeroDivisionError, OverflowError) as problem:
        return json.dumps({"error": str(problem) or "These inputs do not work together."})
