"""A leveraged buyout model. All money is in $ millions.

The order each year:
  1. EBITDA pays taxes, capex, working capital and interest. What is left is free cash flow.
  2. Scheduled loan payments come out of that.
  3. Spare cash repays the revolver, then the term loan (the "cash sweep").
  4. If cash runs short, the company draws on its revolver.

Interest is charged on the balance at the START of each year. That is slightly cautious while
debt is falling, and it avoids a circular calculation.
"""

from analytics.bonds import treasury_yield
from analytics.zero_curve import build_zero_curve, forward_rate

HOLD_LIMIT = 7
FEE_LIFE = 7                  # years over which financing fees are written off
INTEREST_CAP = 0.30           # US tax rule 163(j): interest is deductible up to 30% of EBITDA
SPRING = 0.40                 # the covenant is tested only when over 40% of the revolver is drawn
NOTE_YEARS = {"secured": 7, "unsecured": 8}


def rate_path(par_yields, sofr, follow_forwards, shock_bp=0):
    """The floating base rate for each year.

    With follow_forwards, one-year Treasury forwards stand in for the SOFR curve, which needs
    a paid license. Otherwise today's SOFR stays flat.
    """
    if follow_forwards:
        curve = build_zero_curve(par_yields)
        base = [forward_rate(curve, year, 1) for year in range(HOLD_LIMIT)]
    else:
        base = [sofr] * HOLD_LIMIT
    return [max(rate + shock_bp / 100, 0) for rate in base]


def close_deal(deal, par_yields):
    """Sources and uses on day one. Sponsor equity fills whatever debt does not cover."""
    ebitda = deal["revenue"] * deal["margin"] / 100
    price = ebitda * deal["entry_multiple"]
    loan, secured, unsecured = (ebitda * deal[k] for k in ("loan_turns", "secured_turns", "unsecured_turns"))
    debt = loan + secured + unsecured
    financing_fees = (debt + deal["revolver_size"]) * deal["financing_fee"] / 100
    discount = loan * (100 - deal["loan_price"]) / 100
    deal_fees = price * deal["deal_fee"] / 100
    uses = {
        "Purchase price": price, "Deal fees": deal_fees,
        "Financing costs": financing_fees + discount, "Cash kept": deal["min_cash"],
    }
    equity = sum(uses.values()) - debt
    if equity <= 0:
        raise ValueError("Debt covers the whole price, so there is no equity left. Lower the leverage or raise the price.")
    return {
        "ebitda": ebitda, "price": price, "equity": equity, "debt": debt, "deal_fees": deal_fees,
        "financing_costs": financing_fees + discount,
        "sources": {"Term loan": loan, "Secured notes": secured, "Unsecured notes": unsecured, "Sponsor equity": equity},
        "uses": uses,
        "coupons": {
            "secured": treasury_yield(par_yields, NOTE_YEARS["secured"]) + deal["secured_spread"] / 100,
            "unsecured": treasury_yield(par_yields, NOTE_YEARS["unsecured"]) + deal["unsecured_spread"] / 100,
        },
    }


