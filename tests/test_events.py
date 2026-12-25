from datetime import date
from pathlib import Path

import pytest

from analytics.events import (
    KINDS, REPORTS, next_month_link, parse_auctions, parse_holidays, parse_meetings, parse_minutes, parse_reports,
)
from scripts import update_calendar

# Small pieces of the real pages, saved on December 25, 2026
FIXTURES = Path(__file__).parent / "fixtures"
FOMC = (FIXTURES / "fomc.html").read_text()
FED_MONTH = (FIXTURES / "fed-month.html").read_text()
AUCTIONS = (FIXTURES / "auctions.xml").read_bytes()
REPORT_PAGE = (FIXTURES / "nyfed-calendar.html").read_text()


def test_meetings_use_the_day_of_the_decision():
    meetings = parse_meetings(FOMC)
    assert [(m["starts"], m["date"]) for m in meetings] == [
        ("2026-01-27", "2026-01-28"), ("2026-03-17", "2026-03-18"),
        ("2027-01-26", "2027-01-27"), ("2027-03-16", "2027-03-17"), ("2027-04-27", "2027-04-28"),
    ]
    assert [m["title"] for m in meetings[2:4]] == ["Fed decision", "Fed decision and forecasts"]  # a star on the page
    assert all(m["time"] is None for m in meetings)  # the page gives no time, so we do not add one


def test_a_meeting_can_run_into_the_next_month():
    before, _, after = FOMC.replace("<strong>April</strong>", "<strong>Apr/May</strong>").rpartition(">27-28<")
    assert parse_meetings(before + ">30-1<" + after)[-1]["date"] == "2027-05-01"


def test_unscheduled_meetings_are_skipped_and_odd_ones_stop_the_run():
    assert len(parse_meetings(FOMC.replace(">27-28<", ">22 (notation vote)<", 1))) == 4
    for wrong in (">27-29<", ">27<", ">late April<"):
        with pytest.raises(ValueError):
            parse_meetings(FOMC.replace(">27-28<", wrong, 1))
    with pytest.raises(ValueError):
        parse_meetings("<html>A new design</html>")


def test_minutes_come_from_the_right_row_and_month():
    assert [(m["date"], m["time"]) for m in parse_minutes(FED_MONTH, 2026, 12)] == [("2026-12-30", "14:00")]
    assert parse_minutes("<title>Calendar: January 2027</title>", 2027, 1) == []  # most months have none this early
    with pytest.raises(ValueError):
        parse_minutes(FED_MONTH, 2027, 1)


def test_auctions_leave_out_bills_and_floating_rate_notes():
    auctions = parse_auctions(AUCTIONS)
    assert [(a["date"], a["kind"], a["short"]) for a in auctions] == [
        ("2026-11-09", "auction", "3-year"), ("2026-11-12", "long-auction", "30-year"), ("2026-11-19", "tips", "TIPS"),
    ]
    assert auctions[1]["title"] == "Auction of 30-year bonds"
    assert auctions[2]["title"] == "Auction of 10-year inflation-protected notes (TIPS)"
    assert parse_holidays(AUCTIONS) == [{"date": "2026-11-11", "name": "Veterans Day"}]


def test_an_unknown_security_stops_the_run():
    with pytest.raises(ValueError):
        parse_auctions(AUCTIONS.replace(b"<SecurityType>BOND", b"<SecurityType>PERPETUAL"))


def test_reports_sit_on_their_day_with_their_time():
    month, reports = parse_reports(REPORT_PAGE)
    assert month == (2026, 12)
    found = {(r["date"], r["time"], r["kind"]) for r in reports}
    assert {("2026-12-04", "08:30", "jobs"), ("2026-12-10", "08:30", "cpi"), ("2026-12-23", "08:30", "pce")} <= found
    assert {kind for _, _, kind in found} == set(REPORTS.values())
    assert next_month_link(REPORT_PAGE) == "/research/calendars/i-jan27.html"


def test_a_shifted_calendar_stops_the_run():
    with pytest.raises(ValueError):  # the same table under another month puts days in the wrong columns
        parse_reports(REPORT_PAGE.replace("December 2026", "January 2027"))
    with pytest.raises(ValueError):
        parse_reports("<b>December 2026</b> under maintenance")


def test_every_kind_is_explained():
    for kind, text in KINDS.items():
        assert text["what"].endswith(".") and "yield" in text["surprise"], kind
        assert any(word in text["surprise"] for word in ("usually", "tend", "may", "can")), kind  # never a promise


def test_a_failing_source_keeps_its_old_dates(monkeypatch):
    def broken(today):
        raise ValueError("new layout")
    today = date(2026, 11, 5)
    monkeypatch.setattr(update_calendar, "SOURCES", [
        ("fed", "Federal Reserve", "https://a.gov", lambda _: parse_meetings(FOMC)),
        ("treasury", "US Treasury", "https://b.gov", broken),
    ])
    old = {"sources": [{"id": "treasury", "checked": "2026-11-04"}], "holidays": [],
           "events": [*parse_auctions(AUCTIONS), {"date": "2026-11-01", "source": "treasury"}]}
    calendar, problems = update_calendar.build(today, old)
    assert problems == ["US Treasury: new layout"]
    assert [(s["ok"], s["checked"]) for s in calendar["sources"]] == [(True, "2026-11-05"), (False, "2026-11-04")]
    assert [e["date"] for e in calendar["events"]][:4] == ["2026-11-09", "2026-11-12", "2026-11-19", "2027-01-27"]  # past ones are gone
    assert calendar["unlisted"] == ["Jobs report", "Consumer prices (CPI)"]
