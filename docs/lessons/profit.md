# Profit: what a trade was really paid for

Figures come from the Paper desk, with Treasury closes through December 24, 2026. The yields are real. The money is made up.

## Every desk asks why

At the end of the day a desk knows how much it made or lost. The next question is why, and the answer is called **P&L explain**, short for profit and loss explained. A trader who earns money from something they did not plan was lucky, and a good manager will ask about it.

## Four parts

Take one trade. On November 5, 2021 you think the 10-year yield will rise. You sell $1.08 million of the note short, so that each basis point is worth $1,000. A year later you have made $214,967.

| Part | What it is | Amount |
| --- | --- | ---: |
| Carry | Interest on what you own, less interest on what you owe | −$4,367 |
| Roll-down | The note gets shorter, so it moves to another point on the curve | −$3,910 |
| The yield moved | The move, times what a basis point is worth | +$252,981 |
| The bend | A price does not follow its yield in a straight line | −$29,737 |

The yield went from 1.45% to 4.17%. That is 272 bp, and at $1,000 each it would be $272,000. You got less for three reasons. Waiting cost money. The note got shorter, so each basis point was worth less by the end. And the bend, which is **convexity**, helps whoever owns the note and costs whoever is short.

## The money can come from somewhere else

On July 6, 2007 you think the gap between the 2-year and the 10-year will widen. It does, from 20 to 145 bp, and a year later you have made $97,714. It is easy to say that the gap paid for it. In fact $84,261 of it was carry.

You owned $5.3 million of the 2-year, bought with borrowed money. The Fed cut its rate, so the loan got cheaper month after month while the note kept paying its 4.99% coupon. The view was right, and most of the money came from another place. A good answer says both.

## Waiting has a price

Before a trade goes on, work out what it earns if nothing moves. For the trade of November 2021 that was −$4,875 over three months. The yield had to rise by 4.9 bp just to get back to zero, and that number is the trade's **breakeven**. A trade that pays you to wait can be early. A trade that costs you money has a clock on it.

Early is a common way to be right and still lose. The same bet on a wider gap, put on in July 2022, lost $60,332 in a year. The gap did open again, but only in September 2024.

## One good trade proves little

The trade of November 2021 was the best of all 1,037 weekly starts since 2006. The same bet made money from 41% of them, and the middle result was a loss of about $29,200. When someone shows you a chart of a trade that worked, ask what the same idea did in all the other weeks.

## The code

Open `analytics/paper.py` and read `sources`. It prices the note three times: at the start, on the first day's curve now that it is shorter, and at today's yield. The first step is the roll-down, and the second is the move with its bend. Carry is the coupon less the interest on the loan. `tests/test_paper.py` checks that the four of them add up to the profit for every kind of trade.

There is a second way to get the same number, and it is worth knowing. `scripts/check_paper.py` keeps a cash account: borrow 100, buy the note, pay the lender every day, take in each coupon, sell at the end and count the money. It agrees with the formulas on all of the roughly 30,000 trades that the site has saved.

## Try it

1. Open the **Paper desk** and press "A rough ride". The trade fell $68,101 from its high in nine days, and it still made money in the end. Would you have kept it?
2. Press "A crisis begins", then drag along the skyline to other weeks. Watch which bar under "What were you paid for?" is the longest.
3. Press "Put it in your book now", and write down one sentence on what would prove you wrong. Come back after the next close.

# Interview questions

1. Your trade made money. How do you know that you were right?
2. You think the 10-year yield will rise, but it takes a while. What does waiting cost you?
3. A 2s10s steepener starts with the same DV01 on both sides. Why does it need attention later?

<details><summary>What a strong answer includes</summary>

1. Split the profit into carry, roll-down, the move in yields and the bend. If the part you bet on made the money, you were right. If another part did, say so. A steepener from July 2007 made $97,714 in a year, and $84,261 of that was carry, because the loan behind the 2-year got cheaper.
2. You are short the note, so you owe its coupon, and you earn the overnight rate on the cash from the sale. When the curve slopes up you pay more than you earn. The note also rolls down to a lower yield, which helps its owner and not you. In November 2021 the two cost as much as 4.9 bp over three months. Give your size, that breakeven, and the yield at which you would get out.
3. The 2-year ages quickly. After a year it has about half of its DV01 left, while the 10-year has lost less than a tenth. What remains is mostly a bet that the 10-year yield rises. A desk adjusts the amounts as time passes, and each adjustment costs a little.

</details>
