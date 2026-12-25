"""Your money in a US Treasury: what comes back, when it arrives, and what an early sale does to it.

The rules used here:
  - Yields are in percent and come from the latest close. Money is in dollars.
  - Two years or longer is a note or a bond, bought at face value. It pays half of its yearly rate every
    six months, and the face value at the end. The math is analytics/bonds.py with a price of 100.
  - One year or shorter is a bill. It makes a single payment, at the end. Interest is simple for the first
    half-year, and then earns interest too. Treasury defines the yield of a bill the same way:
    31 CFR part 356, appendix B, section VI.D.
  - When yields move, they move once, right after you buy, and stay there. A fall stops at zero.
  - No fees, taxes or default, and no rounding to the $100 pieces that Treasuries are sold in.
"""

import calendar
from datetime import date

from analytics.bonds import cash_flows, dirty_price, find_root, risk_measures, treasury_yield
from analytics.zero_curve import YEARS


# ---------- What you are paid ----------

def is_bill(years):
    return years <= 1


def bill_growth(yield_pct, years):
    """What $1 in a bill becomes after `years`."""
    rate = yield_pct / 100
    first = min(years, 0.5)
    return (1 + rate * first) * (1 + rate * (years - first))


def payments(amount, years, yield_pct):
    """Every payment as (years from now, dollars). The last one also returns the amount."""
    if is_bill(years):
        return [(years, amount * bill_growth(yield_pct, years))]
    return [(t, amount * cash / 100) for t, cash in cash_flows(yield_pct, years)]


def schedule(amount, years, yield_pct, start, reinvest=False):
    """One row per payment: years from now, date, the interest it brings, and all interest so far."""
    rows, so_far = [], 0.0
    for t, cash in payments(amount, years, yield_pct):
        interest = cash - (amount if t == years else 0)
        if reinvest:
            interest += so_far * yield_pct / 200  # half a year of interest on the interest kept so far
        so_far += interest
        rows.append([t, add_months(start, round(t * 12)), interest, so_far])
    return rows


def add_months(day, months):
    """The same day of a later month. A month that is too short uses its last day."""
    start = date.fromisoformat(day)
    count = start.year * 12 + start.month - 1 + months
    year, month = count // 12, count % 12 + 1
    return date(year, month, min(start.day, calendar.monthrange(year, month)[1])).isoformat()


# ---------- Today's money ----------

def in_todays_money(flows, inflation_pct):
    """What payments will buy, in today's prices, if prices rise by the same percentage every year."""
    return sum(cash / (1 + inflation_pct / 100) ** t for t, cash in flows)


def market_inflation(breakevens, years):
    """The maturity and rate of the breakeven nearest to `years`. None are published for under five years."""
    known = [(abs(YEARS[label] - years), label) for label, rate in breakevens.items() if rate is not None]
    if not known:
        raise ValueError("The market's inflation rate is missing today. Choose one yourself.")
    label = min(known)[1]
    return label, breakevens[label]


# ---------- Selling before the end ----------

def moved_yield(yield_pct, shift_bp):
    return max(0.0, yield_pct + shift_bp / 100)


def received(flows, after, reinvest_at=None):
    """The payments made so far. With `reinvest_at`, each has earned that yield since the day it arrived."""
    growth = 1 if reinvest_at is None else 1 + reinvest_at / 200
    return sum(cash * growth ** (2 * (after - t)) for t, cash in flows if t <= after + 1e-9)


def sale_price(amount, years, yield_pct, after, new_yield):
    """What a buyer pays for the payments that are left, `after` years in, at the yield of that day."""
    left = years - after
    if left < 1e-9:
        return 0.0  # nothing is left, because it has been paid back
    if is_bill(years):
        return amount * bill_growth(yield_pct, years) / bill_growth(new_yield, left)
    return amount * dirty_price(yield_pct, left, new_yield) / 100


