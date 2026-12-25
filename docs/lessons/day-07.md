# Day 7: the morning brief

Open the **Morning brief**. Numbers use data up to December 24, 2026. The bonds and companies are made up.

## What a morning brief is for

A desk starts the day by agreeing on what changed. A good brief answers three questions in order: what moved, why it matters, and what could change the picture. A list of numbers does only the first.

Take the 2-year yield. It rose 22 bp in a month while the 10-year rose 13 bp. That is a **bear flattener**, and it fits a market that expects a higher Fed rate. For credit it means that companies with floating-rate loans may pay more. SOFR at 4.19% was already 21.9 bp above its 90-day average.

## A trade idea has four parts

An idea needs the trade, the reasoning, the risk, and **what would prove it wrong**. The last part matters most, because you decide it before you have money at stake.

The brief's first idea is a **steepener**: buy the 2-year, sell the 10-year, with the same DV01 on each side. The gap was 19 bp, against a middle reading of 86 bp since 2006. The trade is wrong if the gap falls under 14 bp, the lowest weekly reading of the past year. The risk is real, because the gap had already narrowed 9 bp over the month.

## Why every number is checked

A language model can write a smooth sentence around a wrong number. So the numbers are gathered first, as **facts** with a label, a date and a source. The writer must tie each number to a fact, like this:

    The 10-year yields [5.04%|y10].

The checker opens the fact `y10`, rounds it the same way, and compares. It also refuses numbers with no fact, wrong units, and "fell" where the number rose. If one number fails, the site keeps the version written by simple rules and says why.

The checker cannot judge meaning. "The 2-year yields 5.04%", tied to the 10-year fact, would pass. That is why you can point at any number on the page and read what it really is.

## The code

Read `check` in `analytics/number_check.py`, then `write_by_rules` in `analytics/brief.py`. The optional request to Claude is in `scripts/write_brief.py`. It runs only if the repository has a secret called `ANTHROPIC_API_KEY`, and each request costs money.

## Your turn

Write your own brief for today in three sentences: what moved, why it matters, and what could change the picture. Put one number in each. Then open the **Morning brief** and check your numbers against their sources.

# Milestone 3: interview questions

1. Tell me what happened in markets this week and why it matters for credit.
2. Pitch me a trade. What would prove you wrong?
3. A bond trades 90 bp wide of its peers. Is it cheap?

<details><summary>What a strong answer includes</summary>

1. Start with the move, then the reason, then the effect. Over the week to December 24, 2026 the 2-year rose 4 bp and the 10-year rose 5 bp, a parallel shift up. Fixed-rate bond prices fell, and new fixed-rate borrowing got a little more expensive. Corporate spreads were tight by history: 108.5 bp in November 2026, the 19th percentile since 1973. Tight spreads leave less cushion if growth slows. Say that the spread data is monthly and the yields are daily.
2. Give the trade, the size, the reasoning, the risk and the exit. For the steepener: equal DV01 on both legs, a gap of 19 bp against a middle reading of 86 bp, the risk that the flattening goes on, and an exit under 14 bp. Say that a return to the middle reading is a habit of the past and not a law.
3. Not yet. Compare it with bonds of the same rating, maturity and sector. Then look for the reason: weak earnings, a loan coming due, a small issue that rarely trades, or a call option. It is cheap only if the extra spread is more than the extra risk. In the sample, Selbourne Health is 90.7 bp wide with no bad news, while Vantry Networks is wider still and has a loan that matures in 14 months.

</details>
