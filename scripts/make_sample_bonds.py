"""Create data/bonds.csv: made-up bonds from made-up companies.

Real bond prices need a paid data license, so the screener uses this sample.
Spread levels are set by hand to look sensible for each rating. They are not market data.
The random seed is fixed, so the file always comes out the same.
"""

import csv
import math
import random
from pathlib import Path

OUTPUT = Path(__file__).resolve().parent.parent / "data" / "bonds.csv"

# rating: (level, steepness, noise in bp, shortest and longest maturity)
RATINGS = {
    "AA": (28, 14, 5, 2, 30), "A": (42, 20, 7, 2, 30), "BBB": (70, 32, 11, 2, 30),
    "BB": (165, 35, 20, 3, 10), "B": (310, 40, 36, 3, 9),
}
SECTORS = {"Energy": 1.07, "Consumer": 1.05, "Healthcare": 1.0, "Industrials": 0.99,
           "Technology": 0.96, "Telecom": 1.08, "Utilities": 0.92}
FIRST = ("Alderwick Brantmoor Calderon Dunmere Eastvale Fenlock Garrowby Halvorn Inverlea Jorvane "
         "Kestrane Larkholm Merrowby Northgale Oakhurn Penvarrow Quillmark Ravensea Selbourne Thornwick "
         "Ulverton Vantry Westerby Yarrowfield Zellmark").split()
LAST = {"Energy": "Pipelines", "Consumer": "Brands", "Healthcare": "Health", "Industrials": "Industries",
        "Technology": "Systems", "Telecom": "Networks", "Utilities": "Power"}

# (rating, position in that rating): (extra spread as a share of normal, what the desk would know)
STORIES = {
    ("AA", 4): (-0.22, "Small issue held by insurers. It rarely trades."),
    ("A", 3): (0.34, "Announced a large debt-funded acquisition last month."),
    ("A", 9): (-0.24, "Rating agency has it on positive outlook."),
    ("BBB", 2): (0.38, "On negative outlook. One notch lower is high yield."),
    ("BBB", 6): (0.27, "No news found. New supply last week may have pushed it wider."),
    ("BBB", 11): (-0.25, "Being acquired by a higher-rated company."),
    ("BB", 1): (-0.27, "Tender offer expected, so it trades like a shorter bond."),
    ("BB", 7): (0.30, "No news found. The company beat earnings and paid down its loan."),
    ("BB", 10): (0.26, "Earnings miss, and covenants are getting tight."),
    ("B", 4): (0.36, "Loan matures in 14 months and has not been refinanced."),
    ("B", 8): (-0.24, "Upgraded by one agency. The other is expected to follow."),
}


def main():
    random.seed(7)
    names = [(first, sector) for sector in SECTORS for first in FIRST]
    random.shuffle(names)
    rows = []
    for rating, (level, slope, noise, shortest, longest) in RATINGS.items():
        for n in range(14):
            first, sector = names.pop()
            share = (n + random.random()) / 14
            years = round((shortest + (longest - shortest) * share ** 1.4) * 4) / 4
            normal = (level + slope * math.log(1 + years)) * SECTORS[sector]
            extra, story = STORIES.get((rating, n), (0, ""))
            spread = normal * (1 + extra) + random.gauss(0, noise)
            coupon = round((4.6 + normal / 100 + random.uniform(-1.6, 0.6)) * 8) / 8
            size = random.choice([300, 400, 500, 750, 1000, 1500])
            if "Small issue" in story:
                size = 150
            rows.append({"id": f"{rating}{n + 1}", "issuer": f"{first} {LAST[sector]}", "sector": sector,
                         "rating": rating, "coupon": coupon, "years": years,
                         "spread": round(spread), "size_millions": size, "story": story})
    with OUTPUT.open("w", newline="") as file:
        writer = csv.DictWriter(file, rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    print(f"Saved {len(rows)} made-up bonds")


if __name__ == "__main__":
    main()
