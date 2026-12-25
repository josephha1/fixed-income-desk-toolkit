import csv
import json
from datetime import date, timedelta
from pathlib import Path

import pytest

from analytics.bonds import price_from_yield, treasury_yield
from analytics.paper import (
    MONTHS, RISES, TENORS, curve_of, every_start, level, loan_cost, loan_interest, paper_book, paper_trade, while_open,
)
from analytics.savings import add_months

FLAT = [4.0] * 9
STEEP = [1.9, 2.0, 2.2, 2.4, 2.8, 3.1, 3.5, 4.0, 4.2]  # in the order of TENORS
ROOT = Path(__file__).resolve().parent.parent
SAVED = json.loads((ROOT / "data" / "paper.json").read_text())


def every_day(curve, count, cost=4.0, start="2024-01-02", then=None):
    """`count` days in a row. The curve is `curve` on the first day, and `then` on the others if it is given."""
    first = date.fromisoformat(start)
    return [[(first + timedelta(days=n)).isoformat(), curve if n == 0 or then is None else then, cost] for n in range(count)]


def moved(curve, bp):
    return [value + bp / 100 for value in curve]


def test_owning_a_note_earns_its_coupon_less_the_loan():
    """On a flat curve that never moves, all that is left is carry. The coupon is 4% and the loan costs 3%, on 100.

    Between two coupons the clean price dips a little below 100, because interest is counted on a straight line."""
    result = paper_trade("10y", "down", 1000, every_day(FLAT, 101, cost=3.0))
    face = result["notes"][0]["face"]
    coupon = face * 0.04 * 100 / 365.25
    loan = face * ((1 + 0.03 / 365) ** 100 - 1)
    assert result["parts"][0] == pytest.approx(coupon - loan, abs=0.02)
    assert result["parts"][1] == pytest.approx(0, abs=face * 0.0001)
    assert result["parts"][2:] == [0, 0]


def test_size_is_the_loss_from_one_basis_point():
    today = every_day(FLAT, 2, then=moved(FLAT, 1))
    own = paper_trade("10y", "down", 1000, today)
    assert own["parts"][2] == pytest.approx(-1000, rel=0.001)
    assert paper_trade("10y", "up", 1000, today)["parts"][2] == pytest.approx(1000, rel=0.001)


def test_a_gap_trade_ignores_a_small_move_of_the_whole_curve():
    for line in ("2s10s", "5s30s", "2s5s10s"):
        assert paper_trade(line, "up", 1000, every_day(FLAT, 2, then=moved(FLAT, 5)))["parts"][2] == pytest.approx(0, abs=10)


def test_a_wider_gap_pays_the_size_for_each_basis_point():
    wider = STEEP[:6] + [3.6] + STEEP[7:]  # only the 10-year rises, by 10 bp
    result = paper_trade("2s10s", "up", 1000, every_day(STEEP, 2, then=wider))
    assert result["level"] == pytest.approx([130, 140])
    assert result["parts"][2] == pytest.approx(10_000, rel=0.002)  # the 10-year is a day shorter, so it moved a little less
    assert paper_trade("2s5s10s", "down", 1000, every_day(STEEP, 2, then=wider))["parts"][2] == pytest.approx(5000, rel=0.002)


def test_roll_down_pays_the_owner_when_the_curve_slopes_up():
    result = paper_trade("10y", "down", 1000, every_day(STEEP, 200, cost=3.5))
    carry, roll, moves, bend = result["parts"]
    assert roll > 0 and moves == 0 and bend == 0
    # After 199 days the note has about 9.5 years left. The same curve has a lower yield there than at 10 years
    left = 10 - 199 / 365.25
    now = treasury_yield(curve_of([None, STEEP, None]), left)
    assert 3.1 < now < 3.5
    price = price_from_yield(3.5, left, now)
    assert roll == pytest.approx((price - 100) * result["notes"][0]["face"] / 100, abs=0.02)


def test_the_bend_helps_the_owner_whichever_way_yields_go():
    for bp in (-150, 150):
        days = every_day(FLAT, 2, then=moved(FLAT, bp))
        assert paper_trade("30y", "down", 1000, days)["parts"][3] > 1000
        assert paper_trade("30y", "up", 1000, days)["parts"][3] < -1000


def test_a_coupon_does_not_change_the_profit():
    """On the day a coupon arrives the price drops by the same amount, so the profit grows as on any other day."""
    result = [paper_trade("5y", "down", 1000, every_day(FLAT, n, cost=3.0))["total"] for n in (182, 183, 184, 185)]
    steps = [b - a for a, b in zip(result, result[1:])]
    assert steps == pytest.approx([steps[0]] * 3, rel=0.03)


