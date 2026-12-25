"""Refresh the website's data. Run with: python -m scripts.update_data

Writes three files:
  data/treasury.json  the latest curve and the earlier ones it is compared with
  data/history.json   one curve a week since 2006, for the time machine
  data/markets.json   SOFR and corporate credit conditions

The first run downloads every year. Later runs only download the last two.
If a download fails, the old files are left untouched.
"""

import json
from datetime import date
from pathlib import Path

from analytics.curve_moves import (
    curve_days_ago, describe_move, last_curve_each_week, slopes,
)
from analytics.money_and_credit import (
    AVERAGES_URL, CMDI_URL, EBP_URL, EFFR_URL, SOFR_URL, download, parse_averages,
    parse_bond_premium, parse_distress, parse_funding, percentile,
)
from analytics.treasury import TENORS, download_year, parse_curves

DATA = Path(__file__).resolve().parent.parent / "data"
FIRST_YEAR = 2006  # the 30-year bond returned to the curve in February 2006
QUARTER = 13  # weeks


def main():
    this_year = date.today().year
    old_weeks = read_old_weeks(before=f"{this_year - 1}-01-01")
    start = this_year - 1 if old_weeks else FIRST_YEAR

    daily = []
    for year in range(start, this_year + 1):
        daily += parse_curves(download_year(year))
    if not daily:
        raise SystemExit("Treasury returned no curves, so the old files were kept.")

    markets = markets_view()

    save("treasury.json", latest_view(daily))
    save("history.json", history_view(last_curve_each_week(old_weeks + daily)))
    save("markets.json", markets)
    print(f"Latest curve: {daily[-1]['date']} {daily[-1]['yields']}")


def latest_view(daily):
    latest = daily[-1]
    comparisons = [("1 day", daily[-2])] + [
        (label, curve_days_ago(daily, days))
        for label, days in (("1 week", 7), ("1 month", 30), ("1 year", 365))
    ]
    return {
        "source": "US Treasury, daily par yield curve",
        "tenors": [{"label": label, "years": years} for label, _, years in TENORS],
        "latest": {**latest, "slopes": slopes(latest["yields"])},
        "comparisons": [
            {
                "label": label,
                "curve": {**curve, "slopes": slopes(curve["yields"])},
                "move": describe_move(curve["yields"], latest["yields"]),
            }
            for label, curve in comparisons
        ],
    }


def history_view(weeks):
    result = []
    for i, week in enumerate(weeks):
        move = describe_move(weeks[i - QUARTER]["yields"], week["yields"]) if i >= QUARTER else None
        result.append({**week, "slopes": slopes(week["yields"]), "quarter_move": move})
    return {"source": "US Treasury, last par yield curve of each week", "weeks": result}


def markets_view():
    funding = parse_funding(download(SOFR_URL), download(EFFR_URL))
    premium = parse_bond_premium(download(EBP_URL))
    distress = parse_distress(download(CMDI_URL))

    def rank(rows, field):
        return percentile([row[field] for row in rows], rows[-1][field])

    return {
        "funding": last_curve_each_week(funding),
        "averages": parse_averages(download(AVERAGES_URL)),
        "premium": premium,
        "distress": distress,
        "percentiles": {
            "spread": rank(premium, "spread"), "premium": rank(premium, "premium"),
            "ig": rank(distress, "ig"), "hy": rank(distress, "hy"),
        },
    }


def read_old_weeks(before):
    path = DATA / "history.json"
    if not path.exists():
        return []
    weeks = json.loads(path.read_text())["weeks"]
    return [
        {"date": week["date"], "yields": week["yields"]}
        for week in weeks
        if week["date"] < before
    ]


def save(name, content):
    DATA.mkdir(exist_ok=True)
    (DATA / name).write_text(json.dumps(content, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
