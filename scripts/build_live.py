"""Pick the few numbers that float around every page, and save them in one small file.

Run with: python -m scripts.build_live   (after the other data scripts, because it reads their files)

The big files in data/ would make every page slow to load. This one is about 3 KB. The first part has
the same shape as the answer of /api/market, so the site can swap in newer numbers when they come out.
"""

import json
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
# The lines whose newest weekly candle is shown. The names are the files in data/candles.
WEEKS = ["3m", "2y", "5y", "10y", "30y", "2s10s", "5s30s", "real10y", "breakeven10y", "sofr"]


def main():
    text = json.dumps(build(), separators=(",", ":"))
    (DATA / "live.json").write_text(text + "\n")


def build():
    treasury, markets = read("treasury"), read("markets")
    funding, credit = markets["funding"][-1], markets["premium"][-1]
    projections = read("projections")["recession"]
    day = funding["date"]
    *_, sofr_opened, _, _, _, sofr_days = read("candles/sofr")["periods"]["week"][-1]
    return {
        "market": {
            "latest": curve(treasury["latest"]),
            "before": curve(treasury["comparisons"][0]["curve"]),  # the business day before
            "sofr": {"date": day, "value": funding["sofr"], "before": [sofr_opened, *sofr_days][-2]},
            "target": {"date": day, "low": funding["low"], "high": funding["high"]},
            "weeks": {name: week(name) for name in WEEKS},
            "sources": [{"id": name, "ok": False, "checked": None} for name in ("treasury", "nyfed")],
        },
        # These three are not asked for again while someone reads. They change with the next update of the site.
        "credit": {"date": credit["date"], "spread": credit["spread"]},
        "recession": {"date": projections["through"], "odds": projections["series"][-1][1]},
        "forward": {"date": treasury["latest"]["date"], "rate": read("defaults")["curve_lab"]["result"]["forward_rate"]},
    }


def curve(day):
    return {"date": day["date"], "yields": day["yields"], "real": day["real"]}


def week(name):
    start, end, opened, high, low, close, *_ = read(f"candles/{name}")["periods"]["week"][-1]
    return {"start": start, "end": end, "open": opened, "high": high, "low": low, "close": close}


def read(name):
    return json.loads((DATA / f"{name}.json").read_text())


if __name__ == "__main__":
    main()
