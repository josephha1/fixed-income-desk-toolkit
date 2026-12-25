"""SOFR, the Fed's target range, and official measures of corporate credit stress."""

import csv
import io
import json
import urllib.request
from datetime import date

NY_FED = "https://markets.newyorkfed.org/api/rates"
SOFR_URL = NY_FED + "/secured/sofr/search.json?startDate=2018-04-01&endDate={today}"
EFFR_URL = NY_FED + "/unsecured/effr/search.json?startDate=2018-04-01&endDate={today}"
AVERAGES_URL = NY_FED + "/secured/sofrai/last/1.json"
EBP_URL = "https://www.federalreserve.gov/econres/notes/feds-notes/ebp_csv.csv"
CMDI_URL = (
    "https://www.newyorkfed.org/medialibrary/research/interactives/data/cmdi/"
    "cmdi_interactive_data.xlsx"
)


def download(url):
    url = url.format(today=date.today().isoformat())
    request = urllib.request.Request(url, headers={"User-Agent": "data-reader/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def parse_funding(sofr_bytes, effr_bytes):
    """Match SOFR with the Fed's target range, day by day, oldest first."""
    targets = {
        row["effectiveDate"]: (row["targetRateFrom"], row["targetRateTo"])
        for row in json.loads(effr_bytes)["refRates"]
        if "targetRateFrom" in row and "targetRateTo" in row
    }
    days = []
    for row in json.loads(sofr_bytes)["refRates"]:
        if row["effectiveDate"] in targets and "percentRate" in row:
            low, high = targets[row["effectiveDate"]]
            days.append({
                "date": row["effectiveDate"], "sofr": row["percentRate"],
                "low": low, "high": high, "volume": row.get("volumeInBillions"),
            })
    return sorted(days, key=lambda day: day["date"])


def parse_averages(averages_bytes):
    row = json.loads(averages_bytes)["refRates"][0]
    return {"date": row["effectiveDate"], "30": row["average30day"],
            "90": row["average90day"], "180": row["average180day"]}


def parse_bond_premium(csv_bytes):
    """Monthly average corporate spread and excess bond premium, both in bp.

    Two decimals, so that a page can round once: 108.47 is 108, but 108.5 would become 109.
    """
    rows = csv.DictReader(io.StringIO(csv_bytes.decode("utf-8-sig")))
    return [
        {"date": row["date"], "spread": round(float(row["gz_spread"]) * 100, 2),
         "premium": round(float(row["ebp"]) * 100, 2)}
        for row in rows if row["gz_spread"] and row["ebp"]
    ]


def parse_distress(xlsx_bytes):
    """Weekly corporate bond market distress index, from 0 (calm) to 1 (distress)."""
    import openpyxl  # only needed when refreshing data

    sheet = openpyxl.load_workbook(io.BytesIO(xlsx_bytes), data_only=True).worksheets[0]
    rows = sheet.iter_rows(values_only=True)
    column = {name: i for i, name in enumerate(next(rows))}
    # Two decimals, as the New York Fed publishes it. Some weeks of 2023 come with a dozen.
    return [
        {"date": row[column["eow_friday"]].date().isoformat(),
         "market": round(row[column["Market CMDI"]], 2),
         "ig": round(row[column["IG CMDI"]], 2), "hy": round(row[column["HY CMDI"]], 2)}
        for row in rows if row[column["eow_friday"]]
    ]


def percentile(values, value):
    """The share of past readings at or below this one, from 0 to 100."""
    return round(100 * sum(v <= value for v in values) / len(values))
