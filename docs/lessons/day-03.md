# Day 3: zero rates, forwards and SOFR

Numbers are from December 24, 2026 unless a date is given.

## Par versus zero

A 10-year Treasury pays you twenty times: nineteen coupons, then a last coupon with your $100. A **par yield** is one blended rate for all twenty payments. A **zero rate** is the rate for a single payment on a single date. The 10-year par yield was 5.04% and the 10-year zero rate was 5.07%. When the curve slopes up, the zero sits above the par yield, because the par yield is pulled down by the early coupons.

We get zeros by **bootstrapping**. The 6-month rate is known. The 1-year bond has only one unknown payment left, so we solve for it. Then we repeat out to 30 years.

## Forward rates

$100 for ten years grew to $165.01. $100 for five years grew to $127.15. For both routes to end level, the second five years must earn 5.28%. That is the **5y5y forward**. It is a breakeven: if you think five-year rates will be higher than 5.28% in five years, staying short and reinvesting wins. Forwards are usually poor forecasts, because long yields also contain extra pay for risk. Day 14 checks how poor.

## SOFR

SOFR is the overnight cost of borrowing cash with Treasuries as security. It was 4.19% on December 23, inside the Fed's 4.00–4.25% range. Leveraged loans float over it. A Term Loan B at SOFR + 350 bp would cost 7.69%, and it gets more expensive every time the Fed hikes.

## Corporate spreads

Investors want extra yield for lending to a company. The Fed's average corporate spread was 108.5 bp in November, tighter than about four-fifths of months since 1973. It reached 784 bp in November 2008. The **excess bond premium** strips out expected defaults, so it shows how brave or nervous investors feel. It was −7 bp, which is slightly braver than usual.

## The code

Read `build_zero_curve` in `analytics/zero_curve.py`. The key line solves for one unknown:

    this_discount = (1 - coupon * sum_of_discounts) / (1 + coupon)

The website runs this same Python file inside your browser, using a tool called Pyodide.

## Try it

1. Open the **Curve lab**. Set "Starts in" to 1 and "Lasts for" to 1. On December 24, 2026 the answer was 4.93%. Say what that number means without the word "forecast".
2. Go down to "What the curve said, and what came" and pick 2021. The curve had been 3.09 points too low. What did nobody know at the end of 2021?
3. Open **Credit** and go to "What a company pays". Press "Widest", which is November 2008. On a $100 million loan the company would pay about $6.8 million more a year than at today's average spread.

# Milestone 1: interview questions

Answer out loud before opening the notes.

1. What does an inverted yield curve tell you, and does it cause recessions?
2. Two-year yields rose 22 bp in the past month and ten-year yields rose 13 bp. What is that move called, and what might explain it?
3. A client asks whether to borrow with a floating-rate loan or a fixed-rate bond. How does the curve shape your answer?

<details><summary>What a strong answer includes</summary>

1. Short yields above long yields, usually because the market expects cuts. It is a signal and not a cause. The 2022–2024 inversion was long and no recession was recorded through November 2026.
2. A bear flattener. Markets may be pricing more Fed hikes, or cuts coming later. SOFR's 90-day average of 3.97% was below its latest 4.19%, which fits a Fed that has been raising rates.
3. Floating starts at SOFR plus a margin and rises if the Fed hikes. Fixed costs more certainty and often has call protection. Mention the forward curve as the breakeven, how much rate risk the cash flow can bear, hedging, and whether the company wants to repay early.

</details>
