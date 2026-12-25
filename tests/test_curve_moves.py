"""The yields below are made up. They test the code, not the market."""

import pytest

from analytics.curve_moves import curve_days_ago, describe_move, last_curve_each_week

START = {"2Y": 4.00, "10Y": 4.50}


@pytest.mark.parametrize(
    "two, ten, name",
    [
        (4.30, 4.60, "Bear flattener"),
        (4.10, 4.80, "Bear steepener"),
        (3.70, 4.40, "Bull steepener"),
        (3.90, 4.20, "Bull flattener"),
        (4.20, 4.70, "Parallel shift up"),
        (3.80, 4.30, "Parallel shift down"),
        (4.01, 4.50, "Little changed"),
        (3.90, 4.60, "Steepener"),
    ],
)
def test_move_names(two, ten, name):
    assert describe_move(START, {"2Y": two, "10Y": ten})["name"] == name


def test_move_sizes_are_in_basis_points():
    move = describe_move(START, {"2Y": 4.30, "10Y": 4.60})
    assert (move["short_bp"], move["long_bp"], move["slope_bp"]) == (30.0, 10.0, -20.0)


def test_missing_yield_gives_no_name():
    assert describe_move({"2Y": 4.0}, START) is None


def test_days_ago_steps_back_over_a_weekend():
    curves = [{"date": d} for d in ("2024-03-08", "2024-03-11", "2024-03-18", "2024-03-19")]
    assert curve_days_ago(curves, 7)["date"] == "2024-03-11"
    assert curve_days_ago(curves, 9)["date"] == "2024-03-08"


def test_one_curve_per_week_even_across_new_year():
    curves = [{"date": d} for d in ("2024-12-30", "2024-12-31", "2025-01-03", "2025-01-06")]
    assert [c["date"] for c in last_curve_each_week(curves)] == ["2025-01-03", "2025-01-06"]
