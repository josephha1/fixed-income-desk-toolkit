# Fixed Income Desk Toolkit

An educational website about rates, bonds and leveraged finance. You can read the Treasury curve, price a bond, compare bonds with their peers, and build a buyout and stress it. Market yields come from official sources. The companies and corporate bonds are made up.

Python does the finance, and Next.js draws the pages.

![Home page](docs/home.jpg)

![Deal lab: which limit breaks first when EBITDA misses the plan](docs/deal-lab.jpg)

![Bond lab: price, spread and DV01 for one bond](docs/bond-lab.jpg)

![Time machine: Treasury yields since 2006 as a 3D surface](docs/time-machine.jpg)

## Pages

| Page | What it does |
| --- | --- |
| Rates | Compares the latest Treasury curve with a day, week, month or year ago |
| Time machine | Replays weekly curves since 2006, with recessions marked |
| Trainer | A quiz on real curve moves, such as a bear flattener |
| Curve lab | Turns par yields into zero rates and forward rates |
| Credit | Shows SOFR, the Fed target range, corporate spreads and a market stress index |
| Bond lab | Prices a bond, measures its risk and sizes a Treasury hedge |
| Relative value | Finds cheap and rich bonds in a made-up sample, and builds a pair trade |
| Deal lab | Runs a leveraged buyout, its returns, its debt and its breaking points |
| News | Lists headlines from official feeds, fetched by the site through `app/api/news` |
| Projections | Shows forward curves, the Fed's own projections and statistical ranges |
| Morning brief | Summarises the day's market data in one short read |
| Credit memo | Writes up a deal from the Deal lab as a lender's note |
| Methodology | Lists every formula, assumption and data source. The link is in the footer |

## Run it

You need Node.js 20.9 or newer, and Python 3.10 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The pages work with the data already in the repo.

To download new data and rebuild the opening numbers:

```bash
pip install -r requirements.txt
python -m scripts.update_data
python -m scripts.build_defaults
```

On a Mac, type `python3` if `python` is not found.

## How Python runs in the browser

1. `npm run dev` and `npm run build` first run `scripts/prepare-engine.mjs`. It copies Pyodide, which is Python compiled for browsers, and the files in `analytics/` into `public/engine/`.
2. A page opens with numbers already worked out by `scripts/build_defaults.py`, so there is no wait for Python.
3. `lib/engine.ts` loads Pyodide. The sliders switch on once it is ready.
4. Each change calls one function through `analytics/engine.py`. Inputs and results travel as JSON text.

The website and the tests run the same Python files. The calculations use only Python's standard library, so there are no packages to download in the browser.

## Where things are

| Path | What is there |
| --- | --- |
| `analytics/zero_curve.py` | Zero rates and forwards |
| `analytics/bonds.py` | Price, yield, duration, convexity, DV01 and spreads |
| `analytics/relative_value.py` | Fitted spread curves and the pair trade |
| `analytics/lbo.py` | The buyout model, stress tests and recovery |
| `analytics/curve_moves.py` | Names curve moves |
| `analytics/treasury.py`, `money_and_credit.py` | Download and read official data |
| `analytics/engine.py` | The list of functions the browser may call |
| `scripts/` | Data refresh, opening numbers and the made-up bonds |
| `data/` | The files the pages read |
| `app/`, `components/` | Pages, charts and controls |
| `tests/` | Checks on the Python |
| `docs/lessons/` | A finance lesson for each stage. Day 13 explains the tests |
| `docs/interview-prep.md` | Practice questions and answers |

## Tests

```bash
pip install -r requirements-dev.txt
python -m pytest
```

They compare formulas with sums done by hand, reprice bonds after a small move in yield, and check that the buyout balance sheet balances every year. GitHub runs them on every push.

## Data

| Data | Source | Timing |
| --- | --- | --- |
| Treasury par yields | [US Treasury](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics) | Each trading day |
| SOFR and the Fed target range | [New York Fed](https://www.newyorkfed.org/markets/reference-rates/sofr) | Each business day, for the day before |
| Corporate spread and excess bond premium | [Federal Reserve Board staff](https://www.federalreserve.gov/econres/notes/feds-notes/updating-the-recession-risk-and-the-excess-bond-premium-20161006.html) | Monthly |
| Corporate Bond Market Distress Index | [New York Fed](https://www.newyorkfed.org/research/policy/cmdi) | Weekly readings, released with a delay |
| Recession dates | [NBER](https://www.nber.org/research/data/us-business-cycle-expansions-and-contractions) | Typed in by hand |

A GitHub Action downloads new data on weekday evenings, US time, and commits it. New York Fed data is subject to the Terms of Use at newyorkfed.org. The notice on the Credit page must stay.

## Limits

- Treasury yields are an end-of-day estimate built from indicative prices. You cannot trade at them.
- Forward rates are breakevens and often turn out wrong as forecasts.
- Bond prices ignore calendars, day counts and call options.
- The buyout model takes yearly steps and uses Treasury forwards in place of a SOFR curve.
- The Methodology page has the full list. This is an educational project and not investment advice.

## Deploy on Vercel

1. Push the repo to GitHub.
2. In Vercel, choose New Project and import the repo. Keep the Next.js preset and the default build command.
3. Choose Deploy. Rates, Credit, the labs and Methodology need no keys. `.env.example` lists the optional ones.
4. In GitHub, open Actions and check that "Update market data" is enabled. Vercel builds the site again after each push, so new data appears without extra work.

If the repo is private and the Vercel project is on the free Hobby plan, [Vercel only deploys commits written by the project owner](https://vercel.com/docs/git#deploying-private-git-repositories). The data job commits as a bot, so its updates would not go live. Make the repo public, or use a paid plan and check that bot commits deploy.
