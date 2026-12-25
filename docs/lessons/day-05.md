# Day 5: risk and spreads

## Duration, DV01 and convexity

**Modified duration** is the percentage price change for a 1% move in yield. The example bond's is 6.07, so a 1% rise costs about 6.07%.

**DV01** turns that into dollars for one basis point. On $10 million of face value it is **$5,714**. Traders talk in DV01 because it lets them compare a $5 million long bond with a $50 million short one.

**Convexity** is the bend in the price line. Duration alone overstates losses and understates gains, and convexity corrects both.

## G-spread and Z-spread

The **G-spread** is the bond's yield minus the Treasury yield at the same maturity: 253 bp here. The **Z-spread** is the constant amount you add to every zero rate so the discounted payments equal the price: 254 bp here. They are close because the curve is fairly flat. A steep curve pulls them apart.

An **OAS** goes further and removes the value of a call option. This toolkit does not calculate one, and many high yield bonds are callable, so treat its spreads on those with care.

## The code

Read `risk_measures` and `z_spread` in `analytics/bonds.py`.

## Try it

1. Open the **Bond lab**. Choose "A US Treasury", then "One payment in 30 years". On December 24, 2026 their durations were 7.78 and 29.21. Why is the second so much higher?
2. Choose "A company bond". Set "Yields change by" to 100, then to -100. The $10 million position loses $550,523 the first time and gains $593,508 the second time. Convexity explains the difference.
3. Go to "Take out the rate risk" and find how much of the 10-year Treasury to sell short. Which risk do you still have?

# Milestone 2: interview questions

1. Yields rise 50 bp. Roughly what happens to a bond with a duration of 6, and why is the true loss a little smaller?
2. You are long $10 million of a bond with a DV01 of $5,714. How do you hedge the rate risk with a 10-year Treasury, and what risk is left?
3. Two bonds yield 7.5%. One matures in 3 years and the other in 10. Which offers more credit spread today?

<details><summary>What a strong answer includes</summary>

1. A loss of about 3%. Convexity makes the actual loss slightly smaller.
2. Short enough Treasuries to have the same $5,714 DV01. You still own the credit spread risk, plus curve risk if the maturities differ.
3. Subtract the matching Treasury yield from each. With an upward sloping curve the 3-year has the larger spread, because its Treasury yields less. Add that spread per year of duration also matters.

</details>
