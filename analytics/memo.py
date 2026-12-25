"""Write a one-page credit memo from the results of the deal model.

Every number comes from analytics/lbo.py. The recommendation follows the RULES table, and the
memo prints each test beside its limits, so a reader can see how the answer was reached.
The limits are this site's own teaching rules, not a bank's policy.
"""

from analytics.lbo import SPRING
from analytics.number_check import long_date

# name, how to write it, good from, too weak past, what the lender should ask for in between
RULES = [
    ("Debt to EBITDA at close", "x", 6.0, 7.0, "Cut debt at close to {good} EBITDA or less."),
    ("Lowest interest cover on plan", "x", 2.0, 1.5, "Cut debt or pricing until interest cover is {good} or more in every year."),
    ("Lowest fixed charge cover on plan", "x", 1.2, 1.0, "Cut debt or scheduled payments until fixed charge cover is {good} or more in every year."),
    ("Debt to EBITDA at exit on plan", "x", 4.0, 5.0, "Raise the cash sweep or cut debt until {good} EBITDA or less is left to refinance."),
    ("EBITDA miss before the first limit breaks", "%", 20, 10, "Cut debt until the deal can take a {good} EBITDA miss."),
    ("First lien recovery in the distressed sale", "%", 100, 80, "Cut first lien debt until a distressed sale repays {good} of it."),
]
NO_INTEREST = 99.0      # the model's stand-in when there is nothing to pay


def x(value):
    return f"{'−' if value < -0.005 else ''}{abs(value):.2f}x"


def pct(value):
    return f"{'−' if value < -0.05 else ''}{abs(value):.1f}%"


def money(value):
    return f"{'−' if value < -0.5 else ''}${abs(value):,.0f} million"


def leverage(year):
    """Debt to EBITDA means nothing once EBITDA is zero or below."""
    return f"{x(year['leverage'])} EBITDA" if year["ebitda"] > 0 else "no meaningful multiple of EBITDA"


def judge(value, good, weak):
    """pass, condition or fail. Works for tests where low is good and tests where high is good."""
    if value is None:
        return "pass"
    if good < weak:         # lower is better
        return "pass" if value <= good else "condition" if value <= weak else "fail"
    return "pass" if value >= good else "condition" if value >= weak else "fail"


def scorecard(result):
    """Run each rule on the model's results."""
    plan = result["plan"]
    years, first_break = plan["years"], result["breaks"][0]
    values = [
        plan["debt"] / plan["ebitda"] if plan["ebitda"] > 0 else None,
        min(y["interest_cover"] for y in years),
        min(y["fixed_charge_cover"] for y in years),
        years[-1]["leverage"] if plan["debt"] else None,
        first_break["miss"],
        result["recovery"][0]["share"],
    ]
    if plan["debt"] == 0:
        values[1] = values[2] = None
    rows = []
    for (name, unit, good, weak, fix), value in zip(RULES, values):
        write = x if unit == "x" else pct
        limit = x if unit == "x" else lambda v: f"{v:g}%"
        # Allow for tiny floating point errors, such as 99.9999999 instead of 100
        verdict = judge(None if value is None else round(value, 6), good, weak)
        shown = "Nothing breaks" if value is None and "miss" in name else "No debt" if value is None else write(value)
        if "at exit" in name and years[-1]["ebitda"] <= 0 and plan["debt"]:
            shown = "No EBITDA"
        rows.append({
            "name": name, "result": verdict,
            "value": shown,
            "good": f"{'at most' if good < weak else 'at least'} {limit(good)}",
            "weak": f"{'over' if good < weak else 'under'} {limit(weak)}",
            "condition": fix.format(good=limit(good)) if verdict != "pass" else None,
        })
    return rows


