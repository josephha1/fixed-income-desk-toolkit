import random
from itertools import product
from pathlib import Path

import pytest

from analytics.projections import (
    BLOCK, backtest, edge, every_future, fan_chart, future_curve, market_policy_path, read_digits,
    scenario_returns, total_return,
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

def fan(months, center="today"):
    return fan_chart("10Y", months, center, SLOPED, HISTORY)["rows"]


def rebuilt(history, weeks, starts):
    """One future by hand: walk along the pieces that begin at `starts`, then take out the past trend."""
    change = 0
    for start in starts:
        steps = min(BLOCK, weeks)
        change += history[start + steps] - history[start]
        weeks -= steps
    return change


def test_multiplying_counts_two_dice():
    die = sum(1 << 16 * side for side in range(1, 7))       # a 1 in places one to six, with 2 bytes for each digit
    ways = read_digits(die * die, 2)
    assert ways[2:13] == [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]  # totals of 2 to 12, as in any book of games


@pytest.mark.parametrize("weeks", [4, 13, 22, 39])
def test_every_future_is_counted_once(weeks):
    history = [round(value, 2) for value in HISTORY[:22]]   # short enough to list all nine pieces in every order
    starts = range(len(history) - BLOCK)
    by_hand = [rebuilt(history, weeks, order) for order in product(starts, repeat=-(-weeks // BLOCK))]
    trend = (history[-1] - history[0]) / (len(history) - 1) * weeks
    [(lowest, at_or_below)] = every_future(history, [weeks])
    assert at_or_below[-1] == len(by_hand) == len(starts) ** -(-weeks // BLOCK)
    for place, ways in enumerate(at_or_below):
        assert ways == sum(change - trend <= lowest + place / 100 + 1e-6 for change in by_hand)


def test_counting_agrees_with_drawing_at_random():
    draw, history = random.Random(3), [round(value, 2) for value in HISTORY]
    trend = (history[-1] - history[0]) / (len(history) - 1) * 52
    drawn = [rebuilt(history, 52, [draw.randrange(len(history) - BLOCK) for _ in range(4)]) - trend for _ in range(20_000)]
    [future] = every_future(history, [52])
    for share in (0.1, 0.25, 0.5, 0.75, 0.9):
        assert sum(change <= edge(future, share) + 1e-6 for change in drawn) / 20_000 == pytest.approx(share, abs=0.012)


def test_range_holds_the_share_it_claims():
    [(lowest, at_or_below)] = every_future(HISTORY, [52])
    place = {share: round((edge((lowest, at_or_below), share) - lowest) * 100) for share in (0.1, 0.25, 0.75, 0.9)}
    held = {(a, b): (at_or_below[place[b]] - at_or_below[place[a] - 1]) / at_or_below[-1] for a, b in ((0.1, 0.9), (0.25, 0.75))}
    assert 0.80 <= held[0.1, 0.9] < 0.82 and 0.50 <= held[0.25, 0.75] < 0.52


def test_fan_widens_with_time_and_the_wick_holds_the_body():
    rows = fan(24)
    assert [row["months"] for row in rows] == list(range(1, 25)) and rows[-1]["weeks"] == 104
    widths = [row["p90"] - row["p10"] for row in rows]
    assert widths[0] < widths[2] < widths[11] < widths[23]
    assert all(row["p10"] < row["p25"] < row["p50"] < row["p75"] < row["p90"] for row in rows)


def test_asking_for_fewer_months_changes_nothing_else():
    assert fan(24)[:6] == fan(6)


def test_fan_can_be_centered_on_the_forward():
    today, forward = fan(12)[-1], fan(12, "forward")[-1]
    assert today["center"] == SLOPED["10Y"]
    assert forward["center"] > today["center"]  # an upward curve implies higher yields
    assert forward["center"] == forward["implied"] == today["implied"]
    assert forward["p90"] - forward["p10"] == pytest.approx(today["p90"] - today["p10"])


def test_steady_trend_is_not_carried_forward():
    [future] = every_future([4 + week / 100 for week in range(100)], [26])
    assert [edge(future, share) for share in (0.1, 0.5, 0.9)] == pytest.approx([0, 0, 0])


def test_fan_matches_known_width_for_random_changes():
    # Independent weekly moves of 0.10 spread out with the square root of time
    numbers, history = random.Random(5), [50.0]
    for _ in range(5000):
        history.append(history[-1] + numbers.gauss(0, 0.1))
    [future] = every_future(history, [52])
    assert edge(future, 0.9) == pytest.approx(1.28 * 0.1 * 52**0.5, rel=0.05)


def test_too_little_history_is_refused():
    with pytest.raises(ValueError):
        every_future(HISTORY[:BLOCK], [4])


def weekly(history):
    return [{"date": str(i), "yields": {**SLOPED, "10Y": y}} for i, y in enumerate(history)]


def test_backtest_counts_every_try():
    result = backtest(weekly(HISTORY), "10Y")
    assert result["starts"][:2] == ["156", "160"]
    for row in result["rows"]:
        assert len(row["record"]) == row["tests"]
        assert row["inside"] == pytest.approx(100 * (1 - (row["above"] + row["below"]) / row["tests"]))
    first = result["rows"][0]
    assert first["months"] == 3 and first["tests"] == len(result["starts"]) == 58  # weeks 156, 160 ... 384, of 401


def test_backtest_only_uses_the_past():
    # Rewriting everything after week 200 must not change a test that ended by week 169
    changed = HISTORY[:200] + [9.0] * 201
    assert backtest(weekly(HISTORY)[:170], "10Y") == backtest(weekly(changed)[:170], "10Y")


def test_backtest_sees_a_jump_it_could_not_expect():
    # Calm for 170 weeks, then a jump of three points: everyone who started just before it is caught out
    calm = [4 + (week % 2) / 100 for week in range(170)]
    first = backtest(weekly(calm + [7.0] * 20), "10Y")["rows"][0]
    assert first["record"][:5] == "iaaaa"   # from week 156, three months ends at week 169, a week too early to see it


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
