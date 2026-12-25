# Fixed Income Desk Toolkit

Interactive US Treasury curve analytics, updated from official data each weekday. Python does the finance; Next.js draws it.

- **Rates:** compare the latest curve with a day, week, month or year ago, and open the math behind each number.
- **Time machine:** replay the curve since 2006 against recessions, and rotate two decades of yields in 3D.
- **Trainer:** name real curve moves, such as a bear flattener, and see why.

![Treasury curve dashboard](docs/treasury-curve.png)

![3D surface of Treasury yields since 2006](docs/yield-surface.png)

## Run it

You need Node.js 20.9 or newer and Python 3.10 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Refresh the data, then run the tests:

```bash
python -m scripts.update_data
pip install -r requirements-dev.txt
python -m pytest
```

On a Mac, type `python3` if `python` is not found.

## Where things are

| Path | What it does |
| --- | --- |
| `analytics/treasury.py` | Downloads the curve, reads it, measures slopes |
| `analytics/curve_moves.py` | Names curve moves and picks comparison dates |
| `scripts/update_data.py` | Writes the JSON files in `data/`, which the website reads |
| `tests/` | Checks on the Python math |
| `components/` | The dashboard and chart |
| `docs/lessons/` | Finance notes for each stage |
| `.github/workflows/` | Weekday data refresh, and tests on every push |

## Data and limits

Yields are [US Treasury daily par yields](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics). They come from a fitted end-of-day curve, so they are not live tradable prices. The time machine uses one curve a week, so it can miss extremes in between. This is an educational project, not investment advice.
