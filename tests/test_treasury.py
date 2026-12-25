"""The numbers below are made up. They test the code, not the market."""

from analytics.treasury import parse_curves, slope_bp

SAMPLE = b"""<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:m="urn:m" xmlns:d="urn:d">
 <entry><content><m:properties>
  <d:NEW_DATE>2020-01-03T00:00:00</d:NEW_DATE>
  <d:BC_2YEAR>4.00</d:BC_2YEAR><d:BC_10YEAR>4.55</d:BC_10YEAR>
 </m:properties></content></entry>
 <entry><content><m:properties>
  <d:NEW_DATE>2020-01-02T00:00:00</d:NEW_DATE>
  <d:BC_2YEAR>4.10</d:BC_2YEAR><d:BC_10YEAR>3.90</d:BC_10YEAR><d:BC_4MONTH/>
 </m:properties></content></entry>
</feed>"""


def test_curves_are_sorted_oldest_first():
    assert [c["date"] for c in parse_curves(SAMPLE)] == ["2020-01-02", "2020-01-03"]


def test_missing_maturity_is_left_out():
    assert "4M" not in parse_curves(SAMPLE)[0]["yields"]


def test_upward_sloping_curve_is_positive():
    assert slope_bp({"2Y": 4.00, "10Y": 4.55}, "2Y", "10Y") == 55.0


def test_inverted_curve_is_negative():
    assert slope_bp({"2Y": 4.10, "10Y": 3.90}, "2Y", "10Y") == -20.0


def test_slope_needs_both_maturities():
    assert slope_bp({"2Y": 4.10}, "2Y", "10Y") is None
