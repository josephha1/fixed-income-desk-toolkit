"""Paper trades in the Treasury market: what a view would have earned, day by day, and where the money came from.

The rules used here:
  - A trade buys new notes at the close of its first day, or sells them short. A new note costs 100, and its
    coupon is that day's yield.
  - On every later day, each note is valued at the yield for the time it has left. That yield is read from a smooth
    curve through the day's published yields, the same one the bond lab uses.
  - All the money is borrowed, and the loan is renewed every business day. It costs SOFR, which began in April
    2018. Before that it costs the yield of a one-month Treasury bill, as a stand-in. Someone who sells short
    earns the same rate on the cash from the sale.
  - Size is what a move of one basis point is worth (DV01). A trade on a gap has the same size on both sides,
    so at first it does not matter to it where the whole curve goes.
  - No fees, no difference between buying and selling prices, no tax. A trade lasts a year at most.
"""

from datetime import date

from analytics.bonds import price_from_yield, risk_measures, treasury_yield
from analytics.candles import candles
from analytics.savings import add_months
from analytics.treasury import slope_bp
from analytics.zero_curve import YEARS

# The maturities that shape the curve where these notes are in their first year
TENORS = ("6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y")

# What to own (+) or sell short (-) if you think a line will rise, as shares of the size. If you think it will
# fall, do the opposite. A rising yield hurts whoever owns the note, so you sell it. A gap widens when the
# longer yield rises more than the shorter one, so you own the short note and sell the long one.
RISES = {
    "2y": {"2Y": -1}, "5y": {"5Y": -1}, "10y": {"10Y": -1}, "30y": {"30Y": -1},
    "2s10s": {"2Y": 1, "10Y": -1}, "5s30s": {"5Y": 1, "30Y": -1},
    "2s5s10s": {"2Y": 0.5, "5Y": -1, "10Y": 0.5},
}
MONTHS = (1, 3, 6, 12)  # how long a trade can be held

# A day is [date, yields in the order of TENORS, cost of the loan], as in data/paper.json


def curve_of(day):
    return {tenor: value for tenor, value in zip(TENORS, day[1]) if value is not None}


def loan_cost(sofr, bill):
    """Percent a year for an overnight loan. SOFR counts 360 days in a year, so 365 days cost a little more."""
    return bill if sofr is None else sofr * 365 / 360


def level(line, curve):
    """Where a line stands: a yield in percent, or a gap in basis points."""
    if line == "2s5s10s":
        return 100 * (curve["5Y"] - (curve["2Y"] + curve["10Y"]) / 2)
    ends = [tenor for tenor in RISES[line]]
    return slope_bp(curve, *ends) if len(ends) == 2 else curve[ends[0]]


def cents(dollars):
    return round(dollars, 2) + 0.0  # adding zero turns -0.0 into 0.0


def days_between(start, end):
    return (date.fromisoformat(end) - date.fromisoformat(start)).days


# ---------- One note that you own, for each 100 of face value ----------

def loan_interest(coupon, days):
    """What the loan has cost by each day. You borrow 100, and every coupon pays some of it back."""
    owed, coupons, cost = 100.0, 0, []
    for i, (day, _, _) in enumerate(days):
        if i:
            before, _, rate = days[i - 1]
            owed += owed * rate / 100 * days_between(before, day) / 365
        due = int(2 * days_between(days[0][0], day) / 365.25)  # one coupon every half-year
        owed -= (due - coupons) * coupon / 2
        coupons = due
        cost.append(owed + coupons * coupon / 2 - 100)
    return cost


def profit(coupon, years, held, curve, interest):
    """The change in price, plus the coupon earned so far, less the interest on the loan."""
    left = years - held
    return price_from_yield(coupon, left, treasury_yield(curve, left)) - 100 + coupon * held - interest


def sources(coupon, years, held, first, curve, interest):
    """The same profit in four parts: carry, roll-down, the move in yields, and the bend in the price."""
    left = years - held
    same, now = treasury_yield(first, left), treasury_yield(curve, left)
    still = price_from_yield(coupon, left, same)  # what it would cost if no yield had moved
    moved = price_from_yield(coupon, left, now) - still
    straight = -risk_measures(coupon, left, same)["dv01"] * (now - same) * 100
    return coupon * held - interest, still - 100, straight, moved - straight


# ---------- A trade ----------

def notes_for(line, view, size, curve):
    """The notes behind a view. Face value is in dollars, and below zero for a note sold short."""
    notes = []
    for tenor, share in RISES[line].items():
        if tenor not in curve:
            raise ValueError(f"Treasury published no {YEARS[tenor]:.0f}-year yield that day. Choose a later start.")
        coupon = curve[tenor]
        dv01 = risk_measures(coupon, YEARS[tenor], coupon)["dv01"]
        face = (share if view == "up" else -share) * size / dv01 * 100
        notes.append({"tenor": tenor, "coupon": coupon, "face": face})
    return notes


