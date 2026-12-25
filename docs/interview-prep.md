# Interview practice

Market numbers are from December 24, 2026, and the Deal lab and Bond lab figures use those yields. The site updates, so check it on the morning of an interview. Learn the reasoning and say it in your own words. If you recite these answers, it will show.

To practice out loud, open the **Trainer** on the site and choose "Interview". It asks the 48 questions from the lessons against a clock, and then shows you the points of a strong answer.

## Mock interview

### Rates

**1. Where is the curve, and what has it done lately?**

The 2-year is at 4.85% and the 10-year at 5.04%, so 2s10s is 19 basis points. Over the past month the 2-year rose 22 and the 10-year rose 13. That is a bear flattener. Two-year yields follow Fed expectations closely, so I would first ask whether the market is pricing more hikes. SOFR at 4.19% is above its 90-day average of 3.97%, which fits a Fed that has been raising rates.

**2. What does an inverted curve tell you?**

Short yields are above long ones, usually because investors expect rate cuts. It has often come before recessions, but the timing is poor. In weekly data, 2s10s got to minus 106 basis points in June 2023. The official recession series still showed no recession through November 2026. I would treat it as a warning that needs explaining.

**3. What is the difference between a par yield and a zero rate?**

A par yield is one blended rate for all of a bond's payments. A zero rate applies to one payment on one date. The 10-year par yield is 5.04% and my 10-year zero is 5.07%. The curve slopes up, and the early coupons pull the par yield down a little. I get zeros by bootstrapping: solve for the six-month discount factor, then use it to solve for one year, and carry on out to 30.

**4. What is the 5y5y forward, and is it a forecast?**

It is the five-year rate, five years from now, that today's curve implies. $100 grows to $127.15 in five years and $165.01 in ten. Going from one to the other takes 5.28% a year. I read it as a breakeven. It includes extra pay for holding long bonds, so I would not use it alone to predict rates. I also checked its record. In 192 months since 2011, the five-year rate that really came was within half a point of the forward only 8 times.

**5. The 10-year has risen 89 basis points in a year. Is that inflation?**

Mostly not. I split the yield into two parts. The inflation-protected 10-year yields 2.87%, up from 1.91%, which is 96 basis points. The gap between the two bonds is breakeven inflation, and it slipped from 2.24% to 2.17%. So lenders want more pay on top of inflation. The Fed raised rates in September and December, and that fits. Borrowing by the government or a bigger term premium could also be part of it, and I can't separate those with this data. The breakeven has its own risk premium, so I would not call it a pure forecast.

**6. Talk me through one of your charts.**

This is the 10-year yield, one candle a week. A filled candle means the yield ended the week higher, so the bond's price fell. The last one opened at 4.98% and closed at 5.04%. Zoom out and the whole of 2026 is one candle: it opened at 4.18%, got as high as 5.31% in October, and is at 5.04% now. Treasury publishes one yield a day, so these highs are the highest daily numbers and not intraday trades. The site says so next to the chart.

### Bonds

**7. Yields rise by one percentage point. What happens to your bond?**

My example is an 8-year bond with a 6.5% coupon, yielding 7.5% and priced at 94.06. Modified duration is 6.07. On $10 million of face value, duration says I lose about $571,000. Full repricing says about $551,000. Convexity explains the difference. The price line is curved, so the real loss is smaller than the straight-line estimate.

**8. How would you hedge it, and what risk is left?**

The position's DV01 is $5,714. A new 10-year Treasury has a DV01 of about $778 per million, so I would short about $7.3 million. That covers a small parallel move. I would still have the company's credit spread risk, and some curve risk because an 8-year bond and a 10-year Treasury can move by different amounts.

**9. What is the difference between a G-spread and a Z-spread?**

The G-spread subtracts one Treasury yield at the same maturity: 253 basis points here. The Z-spread is the constant amount added to every zero rate that gets back to the price: 254. They are close because the curve is fairly flat out to eight years. A steep curve or an unusual coupon would pull them apart. For a callable bond I would want an OAS, and this project does not calculate one.

**10. Your screen says a bond is 91 basis points cheap. Do you buy it?**

Not yet. The bond is made up, but the process is real. It pays 313 against a fitted 222 for its rating and maturity, after allowing for its sector. I would check for news, a likely downgrade, weak covenants and how easily it trades. Another bond on the screen looks 136 cheap, but its loan matures in 14 months and has not been refinanced. If I found no good reason for the gap, I would think about buying it against a richer bond with the same DV01.

### Leveraged finance

**11. Walk me through an LBO.**

A sponsor buys a company, mostly with debt, uses its cash flow to repay lenders, then sells it. In my sample the company earns $200 million of EBITDA and costs 10 times that. With fees and cash the total is about $2.11 billion. Debt is 5.5 times EBITDA, or $1.1 billion, and equity is about $1.01 billion. After five years at the same multiple, equity is worth about $2.18 billion. That is 2.15 times the money and a 16.5% IRR.

**12. Where does that return come from?**

The gain is about $1.16 billion. EBITDA growth adds $808 million and paying down debt adds $427 million. Fees take away about $72 million. The multiple adds nothing, because I sell at the price I paid. So most of the case rests on the growth plan, and that is the first thing I would challenge.

**13. What happens if you add more debt?**

