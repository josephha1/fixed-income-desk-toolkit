import json
from pathlib import Path

import pytest

from scripts.figures import figures

DATA = Path(__file__).resolve().parent.parent / "data"


@pytest.fixture(scope="module")
def inputs():
    read = lambda name: json.loads((DATA / name).read_text())
    return read("treasury.json"), read("history.json")["weeks"], read("markets.json"), read("defaults.json"), read("candles/10y.json")


def test_numbers_match_the_curve_by_hand(inputs):
    treasury, weeks, markets, defaults, candles = inputs
    made_up = {**treasury, "latest": {**treasury["latest"], "yields": treasury["latest"]["yields"] | {"1M": 4.0, "9Y": 0, "10Y": 5.0, "30Y": 5.5}}}
    del made_up["latest"]["yields"]["9Y"]
    out = figures(made_up, weeks, markets, defaults, candles)
    assert out["half_year_payment"] == pytest.approx(25)       # half of 5% on $1,000
    assert out["long_minus_short"] == pytest.approx(150)       # 5.50 less 4.00 is 150 basis points
    assert out["duration"] == pytest.approx(7.7946, abs=1e-4)  # a 10-year 5% bond at par, from any bond textbook
    assert out["dv01_per_million"] == pytest.approx(779.46, abs=0.01)
    assert out["carry"] == pytest.approx(5.0 - markets["funding"][-1]["sofr"])


def test_inverted_weeks_are_counted(inputs):
    treasury, _, markets, defaults, candles = inputs
    weeks = [{"date": "2026-01-02", "slopes": {"2s10s": bp}} for bp in (-5, 0, 12, None, -1)]
    out = figures(treasury, weeks, markets, defaults, candles)
    assert (out["inverted"], out["weeks"]) == (2, 4)  # zero is not inverted, and a missing day is not counted


def test_an_older_note_is_worth_less_after_yields_rise(inputs):
    out = figures(*inputs)
    assert (out["old_price"] < 100) == (inputs[0]["latest"]["yields"]["10Y"] > out["old_coupon"])
    assert out["leverage"] == pytest.approx(5.5)  # 3.5 + 0.75 + 1.25 turns of debt in the sample deal
