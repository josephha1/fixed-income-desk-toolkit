# Day 1: reading the Treasury curve

## Par yield

A par yield is the coupon a new bond would need for its price to be exactly 100. Treasury publishes one for each maturity every business day. On December 24, 2026 the 10-year par yield was 5.04%, so a new 10-year with a 5.04% coupon would be worth 100. If the market yield then rises, that fixed coupon looks less attractive and the bond's price falls below 100. On a desk, "tens are at 5.04" means this yield, and a corporate bond is quoted as a spread on top of it.

## Why the curve has a shape

Short yields mostly follow what investors expect the Fed to do. Long yields add inflation risk, government borrowing and extra pay for locking money up, called the term premium. That is why the curve usually slopes up. When investors expect rate cuts, short yields can sit above long ones, which is an inverted curve.

## 2s10s, and a real example

2s10s is the 10-year yield minus the 2-year yield, in basis points. On December 24 it was (5.04 − 4.85) × 100 = 19 bp.

A month earlier it was (4.91 − 4.63) × 100 = 28 bp. Both yields rose, but the 2-year rose more: 22 bp against 13 bp. The curve got flatter while yields went up, which traders call a **bear flattener**. "Bear" means bond prices fell, and "flattener" means the gap shrank.

## The code

Open `analytics/treasury.py` and find `slope_bp`. It subtracts the short yield from the long yield, then multiplies by 100 to turn percent into basis points.

Find `parse_curves` next. Treasury sends XML, a text format made of labelled tags, and this function turns each day into a Python dictionary. If a maturity is missing, it is left out and never guessed.

## Try it

1. Open **Rates**. Before clicking, predict whether 5s30s was higher or lower a month ago. Then choose "1 month ago".
2. Look at the candles. Each one is a maturity: it opens at the old yield and closes at the new one. Which maturity moved the most in a month?
3. In your own words, explain why the 2-year could rise more than the 10-year.