def credit_memo(deal, company, result, ebitda_shock, rate_shock, distress_multiple, curve_date, sofr_date, sofr):
    """The whole memo as {decision, summary, sections, tests, conditions, text}.

    `result` is what deal_lab returns for this deal and these shocks.
    """
    plan, stressed = result["plan"], result["stressed"]
    years, first, last = plan["years"], plan["years"][0], plan["years"][-1]
    end, bad_end = plan["exits"][-1], stressed["exits"][-1]
    uses, sources = sum(plan["uses"].values()), plan["sources"]
    debt = plan["debt"]
    covers = [y["interest_cover"] for y in years]
    pays_interest = min(covers) < NO_INTEREST
    tests = scorecard(result)
    failed = [t for t in tests if t["result"] == "fail"]
    conditions = [t["condition"] for t in tests if t["result"] == "condition"]
    decision = "Decline" if failed else "Approve with conditions" if conditions else "Approve"
    case = (f"EBITDA {ebitda_shock:g}% under plan every year" if ebitda_shock else "EBITDA on plan") + (
        f" and rates {abs(rate_shock):g} bp {'higher' if rate_shock > 0 else 'lower'}" if rate_shock else "")

    # Structure
    layers = [
        f"a {money(sources['Term loan'])} term loan at SOFR plus {deal['loan_spread']:g} bp, issued at {deal['loan_price']:g}% of face value",
        f"{money(sources['Secured notes'])} of secured notes at {plan['coupons']['secured']:.2f}%",
        f"{money(sources['Unsecured notes'])} of unsecured notes at {plan['coupons']['unsecured']:.2f}%",
    ]
    names = ["Term loan", "Secured notes", "Unsecured notes"]
    layers = [text for text, name in zip(layers, names) if sources[name] > 0]
    joined = " and ".join([", ".join(layers[:-1]), layers[-1]] if len(layers) > 1 else layers)

    sections = {
        "Transaction": [
            f"A sponsor is buying {company} for {money(plan['price'])}, which is {x(deal['entry_multiple'])} EBITDA of {money(plan['ebitda'])}.",
            f"It puts in {money(plan['equity'])} of equity, or {pct(plan['equity'] / uses * 100)} of the {money(uses)} needed, "
            + (f"and borrows {money(debt)}." if debt else "and borrows nothing."),
        ],
        "Structure and pricing": [
            f"The debt is {joined}." if layers else "There is no term loan and there are no notes.",
            (f"The term loan costs {first['loan_rate']:.2f}% in year 1. " if sources["Term loan"] else "")
            + f"A {money(deal['revolver_size'])} revolver is undrawn at close. "
            + f"Rates use SOFR of {sofr:.2f}% on {long_date(sofr_date)} and the Treasury curve of {long_date(curve_date)}.",
        ],
        "Credit statistics": [
            f"Debt goes from {x(debt / plan['ebitda'])} EBITDA at close to {leverage(last)} in year {last['year']}.",
            (f"In year 1, EBITDA covers interest {x(first['interest_cover'])} and fixed charge cover is {x(first['fixed_charge_cover'])}. "
             f"Free cash flow is {money(first['free_cash'])}, or {pct(first['fcf_to_debt'])} of debt."
             if pays_interest and debt else "There is almost no interest to cover."),
        ],
        "Strengths": strengths(result, uses) or ["The model shows no clear strength for a lender in this case."],
        "Risks": risks(deal, result),
        "Downside case": [
            f"This case has {case}. The sponsor's return goes from {pct(end['irr'])} to {pct(bad_end['irr'])} a year. "
            f"The lowest fixed charge cover is {x(min(y['fixed_charge_cover'] for y in stressed['years']))}."
            if debt else f"This case has {case}. The sponsor's return goes from {pct(end['irr'])} to {pct(bad_end['irr'])} a year.",
            f"The first problem comes in year {result['stressed_problems'][0]['year']}: {result['stressed_problems'][0]['text'].lower().replace('ebitda', 'EBITDA')}."
            if result["stressed_problems"] else "Interest, scheduled payments and liquidity all hold.",
        ],
        "What breaks first": [what_breaks(result["breaks"], rate_shock)],
        "Recovery": [recoveries(result["recovery"], distress_multiple, stressed["years"][-1])],
    }

    if failed:
        reason = "It fails " + ("one test: " if len(failed) == 1 else "these tests: ") + "; ".join(
            f"{t['name'].lower().replace('ebitda', 'EBITDA')} ({t['value']}, declined if {t['weak']})" for t in failed) + "."
    elif conditions:
        reason = "No test fails, but some need a fix before lending."
    else:
        reason = "The deal passes every test below."
    memo = {
        "company": company, "decision": decision, "reason": reason, "tests": tests, "conditions": conditions if not failed else [],
        "sections": [{"title": title, "lines": lines} for title, lines in sections.items()],
    }
    return {**memo, "text": as_text(memo)}


