import copy
import json
import re
from pathlib import Path
from types import SimpleNamespace

import pytest

from analytics.brief import build_facts, check_brief, write_by_rules
from analytics.number_check import check, find_numbers, matches
from scripts import write_brief
from scripts.build_defaults import read_bonds

DATA = Path(__file__).parent.parent / "data"
read = lambda name: json.loads((DATA / name).read_text())


def fact(value, unit, **extra):
    return {"value": value, "unit": unit, **extra}


@pytest.mark.parametrize("shown, exact", [
    ("5.04%", fact(5.04, "%")), ("5.0%", fact(5.04, "%")), ("5.04 percent", fact(5.04, "%")),
    ("108.5 bp", fact(108.5, "bp")), ("22 basis points", fact(21.9, "bp")), ("−7.2 bp", fact(-7.2, "bp")),
    ("2.4 times", fact(2.375, "x")), ("2.38x", fact(2.3751, "x")),
    ("$1,012 million", fact(1011.5, "$m")), ("$1.01 billion", fact(1011.5, "$m")), ("−$71m", fact(-71.4, "$m")),
    ("19th percentile", fact(19, "percentile")), ("0.21", fact(0.21, "number")), ("5.75 years", fact(5.75, "years")),
    ("December 24, 2026", fact("2026-12-24", "date")), ("Dec 24, 2026", fact("2026-12-24", "date")),
    ("November 2026", fact("2026-11-01", "date")),
])
def test_correct_rounding_is_accepted(shown, exact):
    assert matches(shown, exact) is None


@pytest.mark.parametrize("shown, exact", [
    ("5.05%", fact(5.04, "%")), ("5.1%", fact(5.04, "%")), ("5.04 bp", fact(5.04, "%")), ("5.04", fact(5.04, "%")),
    ("7.2 bp", fact(-7.2, "bp")), ("2.5 times", fact(2.375, "x")), ("$1,013 million", fact(1011.5, "$m")),
    ("$1.01 million", fact(1011.5, "$m")), ("20th percentile", fact(19, "percentile")),
    ("December 23, 2026", fact("2026-12-24", "date")), ("October 2026", fact("2026-11-01", "date")),
    ("about 5.04%", fact(5.04, "%")),
])
def test_altered_numbers_are_rejected(shown, exact):
    assert matches(shown, exact)


def test_every_number_needs_a_marker():
    facts = {"y10": fact(5.04, "%")}
    assert check("The 10-year yields [5.04%|y10].", facts, ["10-year"]) == []
    assert check("The 10-year yields 5.04%.", facts, ["10-year"])
    assert check("The 10-year yields [5.04%|y99].", facts, ["10-year"])
    assert check("Yields rose twenty basis points.", facts)
    assert check("The spread doubled.", facts)


def test_direction_of_a_change_is_checked():
    facts = {"up": fact(22.0, "bp", change=True), "down": fact(-9.0, "bp", change=True)}
    assert check("Yields rose [22 bp|up] and the slope fell [9 bp|down].", facts) == []
    assert check("Yields are [22 bp|up] higher.", facts) == []
    assert check("Yields fell [22 bp|up].", facts)
    assert check("The slope is [+9 bp|down].", facts)


@pytest.fixture(scope="module")
def facts():
    return build_facts(read("treasury.json"), read("history.json"), read("markets.json"), read_bonds())


def test_rule_based_brief_passes_its_own_checker(facts):
    assert check_brief(write_by_rules(facts), facts) == []


@pytest.mark.parametrize("changes", [
    {"slope": 150.0, "month_slope": 12.0, "month_move": "Bear steepener", "spread_rank": 90},
    {"slope": -20.0, "slope_low": -20.0, "month_2y": -5.0, "month_10y": -30.0, "month_slope": -25.0, "month_move": "Bull flattener"},
    {"ebp": 40.0, "ebp_change": 50.0, "spread_change": -3.0, "sofr": 4.31, "sofr_gap": -8.0, "spread_rank": 50},
    {"sofr_gap": 0.0, "sofr_to_top": 0.0, "day_2y": 0.0, "month_move": "Little changed", "month_slope": 0.0, "ebp": 0.0},
])
def test_rules_still_work_in_other_markets(facts, changes):
    other = copy.deepcopy(facts)
    for key, value in changes.items():
        other[key]["value"] = value
    assert check_brief(write_by_rules(other), other) == []


