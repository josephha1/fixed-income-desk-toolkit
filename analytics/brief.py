"""The morning brief: gather the facts, then write them up with simple rules.

build_facts    collects each number once, with its label, date and source
write_by_rules turns the facts into sentences. It needs no key and always works.
check_brief    makes sure every number in a finished brief matches a fact
"""

import re

from analytics.curve_moves import describe_move
from analytics.money_and_credit import percentile
from analytics.number_check import MARKER, MONTHS, check, long_date, plain
from analytics.relative_value import median, screen
from analytics.treasury import TENORS, slope_bp

TREASURY = "US Treasury, daily par yield curve"
NY_FED = "Federal Reserve Bank of New York"
FED_BOARD = "Federal Reserve Board, excess bond premium data"
DISTRESS = "Federal Reserve Bank of New York, Corporate Bond Market Distress Index"
SAMPLE = "Made-up sample bond in data/bonds.csv, scored by this site's screener"
WEEKS_IN_QUARTER, WEEKS_IN_YEAR = 13, 52
MAX_WORDS = 620                 # so the brief still prints on one page
PARAGRAPHS = ["rates", "money_markets", "credit"]
TRADE_PARTS = ["title", "idea", "reasoning", "risk", "wrong"]

# Labels with digits in them that do not measure anything
NAMES = ["DV01", "2s10s", "5s30s", "30-day", "90-day", "180-day"] + [
    label[:-1] + ("-month" if label.endswith("M") else "-year") for label, _, _ in TENORS
]
MOVE_NAME = re.compile(r"\b(?:bear|bull) (?:steepener|flattener)\b", re.I)


# ---------- Facts ----------

