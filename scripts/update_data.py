"""Refresh data/treasury.json. Run with: python -m scripts.update_data

Keeps this year and last year, which is enough for daily and weekly changes.
If the download fails, the old file is left untouched.
"""

import json
from datetime import date
from pathlib import Path

from analytics.treasury import TENORS, download_year, parse_curves, slope_bp

OUTPUT = Path(__file__).resolve().parent.parent / "data" / "treasury.json"


def main():
    this_year = date.today().year
    curves = []
    for year in (this_year - 1, this_year):
        curves += parse_curves(download_year(year))
    if not curves:
        raise SystemExit("Treasury returned no curves, so the old file was kept.")

    for curve in curves:
        curve["slopes"] = {
            "2s10s": slope_bp(curve["yields"], "2Y", "10Y"),
            "5s30s": slope_bp(curve["yields"], "5Y", "30Y"),
        }

    result = {
        "source": "US Treasury, daily par yield curve",
        "tenors": [{"label": label, "years": years} for label, _, years in TENORS],
        "curves": curves,
    }
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(result, separators=(",", ":")) + "\n")
    latest = curves[-1]
    print(f"Saved {len(curves)} days. Latest {latest['date']}: {latest['yields']}")


if __name__ == "__main__":
    main()