def run_deal(deal, par_yields, sofr, ebitda_shock=0, rate_shock=0):
    """Run the deal year by year. ebitda_shock is the % by which EBITDA misses the plan every year."""
    start = close_deal(deal, par_yields)
    rates = rate_path(par_yields, sofr, deal["follow_forwards"], rate_shock)
    loan = original_loan = start["sources"]["Term loan"]
    secured, unsecured = start["sources"]["Secured notes"], start["sources"]["Unsecured notes"]
    revolver, cash, revenue = 0.0, deal["min_cash"], deal["revenue"]
    unused_interest = 0.0   # interest that was over the tax cap, carried forward
    fees_left = start["financing_costs"]
    working_capital = revenue * deal["working_capital"] / 100
    long_term_assets = start["price"] - working_capital   # plant, equipment and goodwill
    book_equity = start["equity"] - start["deal_fees"]
    covenant = (loan + secured - cash) / start["ebitda"] * (1 + deal["covenant_cushion"] / 100)
    years = []

    for n in range(1, deal["hold"] + 1):
        revenue *= 1 + deal["growth"] / 100
        margin = (deal["margin"] + deal["margin_gain"] * n) / 100
        ebitda = revenue * margin * (1 - ebitda_shock / 100)
        depreciation = revenue * deal["depreciation"] / 100
        capex = revenue * deal["capex"] / 100
        new_working_capital = revenue * deal["working_capital"] / 100

        # Interest
        base = rates[n - 1]
        loan_rate = max(base, deal["floor"]) + deal["loan_spread"] / 100
        undrawn_fee = (deal["revolver_size"] - revolver) * deal["undrawn_fee"] / 100
        interest = {
            "loan": loan * loan_rate / 100,
            "secured": secured * start["coupons"]["secured"] / 100,
            "unsecured": unsecured * start["coupons"]["unsecured"] / 100,
            "revolver": revolver * (max(base, 0) + deal["revolver_spread"] / 100) / 100 + undrawn_fee,
        }
        total_interest = sum(interest.values())

        # Tax
        fee_cost = min(start["financing_costs"] / FEE_LIFE, fees_left)
        fees_left -= fee_cost
        wanted = total_interest + fee_cost + unused_interest
        deducted = min(wanted, max(ebitda, 0) * INTEREST_CAP)
        unused_interest = wanted - deducted
        tax = max(ebitda - depreciation - deducted, 0) * deal["tax"] / 100

        free_cash = ebitda - tax - capex - (new_working_capital - working_capital) - total_interest

        # Debt payments
        scheduled = min(original_loan * deal["amortization"] / 100, loan)
        loan -= scheduled
        spare = cash + free_cash - scheduled - deal["min_cash"]
        draw = sweep = repaid = gap = 0.0
        if spare < 0:
            draw = min(-spare, deal["revolver_size"] - revolver)
            revolver += draw
        else:
            repaid = min(spare, revolver)
            revolver -= repaid
            sweep = min((spare - repaid) * deal["sweep"] / 100, loan)
            loan -= sweep
        cash += free_cash - scheduled + draw - repaid - sweep
        if cash < 0:             # minimum cash and the revolver are both used up
            gap, cash = -cash, 0.0
        # A gap has no lender. We carry it as an unpaid bill so that the books still balance.
        unpaid = (years[-1]["unpaid"] if years else 0.0) + gap

        # Books
        profit = ebitda - depreciation - total_interest - fee_cost - tax
        book_equity += profit
        long_term_assets += capex - depreciation
        working_capital = new_working_capital
        first_lien = loan + revolver + secured
        debt = first_lien + unsecured + unpaid
        fixed_charges = total_interest + scheduled
        safe = ebitda if ebitda > 0 else 1e-9
        years.append({
            "year": n, "revenue": revenue, "ebitda": ebitda, "tax": tax, "capex": capex,
            "working_capital": new_working_capital, "interest": total_interest, "interest_parts": interest,
            "base_rate": base, "loan_rate": loan_rate, "free_cash": free_cash, "scheduled": scheduled,
            "sweep": sweep, "draw": draw, "repaid": repaid, "gap": gap, "unpaid": unpaid,
            "loan": loan, "revolver": revolver, "secured": secured, "unsecured": unsecured, "cash": cash, "debt": debt,
            "leverage": debt / safe, "net_leverage": (debt - cash) / safe, "first_lien_leverage": (first_lien - cash) / safe,
            "interest_cover": ebitda / total_interest if total_interest else 99.0,
            "fixed_charge_cover": (ebitda - capex - tax) / fixed_charges if fixed_charges else 99.0,
            "fcf_to_debt": free_cash / debt * 100 if debt else 100.0,
            "liquidity": cash + deal["revolver_size"] - revolver,
            # With no first lien debt at closing there is no leverage level to test against
            "covenant_tested": covenant > 0 and revolver > SPRING * deal["revolver_size"],
            # How far EBITDA could fall before first lien leverage hits the covenant level
            "headroom": (1 - max(first_lien - cash, 0) / covenant / safe) * 100 if covenant > 0 else 100.0,
            "balance_check": cash + working_capital + long_term_assets + fees_left - debt - book_equity,
        })
    return {**start, "covenant": covenant, "years": years, "exits": exits(deal, start, years)}


