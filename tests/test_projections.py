import random
from pathlib import Path

import pytest

from analytics.projections import (
    backtest, fan_chart, future_curve, market_policy_path, scenario_returns, simulate, total_return,
)
from scripts.update_projections import low_high, newest_sep_page, parse_sep, summarize_recession

TENORS = ("3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y")
FLAT = {label: 4.0 for label in TENORS if label != "3M"}
SLOPED = dict(zip(TENORS, (3.0, 3.1, 3.3, 3.5, 3.7, 4.0, 4.2, 4.5, 4.9, 5.0)))
PAGE = (Path(__file__).parent / "fixtures" / "sep.html").read_text()

numbers = random.Random(1)
HISTORY = [4.0]
for _ in range(400):
    HISTORY.append(HISTORY[-1] + numbers.gauss(0, 0.1))


# What the market has built in

@pytest.mark.parametrize("months", [0, 3, 6, 12, 24, 36, 60])
def test_flat_curve_stays_flat(months):
    for point in future_curve(FLAT, months)["points"]:
        assert point["future"] == pytest.approx(4.0)


def test_future_curve_at_zero_is_today():
    points = future_curve(SLOPED, 0)["points"]
    assert len(points) == 9
    for point in points:
        assert point["future"] == pytest.approx(SLOPED[point["label"]])


def test_six_month_forward_by_hand():
    # 1.55 for the first six months. A one-year bond pays 1.65, then 101.65.
    first = 1 / 1.0155
    second = (1 - 0.0165 * first) / 1.0165
    points = {p["label"]: p["future"] for p in future_curve(SLOPED, 6)["points"]}
    assert points["6M"] == pytest.approx(200 * (first / second - 1))


def test_market_policy_path_skips_years_that_are_over():
    path = market_policy_path(SLOPED, "2027-01-04", ["2026", "2027", "2028"])
    assert path[0] is None
    assert 3 < path[1] < path[2]


# The statistical range

def fan(months, centre="today"):
    return fan_chart("10Y", months, centre, SLOPED, HISTORY)["rows"]


def test_fan_is_repeatable():
    assert fan(12) == fan(12)


def test_fan_widens_with_horizon_and_80_holds_50():
    rows = fan(24)
    widths = [high - low for _, _, low, _, _, high in rows]
    assert widths[0] == 0
    assert widths[0] < widths[3] < widths[13] < widths[-1]
    assert all(row[2] < row[3] < row[4] < row[5] for row in rows[1:])


def test_fan_can_be_centred_on_the_forward():
    today, forward = fan(12)[-1], fan(12, "forward")[-1]
    assert today[1] == SLOPED["10Y"]
    assert forward[1] > today[1]  # an upward curve implies higher yields
    assert forward[5] - forward[2] == pytest.approx(today[5] - today[2])


def test_steady_trend_is_not_carried_forward():
    assert simulate([0.01] * 100, [26], paths=50)[0] == pytest.approx([0.0] * 50)


def test_fan_matches_known_width_for_random_changes():
    # Independent weekly moves of 0.10 spread out with the square root of time
    numbers = random.Random(5)
    ordered = simulate([numbers.gauss(0, 0.1) for _ in range(5000)], [52], paths=4000)[0]
    assert ordered[3600] == pytest.approx(1.28 * 0.1 * 52**0.5, rel=0.1)


def test_backtest_counts_every_try():
    weeks = [{"date": str(i), "yields": {**SLOPED, "10Y": y}} for i, y in enumerate(HISTORY)]
    result = backtest(weeks, "10Y")
    assert result["from"] == "156"
    for row in result["rows"]:
        assert row["inside"] == pytest.approx(100 * (1 - (row["above"] + row["below"]) / row["tests"]))
    first = result["rows"][0]
    assert first["months"] == 3 and first["tests"] == 58  # weeks 156, 160 ... 384, of 401


def test_backtest_only_uses_the_past():
    # Rewriting everything after week 200 must not change a test that ended by week 169
    def run(history):
        weeks = [{"date": str(i), "yields": {**SLOPED, "10Y": y}} for i, y in enumerate(history)]
        return backtest(weeks[:170], "10Y"), weeks
    changed = HISTORY[:200] + [9.0] * 201
    assert run(HISTORY)[0] == run(changed)[0]


# Your view

