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

## Try it

1. Open the **Deal lab** and raise the term loan's "Size" from 3.5 to 4.5. Debt grows by $200 million, but the equity falls by only $194 million, to $818 million. Where did the other $6 million go?
2. Press "Start again" and go to "What each lender charges". On December 24, 2026 the three lenders with the first claim charged between 8.02% and 8.27%. How much more do the unsecured notes charge, and why?
3. Choose "Quillmark Software". Which lender from the table above is missing?