def exits(deal, start, years):
    """What the sponsor gets back if it sells at the end of each year."""
    results = []
    for y in years:
        value = max(y["ebitda"], 0) * deal["exit_multiple"]
        equity = max(value - y["debt"] + y["cash"], 0)
        multiple = equity / start["equity"]
        results.append({"year": y["year"], "value": value, "equity": equity, "moic": multiple,
                        "irr": (multiple ** (1 / y["year"]) - 1) * 100})
    return results


def value_bridge(deal, result):
    """Where the sponsor's gain came from. The parts add up to the total gain."""
    last, end = result["years"][-1], result["exits"][-1]
    parts = {
        "EBITDA growth": (last["ebitda"] - result["ebitda"]) * deal["entry_multiple"],
        "Change in multiple": (deal["exit_multiple"] - deal["entry_multiple"]) * last["ebitda"],
        "Debt paid down": (result["debt"] - deal["min_cash"]) - (last["debt"] - last["cash"]),
        "Fees": -(result["deal_fees"] + result["financing_costs"]),
    }
    total = end["equity"] - result["equity"]
    # Equity cannot go below zero. If the company is worth less than its debt, lenders take the rest.
    lenders = total - sum(parts.values())
    if lenders > 1e-6:
        parts["Loss left with lenders"] = lenders
    parts["Total gain"] = total
    return parts


def problems(result):
    """Every limit the deal breaks, as (year, severity order, text)."""
    found = []
    for y in result["years"]:
        if y["gap"] > 0:
            found.append((y["year"], 0, "Runs out of cash"))
        if y["covenant_tested"] and y["first_lien_leverage"] > result["covenant"]:
            found.append((y["year"], 1, "Breaks the revolver covenant"))
        if y["interest_cover"] < 1:
            found.append((y["year"], 2, "EBITDA no longer covers interest"))
        if y["fixed_charge_cover"] < 1:
            found.append((y["year"], 3, "Cash flow no longer covers interest and scheduled payments"))
    if result["exits"][-1]["equity"] == 0:
        found.append((result["years"][-1]["year"], 4, "Sponsor equity is wiped out at exit"))
    return sorted(found)


TESTS = {
    "Cash flow stops covering interest and scheduled payments": lambda r: min(y["fixed_charge_cover"] for y in r["years"]) < 1,
    "The revolver covenant breaks": lambda r: any(y["covenant_tested"] and y["first_lien_leverage"] > r["covenant"] for y in r["years"]),
    "The company runs out of cash": lambda r: any(y["gap"] > 0 for y in r["years"]),
    "EBITDA stops covering interest": lambda r: min(y["interest_cover"] for y in r["years"]) < 1,
    "Sponsor equity is wiped out at exit": lambda r: r["exits"][-1]["equity"] == 0,
}


def breaking_points(deal, par_yields, sofr, rate_shock=0):
    """For each limit, the smallest EBITDA miss (%) that breaks it. None if a 95% miss does not."""
    points = []
    for name, broken in TESTS.items():
        run = lambda miss: broken(run_deal(deal, par_yields, sofr, miss, rate_shock))
        if run(0):
            points.append({"name": name, "miss": 0.0})
            continue
        if not run(95):
            points.append({"name": name, "miss": None})
            continue
        low, high = 0.0, 95.0
        while high - low > 0.05:
            middle = (low + high) / 2
            low, high = (low, middle) if run(middle) else (middle, high)
        points.append({"name": name, "miss": high})
    return sorted(points, key=lambda p: (p["miss"] is None, p["miss"]))