def add_up(notes, parts):
    """Turns results for each 100 of face value into dollars for the whole trade."""
    dollars = [[value * note["face"] / 100 for value in values] for note, values in zip(notes, parts)]
    return [sum(column) for column in zip(*dollars)]


def standing_still(notes, curve, cost, months=3):
    """What the trade earns if no yield moves for a while: carry and roll-down, in dollars."""
    held = months / 12
    interest = 100 * ((1 + cost / 36_500) ** (365 * held) - 1)
    return add_up(notes, [sources(n["coupon"], YEARS[n["tenor"]], held, curve, curve, interest)[:2] for n in notes])


def paper_trade(line, view, size, days):
    """Follows one trade from the first of `days` to the last. `view` is "up" or "down", `size` dollars per bp."""
    start, first = days[0][0], curve_of(days[0])
    notes = notes_for(line, view, size, first)
    loans = [loan_interest(note["coupon"], days) for note in notes]

    def each_note(i, function, *inputs):
        held = days_between(start, days[i][0]) / 365.25
        return [function(note["coupon"], YEARS[note["tenor"]], held, *inputs, curve_of(days[i]), loan[i])
                for note, loan in zip(notes, loans)]

    path = [(day[0], cents(add_up(notes, [[p] for p in each_note(i, profit)])[0])) for i, day in enumerate(days)]
    number = {day: i for i, (day, _) in enumerate(path)}
    parts = {}
    weeks = []
    for week in candles(path, "week"):
        if week["end"] == start:
            continue  # the trade was put on at the last close of that week, so nothing has happened yet
        parts = [cents(p) for p in add_up(notes, each_note(number[week["end"]], sources, first))]
        weeks.append([week[key] for key in ("start", "end", "open", "high", "low", "close")] + parts)

    peak = fall = 0.0
    for _, value in path:
        peak = max(peak, value)
        fall = max(fall, peak - value)
    last, held = curve_of(days[-1]), days_between(start, days[-1][0]) / 365.25
    carry, roll = standing_still(notes, first, days[0][2])
    return {
        "from": start, "to": days[-1][0], "total": path[-1][1],
        "change": cents(path[-1][1] - path[-2][1]) if len(path) > 1 else 0.0,  # since the close before
        "level": [level(line, first), level(line, last)],
        "notes": [{**note, "yield": treasury_yield(last, YEARS[note["tenor"]] - held),
                   "profit": cents(result * note["face"] / 100)} for note, result in zip(notes, each_note(-1, profit))],
        "parts": parts or [0.0] * 4,  # carry, roll-down, the move in yields, the bend in the price
        "weeks": weeks,  # first day, last day, open, high, low, close, and the four parts at the close
        "best": max(path, key=lambda point: point[1]), "worst": min(path, key=lambda point: point[1]),
        "fall": cents(fall),  # the largest drop from an earlier high
        "wait": {"carry": carry, "roll": roll, "room": (carry + roll) / size},  # three months with no change. room is in bp
    }


def while_open(days, start, end=None):
    """The days of a trade: from its start until it was closed, a year has passed, or there are no more."""
    end = min(end or "9999", add_months(start, MONTHS[-1]))
    return [day for day in days if start <= day[0] <= end]


def paper_book(trades, days):
    """Every trade in a book, at the newest close. Each answer carries the id of its trade."""
    return [{"id": t["id"], **paper_trade(t["line"], t["view"], t["size"], while_open(days, t["from"], t.get("to")))} for t in trades]


# ---------- The same trade at every start ----------

def every_start(days, starts):
    """What each line earned for someone who thought it would rise, in dollars for each $1 of size.

    One list for each holding time in MONTHS, with one number for each start. None means that time is not over yet.
    """
    earned = {line: [[] for _ in MONTHS] for line in RISES}
    for start in starts:
        held_days = while_open(days, start)
        first = curve_of(held_days[0])
        owned = {tenor: results_of(tenor, first, held_days, days[-1][0]) for line in RISES for tenor in RISES[line]}
        for line, shares in RISES.items():
            for n in range(len(MONTHS)):
                known = owned[next(iter(shares))][n] is not None
                earned[line][n].append(sum(share * owned[t][n] for t, share in shares.items()) if known else None)
    return earned


def results_of(tenor, first, days, newest):
    """What one owned note earned by the end of each holding time, for each $1 of size."""
    start, coupon, years = days[0][0], first[tenor], YEARS[tenor]
    loan = loan_interest(coupon, days)
    dv01 = risk_measures(coupon, years, coupon)["dv01"]
    results = []
    for months in MONTHS:
        end = add_months(start, months)
        if end > newest:
            results.append(None)
            continue
        at = max(i for i, day in enumerate(days) if day[0] <= end)
        held = days_between(start, days[at][0]) / 365.25
        results.append(profit(coupon, years, held, curve_of(days[at]), loan[at]) / dv01)
    return results