Going from 5.5 to 7 times lifts the IRR from 16.5% to 19.1%. The lowest fixed charge cover drops from 1.51 to 1.19 times. The sponsor puts in less equity, and lenders lose much of their cushion. My model keeps spreads the same as debt rises. Real lenders would charge more, so the true gain in IRR would be smaller.

**14. What breaks first in your model?**

With rates 100 basis points higher, a miss of about 25% on EBITDA stops cash flow covering interest and scheduled payments. The revolver covenant breaks at about 36%, and the company runs out of cash at about 44%. The covenant matters because it gives lenders a say while there is still some cash left.

**15. Which hurts more, a weaker business or higher rates?**

A weaker business, by a long way. A 20% EBITDA miss every year cuts the IRR from 16.5% to 6.4%. Rates 200 basis points higher only cut it to 15.8%. Just the $700 million term loan floats, so the extra interest starts near $14 million a year. The EBITDA miss costs $43 million in year one, and it lowers the sale price as well.

**16. When would you advise a loan over a bond?**

I would start with how the company plans to use the money. A term loan can usually be repaid early at low cost, which suits a company that expects to pay down debt. Its rate floats: SOFR at 4.19% plus 350 is 7.69% today. A bond costs more to repay early, but the rate is fixed and there is usually no regular leverage test. If a rate rise would put interest cover under pressure, I would look at fixing some of the debt or hedging it.

### The project

**17. How do you know your numbers are right, and where is the model weak?**

Tests check bonds against hand calculations and small yield bumps, and the buyout balance sheet has to balance every year. For the charts there is a second route: a separate script downloads the official files again, rebuilds all 14,679 candles with its own code, and finds no difference. Another works out all 29,827 saved paper trades with a cash account in place of formulas, and finds none either. A review also rebuilt the buyout separately and compared the two. That review found a real bug: the floating rates used forwards of the wrong length. The tests had missed it because they used a flat curve. The IRR moved by about 0.02 points, and there is now a test for it. The main weak points are yearly steps, Treasury forwards standing in for SOFR, no call options, and made-up companies and bond spreads.

**18. How does the site stay up to date?**

There are two parts. A scheduled job on GitHub downloads the official data on weekdays, including after the Treasury close, works out the numbers again and saves them. While someone reads, the site also asks Treasury and the New York Fed for a newer number, and eight official offices for new headlines. If a source fails, the last good copy stays and keeps its date. The weak point is timing: Treasury posts once a day, so this is an end-of-day tool and not a trading screen.

## How to talk about the AI help

> "I directed this project and used AI to write much of the code. I used it to learn the finance, and I can explain the models, the numbers and what they leave out."

Only say the last part once it is true. A good test is to pick a page and explain it to a friend without notes. If someone asks about a line of code you do not know, say so, then show how you would trace it.

## Resume bullets

Use the ones you can defend. Each describes something in the repo.

- Directed the build, with AI assistance, of a fixed income website in Python and Next.js that covers Treasury curves, bond pricing, relative value and leveraged buyouts
- Developed bond analytics that bootstrap zero and forward curves from official Treasury yields and calculate duration, convexity, DV01, G-spreads and Z-spreads
- Modeled a five-year sample buyout with a cash sweep, revolver and springing covenant, and stress-tested EBITDA and interest rates to find the order in which limits break
- Charted 21 years of daily Treasury yields as candles, and checked every one with a second script that shares no code with the site
- Set up about 400 automated tests and scheduled jobs that update Treasury, SOFR and corporate credit data, and headlines from eight official offices

If you have room for one more line, name the limits: sample companies and bonds, for education.

## 60-second pitch

> I wanted to understand what a fixed income desk looks at each day, so I put together a website that does some of the same work on official data.
>
> It starts with the Treasury curve: where yields are, how they moved, and what the forwards imply. Then you can price a bond, see its DV01 and work out a hedge. The part I like most is a buyout model. You choose the debt, and it shows what goes wrong first when the business misses its plan.
>
> In my sample deal, a 20% miss on EBITDA takes the sponsor's return from about 16.5% to 6.4%. A two-point rise in rates barely moves it. I expected rates to matter more, and working out why taught me a lot.
>
> The companies are made up, because deal and bond data cost money. I used AI for much of the coding, and I spent my time on the finance and on checking the results. I'm happy to open it and take you through any number.

Change any sentence that is not true for you, especially the one about what you expected.

## LinkedIn post

> I've been working on a fixed income website to prepare for internship interviews.
>
> It pulls Treasury yields, SOFR, corporate credit data and headlines from official sources, and it updates by itself. You can chart 21 years of yields as candles, price a bond and hedge it, or build a buyout and see what breaks when earnings fall short.
>
> One result I keep going back to: in my sample deal, a 20% EBITDA miss cut the sponsor's IRR from 16.5% to 6.4%. Raising rates by 200 bp only cut it to 15.8%. Most of the debt risk was in the business, and only the term loan had a floating rate.
>
> The companies and corporate bonds are made up, since the real data needs a paid license. I directed the project and used AI for much of the code. One bug got past all the tests: the model used forward rates of the wrong length, and it only showed up in a separate review.
>
> The code and lesson notes are public. If you work in rates or leveraged finance, I'd like to hear what you would change.
>
> [link]

The repo is public now. Wait until the site is online too, then put its address where it says [link].
