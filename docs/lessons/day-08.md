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

# Interview questions

1. What makes a company a good target for a leveraged buyout?
2. What is the difference between a term loan and a high-yield bond?
3. Debt lifts the return. Why does a buyer not use as much as possible?

<details><summary>What a strong answer includes</summary>

1. Steady cash flow, which can carry the interest in a bad year too. Little need for capex, so that more of its EBITDA becomes cash. Not much debt today, and assets that lenders can lend against. A way to grow or to cut costs, and a likely buyer in about five years. A sensible price, because overpaying eats the return.
2. The loan floats over SOFR, and the bond usually pays a fixed coupon. The loan usually has the first claim on the company's assets, and many bonds stand behind it. The loan can be repaid early at little cost, while the bond has call protection in its first years. Standing further back makes the bond more expensive for the company.
3. The interest is due in a bad year too, so more debt leaves less room for mistakes. Each extra layer costs more than the last, and at some point lenders say no. A company that spends all its cash on interest cannot invest or grow. If it runs out of cash, the buyer can lose everything it put in.

</details>
