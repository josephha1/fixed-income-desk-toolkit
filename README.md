# Fixed Income Desk Toolkit

[![Tests](https://github.com/josephha1/fixed-income-desk-toolkit/actions/workflows/tests.yml/badge.svg)](https://github.com/josephha1/fixed-income-desk-toolkit/actions/workflows/tests.yml) [![Update market data](https://github.com/josephha1/fixed-income-desk-toolkit/actions/workflows/update-data.yml/badge.svg)](https://github.com/josephha1/fixed-income-desk-toolkit/actions/workflows/update-data.yml)

**Putting the site online or changing it? Start with the [PROCESS GUIDE](PROCESS%20GUIDE.md).** Everyday changes, such as the name or the headline, are in [EDIT-THE-SITE.json](EDIT-THE-SITE.json).

An educational website about rates, bonds and leveraged finance. You can read the Treasury curve, chart 20 years of yields as candles, follow official news, price a bond, compare bonds with their peers, and build a buyout and stress it. Market yields come from official sources. The companies and corporate bonds are made up.

Python does the finance, and Next.js draws the pages.

![Home page](docs/home.jpg)

| | |
| --- | --- |
| ![Chart desk: candles of the 10-year Treasury yield](docs/charts.jpg) | ![Time machine: seven turning points, told one at a time](docs/time-machine.jpg) |
| **Chart desk.** 21 years of yields as candles | **Time machine.** Turning points since 2006 |
| ![Deal lab: a buyout, its debt and its returns](docs/deal-lab.jpg) | ![News: official headlines with a link to each source](docs/news.jpg) |
| **Deal lab.** Build a buyout and see what breaks first | **News.** Headlines from eight official offices |

## Pages

| Page | What it does |
| --- | --- |
| Rates | Compares the latest Treasury curve with a day, week, month or year ago, before and after inflation |
| Chart desk | Candle charts of 13 lines, such as the 10-year yield, with zoom, measuring, replay and event flags |
| Time machine | Tells seven turning points as a story, then replays any week since 2006 |
| Lessons | Teaches the subject in 14 short days and two extras, each with something to try and three interview questions. Your browser remembers what you finished |
| Trainer | Three short games (name the curve move, read the candle, desk math) and a practice interview against a clock |
| Curve lab | Turns par yields into zero rates and forward rates, and checks what past curves said |
| Credit | Shows SOFR inside the Fed's range, corporate spreads and a market stress index, and builds a borrowing cost |
| Bond lab | Prices a bond, measures its risk and sizes a Treasury hedge |
| Relative value | Finds cheap and rich bonds in a made-up sample, and builds a pair trade |
| Deal lab | Runs a leveraged buyout, its returns, its debt and its breaking points |
| Paper desk | Puts on a Treasury curve trade with play money, splits its profit into causes, and follows your own trades with every close |
| News | A feed of headlines from official sources, each with a link, and a calendar of what comes next |
| Projections | Shows what prices imply, what Fed officials expect, and how wrong a range has been |
| Morning brief | Summarizes the day's market data in one short read |
| Your money | Shows what a Treasury would pay you, and what happens if you sell early |
| Glossary | 54 desk words in plain English, with today's numbers and flash cards |
| Credit memo | Writes up a deal from the Deal lab as a lender's note |
| How it works | Lists every formula, assumption and data source |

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
python -m scripts.build_paper
python -m scripts.update_projections
python -m scripts.update_calendar
python -m scripts.build_defaults
python -m scripts.build_live
npm run snapshot-news
```

Then check it, which takes a few seconds. The first script downloads the official files again and rebuilds every candle with separate code. The second does the same for every paper trade:

```bash
python -m scripts.check_candles
python -m scripts.check_paper
```

On a Mac, type `python3` if `python` is not found.

## How Python runs in the browser

1. `npm run dev` and `npm run build` first run `scripts/prepare-engine.mjs`. It copies Pyodide, which is Python compiled for browsers, and the files in `analytics/` into `public/engine/`.
2. A page opens with numbers already worked out by `scripts/build_defaults.py`, so there is no wait for Python.
3. `lib/engine.ts` starts Pyodide in a background worker, so the page stays smooth while it loads. The sliders switch on once it is ready.
4. Each change calls one function through `analytics/engine.py`. Inputs and results travel as JSON text.

The sliders need Chrome 119, Firefox 124, Safari 17.4 or anything newer, because [Pyodide does](https://github.com/pyodide/pyodide/blob/main/docs/usage/index.md#supported-browsers). An older browser still shows the opening numbers.

The website and the tests run the same Python files. The calculations use only Python's standard library, so there are no packages to download in the browser.

## Where things are

| Path | What is there |
| --- | --- |
| `analytics/zero_curve.py`, `forward_history.py` | Zero rates and forwards, and how close past forwards came |
| `analytics/bonds.py` | Price, yield, duration, convexity, DV01 and spreads |
| `analytics/relative_value.py` | Fitted spread curves and the pair trade |
| `analytics/paper.py` | What a curve trade earned each week, and why |
| `analytics/lbo.py` | The buyout model, stress tests and recovery |
| `analytics/savings.py` | What a Treasury pays, and its price if you sell early |
| `analytics/curve_moves.py` | Names curve moves |
| `analytics/candles.py`, `line_facts.py` | Turn daily numbers into weekly to yearly candles, and describe a line |
| `analytics/events.py` | Reads the calendars of the Fed, Treasury and the New York Fed |
| `analytics/treasury.py`, `money_and_credit.py` | Download and read official data |
| `analytics/engine.py` | The list of functions the browser may call |
| `scripts/` | Data refresh, opening numbers, the second checks on the candles and the paper trades, and the made-up bonds |
| `data/` | The files the pages read |
| `app/`, `components/` | Pages, charts and controls |
| `app/api/news`, `app/api/market` | Ask the official sources for new headlines and new closes while someone reads |
| `lib/owner.ts` | The name and link at the bottom of every page |
| `app/opengraph-image.jpg` | The picture that LinkedIn and other sites show beside a shared link |
| `tests/` | Checks on the Python and on the parts of the site that read data |
| `docs/lessons/` | The text of the Lessons page. Day 13 explains the tests, Day 14 the candles |
| `lib/lessonList.ts` | The order of the lessons, and the pages each one leads to |
| `docs/interview-prep.md` | Practice questions and answers |

## Tests

```bash
pip install -r requirements-dev.txt
python -m pytest
npm run test:site
```

They compare formulas with sums done by hand, reprice bonds after a small move in yield, and check that the buyout balance sheet balances every year. GitHub runs them on every push, and builds the whole site.

`scripts/check_candles.py` and `scripts/check_paper.py` are checks of another kind. They share no code with the site, so a mistake in `analytics/` would have to be made twice to stay hidden. Both run after each data update.

## Data

| Data | Source | Timing |
| --- | --- | --- |
| Treasury par yields | [US Treasury](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics) | Each trading day |
| SOFR and the Fed target range | [New York Fed](https://www.newyorkfed.org/markets/reference-rates/sofr) | Each business day, for the day before |
| Corporate spread and excess bond premium | [Federal Reserve Board staff](https://www.federalreserve.gov/econres/notes/feds-notes/updating-the-recession-risk-and-the-excess-bond-premium-20161006.html) | Monthly |
| Corporate Bond Market Distress Index | [New York Fed](https://www.newyorkfed.org/research/policy/cmdi) | Weekly readings, released with a delay |
| Coming events | [Federal Reserve](https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm), [US Treasury auctions](https://home.treasury.gov/policy-issues/financing-the-government/quarterly-refunding), [New York Fed](https://www.newyorkfed.org/research/calendars/nationalecon_cal.html) | Checked with each data update |
| News headlines | [Federal Reserve](https://www.federalreserve.gov/feeds/feeds.htm), [New York Fed](https://www.newyorkfed.org/press), [US Treasury](https://home.treasury.gov/news/press-releases), [Bureau of Labor Statistics](https://www.bls.gov/feed/), [Bureau of Economic Analysis](https://www.bea.gov/news), [SEC](https://www.sec.gov/about/secrss.shtml), [European Central Bank](https://www.ecb.europa.eu/rss), [Bank of England](https://www.bankofengland.co.uk/news) | Every five minutes while someone reads |
| Recession dates | [NBER](https://www.nber.org/research/data/us-business-cycle-expansions-and-contractions) | Typed in by hand |

The numbers on the site refresh in two ways. While someone reads, the site asks Treasury and the New York Fed for a newer close every 15 minutes, and the news feeds every five. A GitHub Action also looks every hour on weekdays, from 8:37 AM to 10:37 PM New York time. If something is new, it downloads everything and commits it. GitHub can start a scheduled run hours late or skip one, which is why it looks so often. A run fills in every day that is missing. Treasury publishes one yield per maturity per day, so a candle covers a week or longer and no intraday price is ever shown. New York Fed data is subject to the Terms of Use at newyorkfed.org. The notice on the Credit page must stay.

## Limits

- Treasury yields are an end-of-day estimate built from indicative prices. You cannot trade at them.
- Forward rates are breakevens and often turn out wrong as forecasts.
- Bond prices ignore calendars, day counts and call options.
- The buyout model takes yearly steps and uses Treasury forwards in place of a SOFR curve.
- The page called How it works has the full list. This is an educational project and not investment advice.

## Deploy on Vercel

1. Push the repo to GitHub.
2. In Vercel, choose New Project and import the repo. Keep the Next.js preset and the default build command.
3. Choose Deploy. No page needs a key. `.env.example` lists the one optional key, for a morning brief written by Claude.
4. In GitHub, open Actions and check that "Update market data" is enabled. Vercel builds the site again after each push, so new data appears without extra work.

Vercel tells the build its own address, so shared links, the site map and search engines get the right one. If you add your own domain, put it in `EDIT-THE-SITE.json`. The [PROCESS GUIDE](PROCESS%20GUIDE.md) has every step, with prices.

**The daily email** goes out on days the New York stock market opens. `vercel.json` starts `app/api/letter/send` at about 7:15 AM New York time, with three more tries in case one fails. `lib/letter/write.ts` turns the numbers into sentences by fixed rules, and Resend keeps the list and sends it. Nobody is added before they press the button behind the link in a confirmation email. It stays off until its five settings are filled in.

If the repo is private and the Vercel project is on the free Hobby plan, [Vercel only deploys commits written by the project owner](https://vercel.com/docs/git#deploying-private-git-repositories). The data job commits as a bot, so its updates would not go live. Make the repo public, or use a paid plan and check that bot commits deploy.