def test_changing_any_number_fails_the_brief(facts):
    brief = write_by_rules(facts)
    for marker in re.findall(r"\[[^|\]]*\d[^|\]]*\|\w+\]", brief["rates"] + brief["credit"]):
        bad = re.sub(r"\d(?=\D*\|)", lambda d: str((int(d[0]) + 1) % 10), marker, count=1)
        assert check(bad, facts), bad


def test_sample_bonds_must_be_called_made_up(facts):
    brief = write_by_rules(facts)
    brief["credit"] = brief["credit"].replace("made-up ", "")
    assert any("made-up" in problem for problem in check_brief(brief, facts))


# ---------- Asking Claude, with a fake client ----------

class FakeStatusError(Exception):
    status_code = 529


def fake_sdk(answer="", stop="end_turn", error=None):
    """Stands in for the anthropic package. Nothing is sent anywhere."""
    names = ["AuthenticationError", "PermissionDeniedError", "NotFoundError", "BadRequestError", "RateLimitError"]
    errors = {name: type(name, (FakeStatusError,), {}) for name in names}
    errors |= {"APIStatusError": FakeStatusError, "APIConnectionError": type("APIConnectionError", (Exception,), {})}
    sent = []

    def create(**request):
        sent.append(request)
        if error:
            raise errors[error]()
        blocks = [SimpleNamespace(type="thinking"), SimpleNamespace(type="text", text=answer)]
        return SimpleNamespace(stop_reason=stop, content=[] if stop == "refusal" else blocks, model="claude-opus-5-6")

    client = SimpleNamespace(beta=SimpleNamespace(messages=SimpleNamespace(create=create)))
    return SimpleNamespace(Anthropic=lambda: client, sent=sent, **errors)


def test_a_good_answer_is_published(facts):
    better = {**write_by_rules(facts), "headline": "The 2-year led yields higher, up [22 bp|month_2y] in a month"}
    facts = {**facts, "month_2y": {**facts["month_2y"], "value": 22.0}}
    better["rates"] = "The 10-year yielded [" + f"{facts['y10']['value']:.2f}%|y10]."
    better["watch"] = ["The Fed.", "Credit spreads."]
    sdk = fake_sdk(json.dumps(better))
    result = write_brief.write(facts, sdk)
    assert (result["written_by"], result["note"], result["brief"]) == ("claude-opus-5-6", None, better)
    assert sdk.sent[0]["fallbacks"] == "default" and sdk.sent[0]["output_config"]["effort"] == "medium"


def test_one_wrong_number_falls_back_to_rules(facts):
    bad = {**write_by_rules(facts), "headline": "10-year at [9.99%|y10]"}
    result = write_brief.write(facts, fake_sdk(json.dumps(bad)))
    assert result["written_by"] == "rules" and "9.99%" in result["note"]
    assert result["brief"] == write_by_rules(facts)


@pytest.mark.parametrize("sdk, reason", [
    (fake_sdk(stop="refusal"), "declined"), (fake_sdk(stop="schema_enforcement_failed"), "layout"),
    (fake_sdk("{", stop="max_tokens"), "cut off"), (fake_sdk("not json"), "JSON"),
    (fake_sdk(error="AuthenticationError"), "key"), (fake_sdk(error="RateLimitError"), "busy"),
    (fake_sdk(error="APIStatusError"), "529"), (fake_sdk(error="APIConnectionError"), "reached"),
])
def test_every_failure_falls_back_and_says_why(facts, sdk, reason):
    result = write_brief.write(facts, sdk)
    assert result["written_by"] == "rules" and reason in result["note"]


def test_saved_brief_passes():
    saved = read("brief.json")
    assert check_brief(saved["brief"], saved["facts"]) == []


def test_dates_are_not_read_as_plain_numbers():
    assert [n["unit"] for n in find_numbers("On May 3, 2026 it was 4%, not 5x.")] == ["date", "%", "x"]
