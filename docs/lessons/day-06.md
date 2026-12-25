# Day 6: relative value

Open the **Relative value** page. Treasury yields are real. The 70 bonds and companies are made up, because real bond prices need a paid license.

## Rich and cheap

Bonds with the same rating and maturity should pay similar spreads. We draw a curve through each rating. A bond above it pays extra, so it is **cheap**. A bond below it is **rich**.

Selbourne Health pays 313 bp, and the model's fair spread is 222 bp. That is 91 bp cheap, and there is no bad news. Compare Vantry Networks: it is 136 bp cheap, but its loan matures in 14 months and has not been refinanced. The market has a reason there. **The screen finds questions, and credit work answers them.**

## The pair trade

Buying a cheap bond outright is also a bet on interest rates. Shorting a rich bond with the same DV01 removes most of that. If yields rise everywhere, the short makes about what the long loses. The profit then depends on the gap closing. Borrowing costs and bid-offer spreads can eat a small gap.

## The code

Read `screen` in `analytics/relative_value.py`. Each bond is measured against a curve fitted without it. Otherwise a strange bond pulls the line towards itself and hides.

## Your turn

Pick one cheap bond from the table. Say in three sentences why you would buy it, what you would short against it, and what would prove you wrong.
