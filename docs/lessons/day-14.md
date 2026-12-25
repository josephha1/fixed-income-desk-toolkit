# Day 14: candles, inflation and old predictions

Numbers are from December 24, 2026 unless a date is given.

## How to read a candle

Open the **Chart desk**. One candle squeezes a week, or a longer period, into a single shape.

- The **body** runs from where the period began to where it ended.
- The **thin line** reaches the highest and the lowest daily number.
- On this site a **filled** body means the number rose. A **hollow** one means it fell.

Take 2026 as one candle of the 10-year yield. It opened at 4.18%, fell to 3.97% in February, climbed to 5.31% on October 5, and stood at 5.04% on December 24. The body says that yields rose 86 bp over the year. The thin line above it says that they had been 27 bp higher still.

Be careful with what is being drawn. A filled candle of a *yield* is bad news for someone who owns the bond, because the price fell. On a chart of share prices it is the other way round.

Treasury publishes one yield a day for each maturity, and one number has no high or low. So this site draws no daily candles. The shortest candle covers a week, and its high is the highest daily number, not the highest trade.

## Was it inflation?

The 10-year yield rose from 4.15% to 5.04% in a year, which is 89 bp. A quick answer would be "inflation". The data says otherwise.

Treasury also sells bonds whose payments grow with consumer prices, called **TIPS**. Their yield is a **real yield**: what you earn on top of inflation. The 10-year real yield rose from 1.91% to 2.87%, which is 96 bp.

The gap between the two is the **breakeven inflation rate**. If inflation averages exactly that much, both bonds pay the same. It slipped from 2.24% to 2.17%. So lenders did not ask for more because they feared inflation. They asked for more on top of it. The Fed raised rates in September and December 2026, which fits. Heavy government borrowing and a larger term premium could have played a part too, and these numbers cannot tell the reasons apart.

The breakeven is not a clean forecast either. It includes some extra pay for the risk that inflation surprises, and TIPS are harder to trade than ordinary Treasuries.

## How wrong were the forwards?

Day 3 said that forwards are poor forecasts. The **Curve lab** now tests it. For the end of each month since January 2011, it takes the five-year rate that really came, and the one that the curve had implied five years earlier.

In 192 months the curve came within half a point 8 times. It was too high 136 times. The average miss was 2.24 percentage points.

It missed in both directions. At the end of 2016 the curve implied 3.04% for the end of 2021, and 1.27% came. At the end of 2020 it implied 1.53% for the end of 2025, and 3.74% came. That is why a desk treats a forward as a price you can lock in today, and not as a prediction.

## The code

- `candles` in `analytics/candles.py` makes every candle. The open is the last number *before* the period began, so the body of a weekly candle is exactly the change over that week.
- `breakeven` in `analytics/treasury.py` subtracts the real yield from the ordinary one.
- `said_and_came` in `analytics/forward_history.py` lines up each old forward with what followed.

Then run a check that shares no code with the site:

```bash
python -m scripts.check_candles
```

It downloads the official files again, rebuilds all of the roughly 14,700 candles in its own way, and prints any difference. When two separate routes give the same answer, a mistake would have to be in both of them. `python -m scripts.check_paper` does the same for every trade on the Paper desk.

## Try it

1. Open the **Chart desk**, choose the 10-year yield and let one candle be a month. Find the longest hollow candle. Then read what [the Fed announced that month](https://www.federalreserve.gov/newsevents/pressreleases/monetary20081125b.htm).
2. Open the **Trainer** and play "Read the candle".
3. Open **News** and pick a story. Then find the candle for that week. The headline tells you what happened, and the candle tells you how much the market cared.
4. Go back to the **Trainer** and choose "Interview". It asks the questions of the whole course, one at a time. Answer out loud, then return to the lesson behind any point you missed.

# Milestone 6: interview questions

1. The 10-year yield rose 89 bp in a year. Was the market worried about inflation?
2. A weekly candle of the 10-year has a short body and a long line above it. What happened?
3. If forwards are such poor forecasts, why does a desk still use them?

<details><summary>What a strong answer includes</summary>

1. Split it into two parts. The real yield rose 96 bp and breakeven inflation fell 7 bp, so the rise was pay on top of inflation. Two Fed rate rises fit that. Add that the breakeven also contains a risk premium, so it is not a pure forecast.
2. Yields rose well above where they began, then came back before the week ended. Someone who bought at the high in yield, which is the low in price, is already ahead. Say that these are daily closes, so the true high may have been higher.
3. A forward is the rate that makes two routes pay the same, so it can be locked in today. It is the bar that your own view has to beat. In 192 months since 2011, the 5y5y came within half a point only 8 times, so nobody should read it as a prediction.

</details>
