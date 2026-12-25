# Day 4: pricing a bond

Open the **Bond lab**. Numbers use Treasury yields from December 24, 2026.

## Price is a sum of discounted payments

A bond is a list of payments. Its price is what those payments are worth today. The example bond pays a 6.5% coupon for eight years while the market wants 7.5%. Buyers will not pay $100 for a below-market coupon, so it trades at **94.06**. The $5.94 discount makes up for the lower coupon.

Price and yield always move in opposite directions. A trader hears "yields are up" and knows bond holders lost money.

## Clean and dirty

Between coupon dates the seller has earned part of the next coupon. The quoted **clean price** leaves that out. The buyer pays the **dirty price**, which adds it back. Without this split, a chart of the quoted price would drop on every coupon date for no real reason.

## The code

Read `price_from_yield` and `yield_from_price` in `analytics/bonds.py`. Going from yield to price is a direct sum. Going back has no neat formula, so the code tries yields and closes in on the answer.

## Try it

1. Set the yield equal to the coupon. The price becomes 100.
2. Raise maturity to 30 years and move the yield again. The price swings much more.

# Interview questions

1. How do you price a bond?
2. A bond has a 6.5% coupon and yields 7.5%. Does it trade above or below 100?
3. Yields rise by one percentage point. Who loses more, the owner of a 2-year or of a 30-year Treasury?

<details><summary>What a strong answer includes</summary>

1. List every payment: the coupons, and the face value at the end. Discount each one at the yield that the market asks for this risk and length. Add them up to get the dirty price. Take away the interest earned since the last coupon, and you have the clean price, which is the one that gets quoted.
2. Below 100, because its coupon is smaller than what the market asks for. The discount makes up for the lower coupon over the life of the bond. With eight years left, the price is about 94. If its yield were 6.5% too, it would be worth 100.
3. The owner of the 30-year, because most of its payments lie much further away. At the yields of December 24, 2026 the 30-year would lose about 13% and the 2-year about 2%. Duration puts a number on it: roughly the percentage a bond loses when its yield rises by one point.

</details>
