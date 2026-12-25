# Day 8: sources and uses

Open the **Deal lab**. Northline Filtration is made up. SOFR and Treasury yields are real.

## Where the money comes from

In a **leveraged buyout (LBO)**, a private equity firm (the sponsor) buys a company mostly with borrowed money. The first page of any deal is **sources and uses**, and the two sides must match.

Northline earns $200 million of EBITDA and costs 10 times that, so the price is $2,000 million. Add $112 million for fees and cash, and the uses are $2,112 million. Debt pays for $1,100 million. The sponsor's equity fills the gap: about $1,012 million, or 48%.

## Who gets paid first

| Layer | Security | Rate |
|---|---|---|
| Revolver | First claim. Works like a credit card. | Floating |
| Term Loan B | First claim. Small scheduled payments. | SOFR + 350 bp |
| Secured notes | First claim. | Fixed |
| Unsecured notes | Paid after secured lenders. | Fixed and highest |

The further back you stand in the queue, the more you charge.

## The code

Read `close_deal` in `analytics/lbo.py`. Equity is one line: total uses minus debt.
