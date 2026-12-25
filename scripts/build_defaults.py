"""Work out each tool's opening screen, so pages show numbers before Python loads.

Run with: python -m scripts.build_defaults
"""

import csv
import json
from pathlib import Path

from analytics.engine import FUNCTIONS
from analytics.projections import backtest, market_policy_path
from scripts.figures import figures

DATA = Path(__file__).resolve().parent.parent / "data"


def main():
    latest = json.loads((DATA / "treasury.json").read_text())["latest"]
    yields = latest["yields"]
    weeks = json.loads((DATA / "history.json").read_text())["weeks"]
    bonds = read_bonds()
    funding = json.loads((DATA / "markets.json").read_text())["funding"][-1]
    sofr = funding["sofr"]
    company = json.loads((DATA / "deals.json").read_text())[0]
    deal = company["deal"]
    market = {"par_yields": yields, "sofr": sofr}
    inputs = {
        "curve_lab": {"par_yields": yields, "start": 5, "length": 5},
        "bond_lab": {"coupon": 6.5, "years": 8, "quote": "yield", "value": 7.5,
                     "face_millions": 10, "shift_bp": 100, "par_yields": yields},
        "screen": {"bonds": bonds, "par_yields": yields, "use_sector": True, "threshold": 1.5},
        "deal_lab": {"deal": deal, **market, "ebitda_shock": 20, "rate_shock": 100, "distress_multiple": 6},
        "sensitivities": {"deal": deal, **market},
        "future_curve": {"par_yields": yields, "months": 12},
        "fan_chart": {"tenor": "10Y", "months": 24, "center": "today", "par_yields": yields,
                      "history": [week["yields"]["10Y"] for week in weeks if "10Y" in week["yields"]]},
        "scenario_returns": {"par_yields": yields, "months": 12, "yield_bp": 50, "spread_bp": 25},
        "your_money": {"amount": 1000, "tenor": "10Y", "shift_bp": 100, "inflation": None, "reinvest": False, "market": latest, "year_ago": json.loads((DATA / "treasury.json").read_text())["comparisons"][-1]["curve"]},
    }
    defaults = {
        name: {"args": args, "result": FUNCTIONS[name](**args)} for name, args in inputs.items()
    }
    # Two answers for the projections page with no inputs to change, so the browser never runs them
    sep_years = json.loads((DATA / "projections.json").read_text())["sep"]["years"][:-1]
    defaults["market_policy_path"] = {"result": market_policy_path(yields, latest["date"], sep_years)}
    defaults["backtest"] = {"result": {tenor: backtest(weeks, tenor) for tenor in ("3M", "2Y", "5Y", "10Y", "30Y")}}
    # The credit memo reads the deal lab's results, so it comes after them
    lab = defaults["deal_lab"]
    shocks = {name: lab["args"][name] for name in ("ebitda_shock", "rate_shock", "distress_multiple")}
    defaults["credit_memo"] = {"result": FUNCTIONS["credit_memo"](
        deal=deal, company=company["company"], result=lab["result"], **shocks,
        curve_date=latest["date"], sofr_date=funding["date"], sofr=sofr)}
    (DATA / "defaults.json").write_text(json.dumps(defaults, separators=(",", ":")) + "\n")
    treasury, markets, candles = (json.loads((DATA / file).read_text()) for file in ("treasury.json", "markets.json", "candles/10y.json"))
    (DATA / "figures.json").write_text(json.dumps(figures(treasury, weeks, markets, defaults, candles), indent=1) + "\n")
    print("Saved opening screens for:", ", ".join(defaults))


def read_bonds():
    with (DATA / "bonds.csv").open() as file:
        return [
            {**row, "coupon": float(row["coupon"]), "years": float(row["years"]),
             "spread": float(row["spread"]), "size_millions": int(row["size_millions"])}
            for row in csv.DictReader(file)
        ]


if __name__ == "__main__":
    main()
