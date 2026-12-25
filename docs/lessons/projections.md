# Projections: what is priced in, and what is not known

Figures use the Treasury curve of December 24, 2026, and the Fed projections of December 9, 2026.

## The implied curve

Two ways to invest for two years: buy the 2-year, or buy the 1-year and reinvest. The **forward rate** makes them pay the same. Do this for every maturity and you get a whole future curve. One year ahead, it puts the 10-year at 5.12%, against 5.04% today.

That is a **breakeven**. If the 10-year ends below 5.12%, owning it beat holding cash. Forwards also contain a **term premium**, extra pay for the risk of a longer bond, so they are not a clean reading of what investors expect.

## The Fed's projections

Each official writes down a rate for the end of each year. The **median** is the middle one. The **central tendency** drops the three highest and three lowest. The median for the end of 2027 is 4.6%. The matching 3-month Treasury rate implied by the curve is 4.91%. Part of that gap was there at the start: the 3-month Treasury already paid 34 bp more than the middle of the Fed's range.

## The range

A **block bootstrap** cuts the past into 13-week pieces and joins them into possible futures. Whole pieces keep the way yields trend from week to week. A year is four pieces in a row, and the site counts every combination instead of drawing some at random, so the answer never depends on luck. Eight in ten futures leave the 10-year between 3.92% and 6.15% in a year.

The page draws each range as a hatched candle: the body holds the middle half of futures, and the thin line holds eight in ten. They are not real prices.

A **back-test** asks whether that band deserves its name. Run on past dates since 2009, with only the data known then, it held the 10-year 85% of the time at one year. For the 2-year at two years it held only 70%, because the Fed moved further than the past suggested. The start dates overlap, so two-year results are worth only about 9 separate tests.

## Recession odds

The New York Fed's model uses one input, the 10-year minus the 3-month. Its reading for November 2027 is 15.7%. It reached 71% for May 2024, after the 2022 inversion, and the NBER has dated no recession since 2020.

## Total return

- **Carry:** coupon income while you wait.
- **Roll-down:** the bond gets shorter and is priced off a different point on the curve.
- **Price change:** what yields and spreads do to the price.

If yields rise 50 bp over a year, the 10-year earns 5.10% carry and 0.27% roll-down, and loses 3.52% on price. The total is 1.85%. Its yield could rise 77 bp before the return reached zero, but only 8 bp before Treasury bills would have been better.

## Try it

1. Open **Projections** and set the first "How far ahead" to 3 years. On December 24, 2026 the 10-year went to 5.33% and the 2-year hardly moved. Does that make the curve steeper or flatter?
2. Go to "What if you are right?" and press "Yields up 1 point". The 2-year still returns 4.03%, and the 30-year loses 7.61%. Which one would you own if you expect higher yields?
3. Press "Nothing changes". Which bond earns the most now, and which risk does it pay you for?

# Interview questions

1. The curve implies higher yields in a year. Does the market expect yields to rise?
2. Why can a 2-year Treasury survive a bigger rise in yields than a 30-year?
3. Your 80% band held the real yield 70% of the time. What does that tell you?

<details><summary>What a strong answer includes</summary>

1. Not necessarily. A forward is a breakeven, the yield at which two routes pay the same. It mixes what investors expect with the extra pay they want for owning longer bonds, the term premium. When the curve slopes up, forwards are above today's yields even if nobody expects a change.
2. Its duration is short, so the same rise costs much less of its price. Its interest makes up for more of that loss. After a year it has only one year left, which shrinks the risk further. Over one year, the 2-year can take a rise of 537 bp before it loses money, and the 30-year only 39 bp.
3. The band was too narrow, so real risk was larger than the model said. An 80% band should miss two times in ten, and this one missed three. The tests overlap, so the 70% is itself uncertain. Widen the band, and say that the future can still fall outside it.

</details>