def build_facts(treasury, history, markets, bonds):
    """Every number the brief may use, by name. The inputs are the site's own JSON files."""
    facts = {}

    def add(key, label, value, unit, day, source, **extra):
        facts[key] = {"label": label, "value": value, "unit": unit, "date": day, "source": source, **extra}

    # Treasury curve
    latest, weeks = treasury["latest"], history["weeks"]
    today, yields = latest["date"], latest["yields"]
    calculated = TREASURY + ", calculated by this site"
    add("date_rates", "Date of the latest Treasury curve", today, "date", today, TREASURY)
    for key, tenor in (("y3m", "3M"), ("y2", "2Y"), ("y5", "5Y"), ("y10", "10Y"), ("y30", "30Y")):
        name = tenor[:-1] + ("-month" if tenor.endswith("M") else "-year")
        add(key, f"{name} Treasury yield", yields[tenor], "%", today, TREASURY)
    slope = slope_bp(yields, "2Y", "10Y")
    add("slope", "2s10s, the 10-year yield minus the 2-year", slope, "bp", today, calculated)
    add("slope_5s30s", "5s30s, the 30-year yield minus the 5-year", slope_bp(yields, "5Y", "30Y"), "bp", today, calculated)

    earlier = {name: next(c["curve"] for c in treasury["comparisons"] if c["label"] == label)
               for name, label in (("day", "1 day"), ("week", "1 week"), ("month", "1 month"))}
    earlier["quarter"] = weeks[-1 - WEEKS_IN_QUARTER]
    for name, curve in earlier.items():
        move = describe_move(curve["yields"], yields)
        since = f"since {long_date(curve['date'])}"
        add(f"{name}_date", f"Date the {name} is measured from", curve["date"], "date", curve["date"], TREASURY)
        add(f"{name}_2y", f"Change in the 2-year yield {since}", move["short_bp"], "bp", today, calculated, change=True)
        add(f"{name}_10y", f"Change in the 10-year yield {since}", move["long_bp"], "bp", today, calculated, change=True)
        add(f"{name}_slope", f"Change in 2s10s {since}", move["slope_bp"], "bp", today, calculated, change=True)
        add(f"{name}_move", f"Name of the curve move {since}", move["name"], "text", today, calculated)

    slopes = [(week["slopes"]["2s10s"], week["date"]) for week in weeks if week["slopes"]["2s10s"] is not None]
    values = [value for value, _ in slopes]
    low, high = min(slopes[-WEEKS_IN_YEAR:]), max(slopes[-WEEKS_IN_YEAR:])
    add("slope_start", "First week in the 2s10s history", slopes[0][1], "date", slopes[0][1], TREASURY)
    add("slope_rank", "Share of weeks with 2s10s at or below today's", percentile(values, slope), "percentile", today, calculated)
    add("slope_median", "Middle weekly reading of 2s10s in the history", median(values), "bp", today, calculated)
    for key, (value, day), word in (("slope_low", low, "Lowest"), ("slope_high", high, "Highest")):
        add(key, f"{word} weekly 2s10s of the past year", value, "bp", day, calculated)
        add(f"{key}_date", f"Date of the {word.lower()} weekly 2s10s of the past year", day, "date", day, calculated)

    # Money markets
    cash, averages = markets["funding"][-1], markets["averages"]
    add("date_sofr", "Date of the latest SOFR", cash["date"], "date", cash["date"], NY_FED)
    add("sofr", "SOFR, the overnight secured borrowing rate", cash["sofr"], "%", cash["date"], NY_FED)
    add("fed_low", "Bottom of the Fed's target range", cash["low"], "%", cash["date"], NY_FED)
    add("fed_high", "Top of the Fed's target range", cash["high"], "%", cash["date"], NY_FED)
    add("sofr_to_top", "Distance from SOFR to the top of the target range", round(abs(cash["high"] - cash["sofr"]) * 100, 1),
        "bp", cash["date"], NY_FED + ", calculated by this site")
    add("sofr_90", "90-day average of SOFR", averages["90"], "%", averages["date"], NY_FED)
    add("sofr_gap", "SOFR minus its 90-day average", round((cash["sofr"] - averages["90"]) * 100, 1),
        "bp", cash["date"], NY_FED + ", calculated by this site", change=True)

    # Corporate credit
    previous, credit = markets["premium"][-2:]
    stress, ranks = markets["distress"][-1], markets["percentiles"]
    first = markets["premium"][0]["date"]
    add("date_credit", "Month of the latest corporate spread", credit["date"], "date", credit["date"], FED_BOARD)
    add("spread", "Average corporate bond spread over Treasuries", credit["spread"], "bp", credit["date"], FED_BOARD)
    add("spread_change", "Change in the corporate spread from the month before", round(credit["spread"] - previous["spread"], 1),
        "bp", credit["date"], FED_BOARD, change=True)
    add("spread_rank", "Share of months with a spread at or below this one", ranks["spread"], "percentile", credit["date"], FED_BOARD)
    add("spread_start", "First month in the corporate spread history", first, "date", first, FED_BOARD)
    add("ebp", "Excess bond premium", credit["premium"], "bp", credit["date"], FED_BOARD)
    add("ebp_change", "Change in the excess bond premium from the month before", round(credit["premium"] - previous["premium"], 1),
        "bp", credit["date"], FED_BOARD, change=True)
    first = markets["distress"][0]["date"]
    add("date_distress", "Date of the latest distress index", stress["date"], "date", stress["date"], DISTRESS)
    add("distress_start", "First week of the distress index", first, "date", first, DISTRESS)
    add("distress_hy", "High yield distress index, from 0 (calm) to 1 (distress)", stress["hy"], "number", stress["date"], DISTRESS)
    add("distress_ig", "Investment grade distress index, from 0 (calm) to 1 (distress)", stress["ig"], "number", stress["date"], DISTRESS)
    add("distress_hy_rank", "Share of weeks with high yield distress at or below this", ranks["hy"], "percentile", stress["date"], DISTRESS)
    add("distress_ig_rank", "Share of weeks with investment grade distress at or below this", ranks["ig"], "percentile", stress["date"], DISTRESS)

    # Made-up sample bonds
    scored = sorted(screen(bonds, yields, True, 1.5)["bonds"], key=lambda bond: bond["score"])
    rich, cheap = scored[0], scored[-1]
    pair = next(bond for bond in scored if bond["rating"] == cheap["rating"])
    for key, bond, role in (("cheap", cheap, "cheapest sample bond"), ("rich", rich, "richest sample bond"),
                            ("pair", pair, f"richest {cheap['rating']} sample bond")):
        def sample(name, label, value, unit):
            add(f"{key}_{name}", f"{label}, {role} ({bond['issuer']})", value, unit, today, SAMPLE, made_up=True)
        sample("issuer", "Company", bond["issuer"], "text")
        sample("rating", "Rating", bond["rating"], "text")
        sample("years", "Time to maturity", bond["years"], "years")
        sample("spread", "Spread over Treasuries", bond["spread"], "bp")
        sample("fair", "Fair spread from the model", round(bond["fair"], 1), "bp")
        sample("gap", "Distance between the spread and its fair spread", round(abs(bond["gap"]), 1), "bp")
        sample("score", "Distance from fair, in typical misses for its rating", round(abs(bond["score"]), 2), "x")
        sample("breakeven", "Spread widening that cancels a quarter's extra income", round(bond["breakeven"], 1), "bp")
        sample("story", "Note on file", bond["story"] or "Nothing unusual on file for this bond.", "text")
    return facts


# ---------- Writing ----------