def have(amount, years, yield_pct, after, shift_bp=0, reinvest=False):
    """(payments so far, sale price) for someone who sells `after` years in."""
    new_yield = moved_yield(yield_pct, shift_bp)
    flows = payments(amount, years, yield_pct)
    return (received(flows, after, new_yield if reinvest else None),
            sale_price(amount, years, yield_pct, after, new_yield))


def even_after(amount, years, yield_pct, shift_bp, reinvest=False):
    """Years until a sale returns at least what you put in. None if that never happens."""
    def gain(after):
        return sum(have(amount, years, yield_pct, after, shift_bp, reinvest)) - amount

    if gain(0) > -1e-6:
        return 0.0
    return find_root(gain, 0, years, "") if gain(years) > 0 else None


def duration(years, yield_pct):
    """The percentage a price falls when the yield rises by one point, for a small move."""
    if is_bill(years):
        rate, first = yield_pct / 100, min(years, 0.5)
        return first / (1 + rate * first) + (years - first) / (1 + rate * (years - first))
    return risk_measures(yield_pct, years, yield_pct)["modified"]


def moments(years):
    """The days to show on the way: every month for a short note, every half-year for a long bond."""
    step = years / 12 if is_bill(years) else 1 / 12 if years <= 3 else 0.25 if years <= 10 else 0.5
    return [n * step for n in range(round(years / step))] + [years]


def a_year_ago(amount, tenor, year_ago, market):
    """A real case: bought at the close one year ago, sold at the latest close."""
    years = YEARS[tenor]
    then = year_ago["yields"].get(tenor)
    if is_bill(years) or then is None:
        return None  # a bill bought then has already been paid back
    now = treasury_yield(market["yields"], years - 1)  # it has one year less to run by now
    collected = received(payments(amount, years, then), 1)
    price = sale_price(amount, years, then, 1, now)
    return {"from": year_ago["date"], "to": market["date"], "bought_at": then, "sold_at": now,
            "collected": collected, "price": price, "total": collected + price}


# ---------- The page ----------

def your_money(amount, tenor, shift_bp, inflation, reinvest, market, year_ago):
    """Everything the Your money page shows.

    `market` is "latest" in data/treasury.json, and `year_ago` is the curve of a year before it.
    `inflation` is a yearly percentage, or None for the one the market has built in.
    """
    def answer(label):
        """The result for one maturity, held to the end."""
        years, rate = YEARS[label], market["yields"][label]
        source, prices = (None, inflation) if inflation is not None else market_inflation(market["breakeven"], years)
        flows = payments(amount, years, rate)
        total = received(flows, years, rate if reinvest else None)
        return {"tenor": label, "years": years, "yield": rate, "bill": is_bill(years),
                "total": total, "interest": total - amount,
                "inflation": prices, "inflation_from": source,
                "real_total": in_todays_money([(years, total)] if reinvest else flows, prices),
                "duration": duration(years, rate), "one_year": amount * rate / 100,
                "sale_now": sale_price(amount, years, rate, 0, moved_yield(rate, shift_bp))}

    chosen = answer(tenor)
    years, rate = chosen["years"], chosen["yield"]
    path = []
    for after in moments(years):
        still = have(amount, years, rate, after, 0, reinvest)
        moved = have(amount, years, rate, after, shift_bp, reinvest)
        path.append([after, sum(still), still[0], sum(moved), moved[0]])
    return {
        **chosen, "amount": amount, "shift": shift_bp, "reinvest": reinvest, "date": market["date"],
        "schedule": schedule(amount, years, rate, market["date"], reinvest),
        "real_amount": in_todays_money([(years, amount)], chosen["inflation"]),
        "path": path,  # years, then what you have and how much of it is paid out: yields unmoved, then moved
        "even_after": even_after(amount, years, rate, shift_bp, reinvest),
        "last_year": a_year_ago(amount, tenor, year_ago, market),
        "compare": [answer(label) for label in YEARS if label in market["yields"]],
    }
