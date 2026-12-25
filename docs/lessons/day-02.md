# Day 2: how the curve moves

## Bull and bear, steepener and flattener

Two questions name almost any curve move.

1. **Did yields rise or fall?** Rising yields mean falling bond prices, so that is *bear*. Falling yields are *bull*.
2. **Did the 10-year minus 2-year gap widen or narrow?** Wider is a *steepener*. Narrower is a *flattener*.

| | Gap widens | Gap narrows |
| --- | --- | --- |
| **Yields rise** | Bear steepener: often inflation or borrowing worries | Bear flattener: often Fed hikes being priced in |
| **Yields fall** | Bull steepener: often Fed cuts being priced in | Bull flattener: often slower growth or a rush to long bonds |

The causes are typical, not guaranteed. The name describes what happened, and the trader still has to explain why.

## Real examples from the time machine

- **Covid crash, three months to March 20, 2020:** the 2-year fell 126 bp and the 10-year fell 100 bp. Yields fell and the short end fell more, so it was a bull steepener.
- **Deepest inversion, three months to June 30, 2023:** the 2-year rose 81 bp and the 10-year rose 33 bp. That bear flattener took 2s10s to −106 bp, the lowest weekly reading here.

## Does an inversion mean a recession?

The curve inverted in 2006, and a recession began in December 2007. It inverted again from July 2022 to August 2024, and as of November 2026 the [official series](https://fred.stlouisfed.org/series/USRECM) shows no recession. An inversion is a warning worth explaining, not a timer.

## Why a desk cares

A trader who expects a steepener does not simply buy bonds. They buy the 2-year and short the 10-year, sized so that a parallel move in yields makes or loses almost nothing. Then only the gap matters. The sizing uses DV01, which we build on Day 5.

## The code

Open `analytics/curve_moves.py` and read `describe_move`. It measures both changes in basis points, subtracts one from the other, then picks the name. Changes under 3 bp are called noise, because Treasury rounds each yield to 1 bp.

`tests/test_curve_moves.py` has one made-up example of every move. Change a number and see which test breaks.

## Try it

1. Open the **Trainer**, choose "Name the move", and get at least eight of the ten right.
2. In the **Time machine**, press "Explore this week", then find a bull flattener with the slider alone.
3. Say out loud, in under 30 seconds, what the curve did in the past month.

# Interview questions

1. The Fed surprises the market with a rate cut. What happens to the curve?
2. You think the curve will steepen. How do you trade it?
3. What does the Fed control, and what does it not?

<details><summary>What a strong answer includes</summary>

1. Short yields fall the most, because they follow the Fed's rate closely. Long yields fall less, and can even rise if investors start to worry about inflation. When both fall and the gap widens, that is a bull steepener. A cut that everyone expected moves little, because it is already in the price.
2. Buy the 2-year and short the 10-year. Give both legs the same DV01, so that a parallel move makes or loses almost nothing. That takes about four times as many dollars of the 2-year, because each of them carries less risk. Say what would prove you wrong: name the gap at which you get out.
3. It sets the range for overnight rates, so it has a firm grip on the short end. Longer yields come from buyers and sellers, who think about future Fed moves, inflation, growth and government borrowing. The Fed can lean on them by buying or selling bonds and by saying what it plans. The 10-year can even rise while the Fed cuts: from September 2024 to January 2025 the Fed cut by a full point, and the 10-year rose by more than one.

</details>