def show(fact):
    """Write a fact the way the brief prints it. Changes lose their sign, because a word carries it."""
    value, unit = fact["value"], fact["unit"]
    if unit == "text":
        return value
    if unit == "date":
        return long_date(value)
    if unit == "%":
        return f"{value:.2f}%"
    if unit == "bp":
        size = f"{abs(value):.1f}".removesuffix(".0")
        return f"{'−' if value < 0 and not fact.get('change') else ''}{size} bp"
    if unit == "percentile":
        ending = "th" if 10 < value % 100 < 14 else {1: "st", 2: "nd", 3: "rd"}.get(value % 10, "th")
        return f"{value}{ending} percentile"
    if unit == "years":
        return f"{value:g} years"
    if unit == "x":
        return f"{value:.1f} times"
    return f"{value:.2f}"


MEANING = {
    "Bear flattener": "Short yields rose by more than long yields, which often happens when markets expect a higher Fed rate.",
    "Bear steepener": "Long yields rose by more than short yields, so lenders want more to commit for longer.",
    "Bull flattener": "Long yields fell by more than short yields, which often happens when markets expect slower growth or inflation.",
    "Bull steepener": "Short yields fell by more than long yields, which often happens when markets expect Fed cuts.",
    "Parallel shift up": "Short and long yields rose by about the same amount.",
    "Parallel shift down": "Short and long yields fell by about the same amount.",
}


def write_by_rules(facts):
    """The brief, built from templates. Each number carries a marker naming its fact."""
    value = lambda key: facts[key]["value"]
    say = lambda key: f"[{show(facts[key])}|{key}]"
    month = lambda key: f"[{MONTHS[int(value(key)[5:7]) - 1]} {value(key)[:4]}|{key}]"

    def moved(key, up="rose", down="fell"):
        return "did not move" if not value(key) else f"{up if value(key) > 0 else down} {say(key)}"

    def period(name, opening):
        move = value(f"{name}_move")
        ending = "leaving the curve little changed" if move == "Little changed" else f"a [{move.lower()}|{name}_move]"
        return f"{opening} the 2-year {moved(name + '_2y')} and the 10-year {moved(name + '_10y')}, {ending}."

    level = "tight" if value("spread_rank") <= 33 else "wide" if value("spread_rank") >= 67 else "close to normal"
    change = value("month_slope")
    curve = "flatter" if change <= -3 else "steeper" if change >= 3 else "little changed in shape"

    rates = " ".join(filter(None, [
        f"The 2-year Treasury yielded {say('y2')} and the 10-year {say('y10')} on {say('date_rates')}.",
        period("day", "Since the day before,"), period("month", "Over the month,"), MEANING.get(value("month_move")),
        f"The gap between them, 2s10s, is {say('slope')}.",
    ]))

    inside = value("sofr") <= value("fed_high")
    gap = value("sofr_gap")
    money = (
        f"SOFR, the overnight cost of cash borrowed against Treasuries, was {say('sofr')} on {say('date_sofr')}. "
        f"The Fed's target range was {say('fed_low')} to {say('fed_high')}, so SOFR sat "
        + (f"{say('sofr_to_top')} {'under' if inside else 'over'} the top of it. " if value("sofr_to_top") else "right at the top of it. ")
        + (f"SOFR was {say('sofr_gap')} {'above' if gap > 0 else 'below'} its 90-day average of {say('sofr_90')}. "
           f"Companies with floating-rate loans are therefore paying {'more' if gap > 0 else 'less'} than that average."
           if gap else f"SOFR matched its 90-day average of {say('sofr_90')}.")
    )

    ebp = value("ebp")
    mood = "less" if ebp < 0 else "more"
    credit = (
        f"The average corporate spread was {say('spread')} in {month('date_credit')}. "
        f"It {moved('spread_change')} from the month before and sits at the {say('spread_rank')} since {month('spread_start')}, "
        f"which is {level}. The excess bond premium, the part that default risk does not explain, was {say('ebp')}. "
        + (f"Investors were accepting {mood} than usual for the risk. " if ebp else "")
        + f"The high yield distress index was {say('distress_hy')} on {say('date_distress')}, "
        f"the {say('distress_hy_rank')} since {month('distress_start')}. "
        f"In this site's made-up bond sample, [{value('cheap_issuer')}|cheap_issuer] looks cheapest and "
        f"[{value('rich_issuer')}|rich_issuer] looks richest, at {say('rich_gap')} under its fair spread."
    )

    watch = [
        f"The 2-year yield, which {moved('month_2y')} over the month. It reacts most to what the Fed is expected to do next.",
        f"SOFR against the top of the Fed's range, {say('fed_high')}. "
        + ("A move over the top would suggest that overnight cash is getting scarce." if inside
           else "Staying over the top would suggest that overnight cash is scarce."),
        f"The next excess bond premium, after {say('ebp')}. "
        + ("A reading over zero would mean that investors want extra pay again." if ebp < 0
           else "A larger reading would mean that investors are getting more nervous."),
    ]
    return {
        "headline": f"10-year at {say('y10')}, the curve {curve} on the month, and corporate spreads {level}",
        "rates": rates, "money_markets": money, "credit": credit, "watch": watch,
        "trades": [curve_trade(value, say, month), bond_trade(value, say)],
    }


