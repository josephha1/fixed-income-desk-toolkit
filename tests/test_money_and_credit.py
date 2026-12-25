"""The numbers below are made up. They test the code, not the market."""

import json

from analytics.money_and_credit import parse_bond_premium, parse_funding, percentile


def test_sofr_is_matched_to_the_target_range_by_date():
    sofr = json.dumps({"refRates": [
        {"effectiveDate": "2020-01-03", "percentRate": 1.6, "volumeInBillions": 10},
        {"effectiveDate": "2020-01-02", "percentRate": 1.5, "volumeInBillions": 9},
    ]})
    effr = json.dumps({"refRates": [
        {"effectiveDate": "2020-01-02", "targetRateFrom": 1.25, "targetRateTo": 1.5},
    ]})
    days = parse_funding(sofr, effr)
    assert [(d["date"], d["sofr"], d["high"]) for d in days] == [("2020-01-02", 1.5, 1.5)]


def test_bond_premium_becomes_basis_points():
    rows = parse_bond_premium(b"date,gz_spread,ebp,est_prob\n2020-01-01,1.25,-0.5,0.1\n")
    assert rows == [{"date": "2020-01-01", "spread": 125.0, "premium": -50.0}]


def test_percentile():
    assert percentile([1, 2, 3, 4], 3) == 75