def test_return_adds_up_from_its_parts():
    parts = total_return(6.0, 10, 150, SLOPED, 0.75, 60, 40)
    assert parts["total"] == pytest.approx(sum(parts[k] for k in ("carry", "roll_down", "yields", "spread")))


def test_one_year_return_by_hand():
    # Flat 4% curve, two-year bond, yields rise 1 point.
    # Coupons: 2 grows for six months to 2.04, plus 2. Price of a one-year 4% bond at 5%.
    parts = total_return(4.0, 2, 0, FLAT, 1, 100, 0)
    price = 2 / 1.025 + 102 / 1.025**2
    assert parts["carry"] == pytest.approx(4.04)
    assert parts["roll_down"] == pytest.approx(0)
    assert parts["yields"] == pytest.approx(price - 100)
    assert parts["total"] == pytest.approx(4.04 + price - 100)


def test_breakeven_really_gives_zero_and_cash():
    result = scenario_returns(SLOPED, 9, 0, 0)
    for bond, years in zip(result["bonds"][:4], (2, 5, 10, 30)):
        for name, target in (("breakeven", 0), ("breakeven_cash", result["cash"])):
            again = total_return(bond["yield"], years, 0, SLOPED, 0.75, bond[name], 0)
            assert again["total"] == pytest.approx(target, abs=1e-6)


def test_spread_change_only_moves_the_corporate():
    *treasuries, corporate = scenario_returns(SLOPED, 12, 0, 50)["bonds"]
    assert all(bond["spread"] == 0 for bond in treasuries)
    assert corporate["spread"] < 0


def test_a_treasury_held_to_maturity_earns_the_cash_return():
    result = scenario_returns(SLOPED, 24, 200, 0)
    two_year = result["bonds"][0]
    assert two_year["breakeven"] is None
    assert two_year["total"] == pytest.approx(result["cash"])


# The Fed's table

def test_sep_parser_reads_every_part():
    sep = parse_sep(PAGE, "fomcprojtabl20301211.htm")
    assert sep["date"] == "2030-12-11"
    assert sep["years"] == ["2030", "2031", "Longer run"]
    growth, *_, core, funds = sep["variables"]
    assert growth["median"] == [-0.2, 1.9, 2.0]
    assert growth["central"][0] == [-0.5, 0.1]
    assert growth["central"][2] == [2.0, 2.0]
    assert growth["before"] == [1.0, None, 2.0]
    assert core["median"][2] is None
    assert funds["range"][1] == [2.9, 3.9]
    assert sep["dots"] == [[3.875, [2, 0, 0]], [3.375, [1, 3, 0]], [3.0, [0, 0, 3]]]


@pytest.mark.parametrize("old, new", [
    ("Central Tendency", "Middle"), ("PCE inflation", "Prices"), ("<th>2031</th>", ""),
    ("<td>3.4</td>", "<td>8.4</td>"), ("<td>3.4</td>", "<td>n/a</td>"),
])
def test_sep_parser_fails_loudly_when_the_page_changes(old, new):
    with pytest.raises(ValueError):
        parse_sep(PAGE.replace(old, new), "fomcprojtabl20301211.htm")


def test_sep_without_a_dot_plot_still_works():
    assert parse_sep(PAGE.replace("Midpoint of target", "Other"), "fomcprojtabl20301211.htm")["dots"] is None


def test_newest_projections_and_ranges():
    assert newest_sep_page("fomcprojtabl20260916.htm fomcprojtabl20261209.htm fomcprojtabl20251210.htm") \
        == "fomcprojtabl20261209.htm"
    assert low_high("4.1") == [4.1, 4.1]
    with pytest.raises(ValueError):
        newest_sep_page("nothing here")


def test_recession_record():
    months = [f"{year}-{month:02d}-28" for year in range(1950, 2012) for month in range(1, 13)]
    rows = [{"Date": m, "Rec_prob": 0.25, "Spread": 1.0 if m < "2011" else "",
             "NBER_Rec": "" if m >= "2011" else float("2008-01" <= m < "2008-04")} for m in months]
    rows[months.index("2008-02-28")]["Rec_prob"] = 0.4
    result = summarize_recession(rows)
    assert result["through"] == "2010-12-28"
    assert result["series"][-1][0] == "2011-12-28"
    assert result["record"] == [{"start": "2008-01-28", "end": "2008-03-28", "first": 25.0, "highest": 40.0}]
