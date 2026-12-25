"""The numbers below are made up. They test the code, not the market."""

import pytest

from analytics.forward_history import curve_years_before, forwards_view, said_and_came, summary
from analytics.zero_curve import build_zero_curve, forward_rate

LABELS = ("6M", "1Y", "2Y", "5Y", "10Y", "30Y")


def flat(day, level):
    """A curve with the same yield at every maturity. Its forward rates all equal that yield."""
    return {"date": day, "yields": {label: level for label in LABELS}}


# Five years apart: the curve implied 4%, then 1% came. Later it implied 1%, and 1.2% came.
DAILY = [flat("2010-01-28", 3.0), flat("2010-01-29", 4.0), flat("2010-02-26", 1.0),
         flat("2015-01-29", 2.0), flat("2015-01-30", 1.0), flat("2015-02-27", 1.2)]


def test_only_the_last_curve_of_a_month_counts():
    rows = said_and_came(DAILY, 5, 5)
    assert [row["date"] for row in rows] == ["2015-01-30", "2015-02-27"]


def test_the_rate_that_was_implied_and_the_rate_that_came():
    first, second = said_and_came(DAILY, 5, 5)
    assert (first["asked"], first["said"], first["came"]) == ("2010-01-29", 4.0, 1.0)
    assert (second["asked"], second["said"], second["came"]) == ("2010-02-26", 1.0, 1.2)


def test_a_day_without_a_curve_uses_the_one_before_it():
    assert curve_years_before(DAILY, "2015-02-01", 5)["date"] == "2010-01-29"
    assert curve_years_before(DAILY, "2015-01-01", 5) is None  # our data starts later than that


def test_a_leap_day_has_a_curve_five_years_before():
    assert curve_years_before([flat("2019-02-28", 2.0), flat("2019-03-01", 3.0)], "2024-02-29", 5)["date"] == "2019-02-28"


def test_summary_by_hand():
    # Misses of -3.0 and +0.2: 1.6 on average, one of them too high, one of them close
    assert summary(said_and_came(DAILY, 5, 5)) == {
        "months": 2, "from": "2015-01-30", "average_miss": 1.6, "too_high": 1, "close": 1,
    }


def test_candles_follow_the_forward_rate():
    view = forwards_view(DAILY)
    assert view["periods"]["year"] == [
        ["2010-01-28", "2010-02-26", 3.0, 4.0, 1.0, 1.0],
        ["2015-01-29", "2015-02-27", 1.0, 2.0, 1.0, 1.2],
    ]
    assert [row["date"] for row in view["record"]["years"]] == ["2015-02-27"]


def test_an_upward_curve_implies_more_than_it_pays_today():
    sloped = {"6M": 3.0, "1Y": 3.2, "2Y": 3.5, "5Y": 4.0, "10Y": 4.5, "30Y": 5.0}
    view = forwards_view([{"date": "2010-01-29", "yields": sloped}, flat("2015-01-30", 4.0)])
    said = view["record"]["years"][0]["said"]
    assert said == pytest.approx(forward_rate(build_zero_curve(sloped), 5, 5), abs=0.005)
    assert said > sloped["10Y"]
