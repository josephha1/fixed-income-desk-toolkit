"""The small file with the floating figures must agree with the big files it is made from."""

import json

from scripts.build_live import DATA, WEEKS, build, read


def test_the_saved_file_is_up_to_date():
    saved = json.loads((DATA / "live.json").read_text())
    assert saved == json.loads(json.dumps(build())), "Run python -m scripts.build_live"


def test_every_candle_ends_on_its_own_newest_number():
    market = build()["market"]
    assert set(market["weeks"]) == set(WEEKS)
    ten, treasury = market["weeks"]["10y"], read("treasury")
    assert ten["end"] == market["latest"]["date"] == treasury["latest"]["date"]
    assert ten["close"] == market["latest"]["yields"]["10Y"]
    assert market["weeks"]["sofr"]["end"] == market["sofr"]["date"]
    for week in market["weeks"].values():
        assert week["low"] <= min(week["open"], week["close"]) <= max(week["open"], week["close"]) <= week["high"]
