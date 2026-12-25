"""Download and read the US Treasury's daily par yield curve.

Source: home.treasury.gov (official, free, no key needed).
Yields are in percent, so 4.25 means 4.25%.
"""

import urllib.request
import xml.etree.ElementTree as ET

FEED_URL = (
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/"
    "pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value={year}"
)

# Each maturity: (label we show, name in Treasury's feed, length in years)
TENORS = [
    ("1M", "BC_1MONTH", 1 / 12),
    ("2M", "BC_2MONTH", 2 / 12),
    ("3M", "BC_3MONTH", 3 / 12),
    ("4M", "BC_4MONTH", 4 / 12),
    ("6M", "BC_6MONTH", 6 / 12),
    ("1Y", "BC_1YEAR", 1),
    ("2Y", "BC_2YEAR", 2),
    ("3Y", "BC_3YEAR", 3),
    ("5Y", "BC_5YEAR", 5),
    ("7Y", "BC_7YEAR", 7),
    ("10Y", "BC_10YEAR", 10),
    ("20Y", "BC_20YEAR", 20),
    ("30Y", "BC_30YEAR", 30),
]


def download_year(year):
    """Return the raw XML for one calendar year of daily curves."""
    request = urllib.request.Request(
        FEED_URL.format(year=year), headers={"User-Agent": "desk-toolkit/1.0"}
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def parse_curves(xml_bytes):
    """Turn Treasury XML into a list of {"date": ..., "yields": {...}}, oldest first.

    A maturity Treasury did not publish that day is left out, never guessed.
    """
    curves = []
    for element in ET.fromstring(xml_bytes).iter():
        if _plain_name(element.tag) != "properties":
            continue
        fields = {_plain_name(child.tag): (child.text or "").strip() for child in element}
        if not fields.get("NEW_DATE"):
            continue
        yields = {
            label: float(fields[feed_name])
            for label, feed_name, _ in TENORS
            if fields.get(feed_name)
        }
        if yields:
            curves.append({"date": fields["NEW_DATE"][:10], "yields": yields})
    return sorted(curves, key=lambda curve: curve["date"])


def slope_bp(yields, short, long):
    """Long yield minus short yield, in basis points (1 bp = 0.01%).

    slope_bp(yields, "2Y", "10Y") is the famous "2s10s".
    """
    if short not in yields or long not in yields:
        return None
    return round((yields[long] - yields[short]) * 100, 1)


def _plain_name(tag):
    """'{http://long-namespace}NEW_DATE' -> 'NEW_DATE'"""
    return tag.rsplit("}", 1)[-1]
