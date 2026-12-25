"""The front door the website uses to run this Python code inside the browser."""

import json

from analytics.bonds import bond_lab
from analytics.lbo import deal_lab, sensitivities
from analytics.relative_value import pair_trade, screen
from analytics.zero_curve import curve_lab

FUNCTIONS = {
    "bond_lab": bond_lab,
    "curve_lab": curve_lab,
    "deal_lab": deal_lab,
    "pair_trade": pair_trade,
    "screen": screen,
    "sensitivities": sensitivities,
}


def call(name, arguments):
    """Run one function. Arguments and results travel as JSON text."""
    try:
        return json.dumps({"result": FUNCTIONS[name](**json.loads(arguments))})
    except (ValueError, ZeroDivisionError, OverflowError) as problem:
        return json.dumps({"error": str(problem) or "These inputs do not work together."})