def test_the_loan_shrinks_when_a_coupon_arrives():
    interest = loan_interest(6.0, every_day(FLAT, 200, cost=5.0))
    before, after = interest[182] - interest[181], interest[185] - interest[184]
    assert before == pytest.approx(100 * 0.05 / 365, rel=0.03)
    assert after == pytest.approx(97 * 0.05 / 365, rel=0.03)


def test_sofr_counts_360_days():
    assert loan_cost(3.6, 1.0) == pytest.approx(3.65)
    assert loan_cost(None, 1.0) == 1.0


def test_a_trade_ends_after_a_year_or_when_it_is_closed():
    days = every_day(FLAT, 500)
    assert while_open(days, "2024-01-10")[0][0] == "2024-01-10"
    assert while_open(days, "2024-01-10")[-1][0] == "2025-01-10"
    assert while_open(days, "2024-01-10", "2024-03-01")[-1][0] == "2024-03-01"
    book = paper_book([{"id": 7, "line": "2y", "view": "up", "size": 500, "from": "2024-01-10", "to": "2024-03-01"},
                       {"id": 8, "line": "10y", "view": "down", "size": 100, "from": days[-1][0]}], days)
    assert [(t["id"], t["to"]) for t in book] == [(7, "2024-03-01"), (8, days[-1][0])]
    assert book[1]["total"] == 0 and book[1]["weeks"] == []


def test_a_missing_yield_is_named():
    with pytest.raises(ValueError, match="30-year"):
        paper_trade("30y", "up", 1000, every_day(FLAT[:8] + [None], 5))


# ---------- The real history in data/paper.json ----------

def saved_trade(line, view, start, months=12, size=1000):
    days = SAVED["days"]
    return paper_trade(line, view, size, [d for d in while_open(days, start) if d[0] <= add_months(start, months)])


@pytest.mark.parametrize("line", RISES)
def test_the_four_parts_and_the_notes_add_up_to_the_profit(line):
    for start in SAVED["starts"][20:-60:150]:
        result = saved_trade(line, "up", start)
        assert sum(result["parts"]) == pytest.approx(result["total"], abs=0.05)
        assert sum(note["profit"] for note in result["notes"]) == pytest.approx(result["total"], abs=0.05)
        for week in result["weeks"]:
            assert sum(week[6:]) == pytest.approx(week[5], abs=0.05)
            assert week[4] <= min(week[2], week[5]) and week[3] >= max(week[2], week[5])


@pytest.mark.parametrize("line", RISES)
def test_the_opposite_view_earns_the_opposite(line):
    up, down = saved_trade(line, "up", "2016-07-08"), saved_trade(line, "down", "2016-07-08")
    assert up["total"] == pytest.approx(-down["total"], abs=0.02)


def test_weeks_open_where_the_last_one_closed():
    weeks = saved_trade("2s10s", "up", "2019-08-23")["weeks"]
    assert weeks[0][2] == 0
    assert all(week[2] == before[5] for before, week in zip(weeks, weeks[1:]))


def test_every_start_agrees_with_the_full_trade():
    for line in RISES:
        for n, months in enumerate(MONTHS):
            for at in range(7, len(SAVED["starts"]) - 60, 211):
                full = saved_trade(line, "up", SAVED["starts"][at], months, size=1)["total"]
                assert SAVED["earned"][line][n][at] == pytest.approx(full, abs=0.06)


def test_a_start_is_empty_until_its_time_is_over():
    newest = SAVED["days"][-1][0]
    for n, months in enumerate(MONTHS):
        for start, number in zip(SAVED["starts"], SAVED["earned"]["10y"][n]):
            assert (number is None) == (add_months(start, months) > newest)


def test_saved_days_match_the_file_that_visitors_download():
    with (ROOT / "public" / "daily.csv").open(newline="") as file:
        rows = {row["date"]: row for row in csv.DictReader(file)}
    for day, curve, cost in SAVED["days"][::97] + [SAVED["days"][-1]]:
        assert curve == [float(rows[day][t]) if rows[day][t] else None for t in TENORS]
        if rows[day]["SOFR"]:
            assert cost == pytest.approx(float(rows[day]["SOFR"]) * 365 / 360, abs=1e-4)


def test_the_line_reads_the_same_as_the_curve():
    curve = curve_of(["2026-12-24", STEEP, 4.0])
    assert level("10y", curve) == 3.5
    assert level("5s30s", curve) == pytest.approx(140)
    assert level("2s5s10s", curve) == pytest.approx(-5)
    assert every_start(every_day(STEEP, 40), ["2024-01-02"])["10y"][0][0] is not None