def curve_trade(value, say, month):
    """If 2s10s is under its middle reading, bet on it widening. If over, bet on it narrowing."""
    steepen = value("slope") <= value("slope_median")
    against = value("month_slope") < 0 if steepen else value("month_slope") > 0
    edge, word = ("slope_low", "lowest") if steepen else ("slope_high", "highest")
    at_edge = value("slope") == value(edge)
    side = "under" if steepen else "over"
    return {
        "title": f"2s10s {'steepener' if steepen else 'flattener'}",
        "idea": f"{'Buy' if steepen else 'Sell'} the 2-year Treasury and {'sell' if steepen else 'buy'} the 10-year, sized so both sides "
                "have the same DV01. A parallel move in yields then nets to about zero, and only the gap matters.",
        "reasoning": f"2s10s is {say('slope')}, the {say('slope_rank')} since {month('slope_start')}. The middle reading is "
                     f"{say('slope_median')}. The trade bets that the gap moves back towards it. History does not promise that.",
        "risk": f"The gap can keep {'narrowing' if steepen else 'widening'}. "
                + (f"It {'narrowed' if steepen else 'widened'} {say('month_slope')} over the month, so recent moves are against this idea."
                   if against else "Recent moves favor this idea, so some of the gain may already be gone."),
        "wrong": f"2s10s moves {side} {say(edge)}, its {word} weekly reading of the past year"
                 + (", which is where it is now." if at_edge else f", set on {say(edge + '_date')}."),
    }


def bond_trade(value, say):
    return {
        "title": f"Buy [{value('cheap_issuer')}|cheap_issuer], short [{value('pair_issuer')}|pair_issuer] (made-up bonds)",
        "idea": f"Buy the made-up {say('cheap_rating')} bond that matures in {say('cheap_years')}. Short the richest made-up bond with the same rating, "
                f"which matures in {say('pair_years')}. Match the DV01 so a parallel move in yields nets to about zero.",
        "reasoning": f"The bond pays {say('cheap_spread')} and the model's fair spread is {say('cheap_fair')}, so it looks {say('cheap_gap')} cheap. "
                     f"That is {say('cheap_score')} the typical miss for its rating. Note on file: {say('cheap_story')}",
        "risk": f"The market may know something the model does not. The two bonds also have different maturities, so a change in the "
                f"shape of the curve or of credit spreads can still cost money.",
        "wrong": f"Weaker results or new debt at the company. A spread wider by {say('cheap_breakeven')} would also cancel the "
                 "extra income over Treasuries for a quarter.",
    }


# ---------- Checking ----------

def sections(brief):
    """Every piece of text in a brief, with a name for error messages."""
    yield "headline", brief["headline"]
    for key in PARAGRAPHS:
        yield key, brief[key]
    for i, item in enumerate(brief["watch"], 1):
        yield f"watch {i}", item
    for i, trade in enumerate(brief["trades"], 1):
        yield f"trade {i}", "\n".join(trade[part] for part in TRADE_PARTS)


def check_brief(brief, facts):
    """List every reason not to publish this brief. An empty list means it passed."""
    problems = []
    if len(brief["trades"]) != 2 or not 2 <= len(brief["watch"]) <= 4:
        problems.append("needs exactly two trades and two to four things to watch")
    known_moves = {fact["value"].lower() for key, fact in facts.items() if key.endswith("_move")}
    words = 0
    for name, text in sections(brief):
        problems += [f"{name}: {problem}" for problem in check(text, facts, NAMES)]
        words += len(plain(text).split())
        if not all(line.strip() for line in text.split("\n")):
            problems.append(f"{name}: is empty")
        if "—" in text or "→" in text:
            problems.append(f"{name}: uses a long dash or an arrow")
        if any(facts.get(key, {}).get("made_up") for _, key in MARKER.findall(text)) and "made-up" not in text.lower():
            problems.append(f"{name}: uses a sample bond without calling it made-up")
        problems += [f"{name}: '{move}' is not a move in the facts" for move in MOVE_NAME.findall(plain(text))
                     if move.lower() not in known_moves]
    if words > MAX_WORDS:
        problems.append(f"is {words} words long, and the limit is {MAX_WORDS}")
    return problems
