"""Work out each tool's opening screen, so pages show numbers before Python loads.

Run with: python -m scripts.build_defaults
"""

import csv
import json
from pathlib import Path

from analytics.engine import FUNCTIONS

DATA = Path(__file__).resolve().parent.parent / "data"


def main():
    yields = json.loads((DATA / "treasury.json").read_text())["latest"]["yields"]
    bonds = read_bonds()
    sofr = json.loads((DATA / "markets.json").read_text())["funding"][-1]["sofr"]
    deal = json.loads((DATA / "deals.json").read_text())[0]["deal"]
    market = {"par_yields": yields, "sofr": sofr}
    inputs = {
        "curve_lab": {"par_yields": yields, "start": 5, "length": 5},
        "bond_lab": {"coupon": 6.5, "years": 8, "quote": "yield", "value": 7.5,
                     "face_millions": 10, "shift_bp": 100, "par_yields": yields},
        "screen": {"bonds": bonds, "par_yields": yields, "use_sector": True, "threshold": 1.5},
        "deal_lab": {"deal": deal, **market, "ebitda_shock": 20, "rate_shock": 100, "distress_multiple": 6},
        "sensitivities": {"deal": deal, **market},
    }
    defaults = {
        name: {"args": args, "result": FUNCTIONS[name](**args)} for name, args in inputs.items()
    }
    (DATA / "defaults.json").write_text(json.dumps(defaults, separators=(",", ":")) + "\n")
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
