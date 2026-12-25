# Day 12: the credit memo

Open the **Deal lab** and choose the **Credit memo** tab. The companies are made up. SOFR and Treasury yields are real, from December 23 and 24, 2026.

## What a credit memo does

A credit memo is how a lender decides. It goes to a **credit committee**, which may never meet the company. It must say what the loan is, how it gets repaid, what could go wrong, and whether to lend.

The most useful line is often "what breaks first". For Northline Filtration, with rates 100 bp higher, cash flow stops covering interest and scheduled payments once EBITDA is 25.3% under plan. That tells the committee how much bad news the deal can take.

## Strengths and risks need numbers

"Leverage is high" is an opinion. "Debt is 6.25x EBITDA and our limit is 6.00x" can be checked. Each strength and risk in the memo carries a number from the model. The sentence disappears when the number no longer supports it.

## How the recommendation is made

Six tests each have a good level and a limit.

- Every test is good: **approve**.
- One or more sit between the two levels: **approve with conditions**, and the memo names the fix.
- Any test is past its limit: **decline**.

Northline passes all six. Quillmark Software gets conditions, because its debt is 6.25x EBITDA and its lowest interest cover is 1.99x against a target of 2.00x. These limits are teaching rules chosen for this site. A real committee also judges the management, the industry, the documents and the sponsor.

## The code

Read `scorecard` in `analytics/memo.py`. The `RULES` table at the top holds every limit, so you can change one and watch the decision change. `tests/test_memo.py` checks that the memo contains no number that is missing from the model.

## Your turn

Load Northline and raise the term loan in steps of 0.5x. At 4.0x the memo asks for conditions, and at 5.0x it declines. Which test fails first, and would you have picked the same one?

# Milestone 5: interview questions

1. Would you lend to this company? Take Northline Filtration.
2. EBITDA misses the plan by 20% and rates rise 100 bp. What happens, and what breaks first?
3. The deal falls just short of your limits. What could you ask for instead of declining?

<details><summary>What a strong answer includes</summary>

1. Start with the answer. Yes, on these numbers: debt is 5.50x EBITDA, year 1 interest cover is 2.27x, and debt falls to 2.53x by year 5. Then give the main risk: free cash flow is only 5.0% of debt in year 1, so $711 million is left to refinance. Finish with what would change your mind.
2. Nothing breaks in the model, but it is tight. The lowest fixed charge cover is 1.09x and the sponsor's return falls from 16.5% to 5.8%. The first limit to go is fixed charge cover, at a 25.3% miss. The covenant follows at 36.5%, before cash runs out at 43.9%.
3. Ask for less debt and more equity, which improves every ratio at once. Ask for a larger cash sweep, so that your risk shrinks faster. Ask for protection: more security, a tighter covenant, a rate hedge, or limits on dividends and new debt. A higher margin pays you more for the risk, but it takes cash from the company and lowers its cover.

</details>
