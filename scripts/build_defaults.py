"""Work out each tool's opening screen, so pages show numbers before Python loads.

Run with: python -m scripts.build_defaults
"""

import json
from pathlib import Path

from analytics.engine import FUNCTIONS

DATA = Path(__file__).resolve().parent.parent / "data"


def main():
    yields = json.loads((DATA / "treasury.json").read_text())["latest"]["yields"]
    inputs = {
        "curve_lab": {"par_yields": yields, "start": 5, "length": 5},
        "bond_lab": {"coupon": 6.5, "years": 8, "quote": "yield", "value": 7.5,
                     "face_millions": 10, "shift_bp": 100, "par_yields": yields},
    }
    defaults = {
        name: {"args": args, "result": FUNCTIONS[name](**args)} for name, args in inputs.items()
    }
    (DATA / "defaults.json").write_text(json.dumps(defaults, separators=(",", ":")) + "\n")
    print("Saved opening screens for:", ", ".join(defaults))


if __name__ == "__main__":
    main()