def strengths(result, uses):
    """Only list a strength when the model's own numbers support it."""
    plan = result["plan"]
    years, first, last = plan["years"], plan["years"][0], plan["years"][-1]
    found = []
    if plan["debt"] and plan["equity"] / uses >= 0.4:
        found.append(f"The sponsor pays {pct(plan['equity'] / uses * 100)} of the total, so it loses money before lenders do.")
    if plan["debt"] and last["debt"] <= 0.75 * plan["debt"]:
        found.append(f"Debt falls from {money(plan['debt'])} to {money(last['debt'])} by year {last['year']} on plan.")
    if last["ebitda"] > plan["ebitda"] > 0:
        found.append(f"EBITDA grows from {money(plan['ebitda'])} to {money(last['ebitda'])} on plan.")
    if min(y["free_cash"] for y in years) > 0:
        found.append(f"Free cash flow is positive in every year. The lowest is {money(min(y['free_cash'] for y in years))}.")
    if min(y["liquidity"] for y in result["stressed"]["years"]) > 0 and not any(y["gap"] for y in result["stressed"]["years"]):
        found.append(f"In the downside case, cash plus the unused revolver never falls under {money(min(y['liquidity'] for y in result['stressed']['years']))}.")
    return found[:4]


def risks(deal, result):
    """The main ways a lender could lose, each with its number."""
    plan = result["plan"]
    first, last = plan["years"][0], plan["years"][-1]
    found = []
    if plan["sources"]["Term loan"] > 0:
        base, higher = (next(g for g in result["grid"] if g["miss"] == 0 and g["rate"] == rate) for rate in (0, 200))
        found.append(f"Floating rates: the term loan has no hedge in this model. Rates {higher['rate']} bp higher take the lowest fixed charge cover "
                     f"from {x(base['fixed_cover'])} to {x(higher['fixed_cover'])}.")
    if last["debt"] >= 0.5:
        found.append(f"Refinancing: {money(last['debt'])} of debt is still owed in year {last['year']}, which is {leverage(last)}.")
    if plan["debt"] and first["free_cash"] < 0.1 * plan["debt"]:
        found.append(f"Thin cash flow: year 1 free cash flow is {money(first['free_cash'])}, only {pct(first['fcf_to_debt'])} of debt."
                     if first["free_cash"] > 0 else f"Cash burn: free cash flow is {money(first['free_cash'])} in year 1.")
    if deal["margin_gain"] > 0:
        found.append(f"Optimistic plan: it needs the EBITDA margin to rise by {deal['margin_gain']:g} percentage points every year.")
    if deal["revolver_size"] and plan["debt"]:
        found.append(f"Weak early warning: the covenant is tested only when over {SPRING * 100:.0f}% of the revolver is drawn.")
    return found or ["With no debt, a lender has little at risk here."]


def what_breaks(breaks, rate_shock):
    lead = f"With rates {abs(rate_shock):g} bp {'higher' if rate_shock > 0 else 'lower'}" if rate_shock else "With rates as priced"
    lower = lambda name: name[0].lower() + name[1:] if not name.startswith("EBITDA") else name
    already = [b for b in breaks if b["miss"] == 0]
    if already:
        return f"{lead}, this limit is broken even on plan: {lower(already[0]['name'])}."
    broken = [b for b in breaks if b["miss"] is not None]
    if not broken:
        return f"{lead}, no limit breaks, even at very large EBITDA misses."
    text = f"{lead}, the first limit goes when EBITDA is {pct(broken[0]['miss'])} under plan: {lower(broken[0]['name'])}."
    if len(broken) > 1:
        text += f" The next goes at {pct(broken[1]['miss'])}: {lower(broken[1]['name'])}."
    return text


def recoveries(rows, multiple, last):
    owed = [row for row in rows[:2] if row["share"] is not None]
    if not owed:
        return "No loans or notes are left to recover."
    if last["ebitda"] <= 0:
        lead = "Stressed EBITDA is not positive, so only the company's cash is left to share."
    else:
        lead = (f"Suppose the business is sold after year {last['year']} for {x(multiple)} stressed EBITDA of {money(last['ebitda'])}, "
                "and the process costs 5% of the price.")
    parts = [f"{row['name']} get back {pct(row['share'])} of {money(row['owed'])}." for row in owed]
    return " ".join([lead, *parts])


def as_text(memo):
    """A plain version for the copy button."""
    lines = [f"CREDIT MEMO: {memo['company']}", "A teaching example about a made-up company. Not advice.", "",
             f"RECOMMENDATION: {memo['decision']}", memo["reason"], *[f"- {c}" for c in memo["conditions"]]]
    for section in memo["sections"]:
        listed = section["title"] in ("Strengths", "Risks")
        lines += ["", section["title"].upper(), *[f"- {line}" if listed else line for line in section["lines"]]]
    lines += ["", "TESTS", *[f"- {t['name']}: {t['value']} ({t['result']}). Good is {t['good']}. Declined if {t['weak']}." for t in memo["tests"]]]
    return "\n".join(lines)