def recovery(result, stressed_ebitda, multiple):
    """Who gets paid if the business is sold in distress. Senior lenders are paid first."""
    last = result["years"][-1]
    left = max(stressed_ebitda, 0) * multiple * 0.95 + last["cash"]     # 5% goes on the bankruptcy process
    first_lien = last["loan"] + last["revolver"] + last["secured"]
    # Unpaid bills have no security, so they stand in the queue beside the unsecured notes
    junior = "Unsecured notes and unpaid bills" if last["unpaid"] else "Unsecured notes"
    rows = []
    for name, owed in (("Revolver, term loan and secured notes", first_lien), (junior, last["unsecured"] + last["unpaid"])):
        paid = min(left, owed)
        left -= paid
        rows.append({"name": name, "owed": owed, "paid": paid, "share": paid / owed * 100 if owed else None})
    rows.append({"name": "Sponsor equity", "owed": result["equity"], "paid": left, "share": left / result["equity"] * 100})
    return rows


def deal_lab(deal, par_yields, sofr, ebitda_shock, rate_shock, distress_multiple):
    """Everything the deal page shows for one set of inputs."""
    plan = run_deal(deal, par_yields, sofr)
    stressed = run_deal(deal, par_yields, sofr, ebitda_shock, rate_shock)
    grid = []
    for rate in (0, 100, 200):
        for miss in (0, 10, 20, 30):
            case = run_deal(deal, par_yields, sofr, miss, rate)
            broken = problems(case)
            grid.append({
                "miss": miss, "rate": rate, "irr": case["exits"][-1]["irr"], "moic": case["exits"][-1]["moic"],
                "cover": min(y["interest_cover"] for y in case["years"]),
                "fixed_cover": min(y["fixed_charge_cover"] for y in case["years"]),
                "leverage": max(y["leverage"] for y in case["years"]),
                "liquidity": min(y["liquidity"] for y in case["years"]),
                "first": {"year": broken[0][0], "text": broken[0][2]} if broken else None,
            })
    return {
        "plan": plan, "stressed": stressed, "bridge": value_bridge(deal, plan), "grid": grid,
        "stressed_problems": [{"year": y, "text": t} for y, _, t in problems(stressed)],
        "breaks": breaking_points(deal, par_yields, sofr, rate_shock),
        "recovery": recovery(stressed, stressed["years"][-1]["ebitda"], distress_multiple),
    }


def sensitivities(deal, par_yields, sofr):
    """Three tables. Each cell is a full run of the model with two inputs changed."""
    def table(row_key, rows, column_key, columns, measure):
        cells = []
        for row in rows:
            line = []
            for column in columns:
                case = {**deal}
                shock = 0
                for key, value in ((row_key, row), (column_key, column)):
                    if key == "leverage":
                        scale = value / (deal["loan_turns"] + deal["secured_turns"] + deal["unsecured_turns"])
                        for turns in ("loan_turns", "secured_turns", "unsecured_turns"):
                            case[turns] = deal[turns] * scale
                    elif key == "rate_shock":
                        shock = value
                    else:
                        case[key] = value
                try:
                    line.append(measure(run_deal(case, par_yields, sofr, 0, shock)))
                except ValueError:
                    line.append(None)      # no equity left in the structure
            cells.append(line)
        return {"rows": rows, "columns": columns, "cells": cells}

    irr = lambda r: r["exits"][-1]["irr"]
    entry = [deal["entry_multiple"] + step for step in (-2, -1, 0, 1, 2)]
    leaving = [deal["exit_multiple"] + step for step in (-2, -1, 0, 1, 2)]
    turns = deal["loan_turns"] + deal["secured_turns"] + deal["unsecured_turns"]
    leverage = [turns + step for step in (-1.5, -0.75, 0, 0.75, 1.5)] if turns > 1.5 else [turns * s for s in (0.5, 0.75, 1, 1.25, 1.5)]
    return {
        "entry_exit": table("entry_multiple", entry, "exit_multiple", leaving, irr),
        "growth_margin": table("growth", [deal["growth"] + s for s in (-4, -2, 0, 2, 4)],
                               "margin_gain", [deal["margin_gain"] + s for s in (-1, -0.5, 0, 0.5, 1)], irr),
        "leverage_rates": table("leverage", leverage, "rate_shock", [-100, 0, 100, 200, 300],
                                lambda r: min(y["fixed_charge_cover"] for y in r["years"])) if turns else None,
        "leverage_irr": table("leverage", leverage, "exit_multiple", leaving, irr) if turns else None,
    }
