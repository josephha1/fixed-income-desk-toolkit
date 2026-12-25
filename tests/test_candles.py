"""The numbers below are made up. They test the code, not the market."""

import pytest

from analytics.candles import candles, period_of, range_since

# Thursday and Friday, then a full week, then the Monday after it
DAYS = [
    ("2026-01-01", 4.00), ("2026-01-02", 4.10),
    ("2026-01-05", 4.30), ("2026-01-06", 4.05), ("2026-01-07", 4.02), ("2026-01-08", 4.20), ("2026-01-09", 4.15),
    ("2026-01-12", 4.12),
]


def test_a_week_opens_where_the_last_week_closed():
    week = candles(DAYS, "week")[1]
    assert (week["start"], week["end"]) == ("2026-01-05", "2026-01-09")
    assert (week["open"], week["high"], week["low"], week["close"]) == (4.10, 4.30, 4.02, 4.15)


def test_the_first_candle_opens_at_its_own_first_number():
    first = candles(DAYS, "week")[0]
    assert (first["open"], first["close"]) == (4.00, 4.10)


def test_the_wick_reaches_back_to_the_open():
    # The market opened above everything it did later in the week, so the open is the high.
    week = candles([("2026-01-02", 5.00), ("2026-01-05", 4.80), ("2026-01-06", 4.70)], "week")[1]
    assert (week["open"], week["high"], week["low"], week["close"]) == (5.00, 5.00, 4.70, 4.70)


def test_every_number_is_used_once():
    for period in ("week", "month", "quarter", "year"):
        assert [n for c in candles(DAYS, period) for n in c["numbers"]] == [n for _, n in DAYS]


def test_bodies_add_up_to_the_whole_move():
    for period in ("week", "month"):
        moves = sum(c["close"] - c["open"] for c in candles(DAYS, period))
        assert moves == pytest.approx(DAYS[-1][1] - DAYS[0][1])


@pytest.mark.parametrize("day, period, name", [
    ("2026-01-01", "week", "2026-W01"),
    ("2027-01-01", "week", "2026-W53"),  # a week belongs to the year that holds its Thursday
    ("2026-03-31", "quarter", "2026-Q1"),
    ("2026-04-01", "quarter", "2026-Q2"),
    ("2026-12-24", "month", "2026-12"),
    ("2026-12-24", "year", "2026"),
])
def test_periods(day, period, name):
    assert period_of(day, period) == name


def test_an_unknown_period_is_refused():
    with pytest.raises(ValueError):
        candles(DAYS, "hour")


def test_range_since_a_day():
    assert range_since(DAYS, "2026-01-06") == {"open": 4.05, "high": 4.20, "low": 4.02, "close": 4.12}
    assert range_since(DAYS, "2026-01-03") is None  # a Saturday
