# Fixed Income Desk Toolkit

An interactive US Treasury curve, updated from official data each weekday. Python does the finance; Next.js draws it.

![Treasury curve dashboard](docs/treasury-curve.png)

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
| `analytics/treasury.py` | Downloads the curve, reads it, calculates 2s10s and 5s30s |
| `scripts/update_data.py` | Writes `data/treasury.json`, which the website reads |
| `tests/` | Checks on the Python math |
| `components/` | The dashboard and chart |
| `docs/lessons/` | Finance notes for each stage |
| `.github/workflows/` | Weekday data refresh, and tests on every push |

## Data and limits

Yields are [US Treasury daily par yields](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics). They come from a fitted end-of-day curve, so they are not live tradable prices. This is an educational project, not investment advice.
