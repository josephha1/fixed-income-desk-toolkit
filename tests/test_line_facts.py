"""The numbers below are made up. They test the code, not the market."""

from datetime import date, timedelta

import pytest

from analytics.line_facts import line_facts, move, standing

MONDAY = date(2025, 1, 6)


def weekly(numbers):
    """One number each Monday, so every weekly candle after the first is the change since the Monday before."""
    return [((MONDAY + timedelta(weeks=i)).isoformat(), number) for i, number in enumerate(numbers)]


def test_moves_are_in_basis_points_for_a_yield():
    assert move(4.98, 5.04, "percent") == 6.0
    assert move(19.0, 17.0, "bp") == -2.0
    assert move(0.21, 0.23, "index") == 0.02


def test_the_usual_move_is_the_middle_one():
    # Moves of 10, 2, 6, 1 and 30 bp. In order of size: 1, 2, 6, 10, 30, so the middle one is 6.
    facts = line_facts(weekly([4.00, 4.10, 4.08, 4.14, 4.13, 4.43]), "week", "percent")
    assert facts["usual_move"] == 6.0


def test_the_largest_moves_come_first_and_carry_their_dates():
    facts = line_facts(weekly([4.00, 4.10, 4.08, 4.14, 4.13, 4.43]), "week", "percent")
    assert facts["largest_up"][0] == ("2025-02-10", "2025-02-10", 30.0)
    assert [size for _, _, size in facts["largest_up"]] == [30.0, 10.0, 6.0, -1.0, -2.0]
    assert facts["largest_down"][0] == ("2025-01-20", "2025-01-20", -2.0)


def test_the_first_candle_is_not_a_move():
    # 40 bp inside the first week. Nothing was published before it, so it does not count.
    points = [("2025-01-06", 4.00), ("2025-01-07", 4.40), *weekly([0, 4.45, 4.40])[1:]]
    facts = line_facts(points, "week", "percent")
    assert [size for _, _, size in facts["largest_up"]] == [5.0, -5.0]


def test_standing_between_the_low_and_the_high():
    place = standing(weekly([4.0, 5.0, 3.0, 3.0, 4.5]))
    assert place["low"] == ["2025-01-27", 3.0]  # the newer of the two days at 3.0
    assert place["high"] == ["2025-01-13", 5.0]
    assert place["share"] == 75  # three quarters of the way from 3.0 to 5.0
    assert place["rank"] == 80  # four of the five numbers were at or below 4.5


def test_the_past_year_only_looks_back_52_weeks():
    # 60 weeks. The spike in week 5 is in the full history but not in the past year.
    numbers = [4.0] * 60
    numbers[5], numbers[30], numbers[59] = 9.0, 6.0, 5.0
    facts = line_facts(weekly(numbers), "week", "percent")
    assert facts["all"]["high"][1] == 9.0
    assert facts["year"]["high"][1] == 6.0
    assert facts["year"]["since"] == weekly(numbers)[7][0]  # 52 weeks before the newest one
    assert facts["year"]["share"] == 50


def test_a_flat_line_has_no_place_between_low_and_high():
    assert standing(weekly([4.0, 4.0]))["share"] is None


@pytest.mark.parametrize("unit, size", [("percent", 25.0), ("bp", 0.2), ("index", 0.25)])
def test_each_unit_keeps_its_own_decimals(unit, size):
    assert line_facts(weekly([1.0, 1.25]), "week", unit)["usual_move"] == size
