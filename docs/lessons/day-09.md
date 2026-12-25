# Day 9: cash flow and the sweep

EBITDA is not cash. In year 1 Northline earns $214 million of EBITDA. Taxes, capex, working capital and $94 million of interest leave **$53 million of free cash flow**. That is only 5% of the debt, which is thin and typical for a buyout.

## The cash sweep

The term loan requires 1% a year. After that, 75% of spare cash must also repay the loan. This is the **cash sweep**. Every dollar repaid cuts next year's interest, so free cash flow grows from $53 million to $123 million by year 5.

If cash runs short, the company draws its revolver. If that is full too, it has run out of money. The model shows this as a gap and never hides it.

## Avoiding a loop

Interest depends on debt, debt depends on cash flow, and cash flow depends on interest. Many spreadsheets go around this loop. This model charges interest on the opening balance, so there is no loop. It slightly overstates interest while debt falls.

## The code

Read `run_deal`. The tests check that the balance sheet balances every year, even in a severe stress.

## Try it

1. Open the **Deal lab**, choose "Cash flow" and press "Play the years". The debt falls from 5.5x to 2.5x EBITDA.
2. Set "Cash sweep" to 0. The debt now ends at 3.8x, although the company earns the same. Which row shows where the cash went?
3. Press "Start again" and choose "Sales fall short". The company repays debt every year, yet its leverage only goes from 5.5x to 5.2x. Why?

# Interview questions

1. Walk me from EBITDA to free cash flow.
2. What is a cash sweep, and who likes it?
3. Depreciation goes up by $10. What happens to the three financial statements?

<details><summary>What a strong answer includes</summary>

1. Start with EBITDA. Take away cash taxes, capex and any extra money tied up in working capital. Take away interest too, because lenders are paid before owners. What is left can repay debt. Give an example: Northline earns $214 million of EBITDA in year 1, and only $53 million is left.
2. It is a rule that part of the spare cash must repay the loan early. Lenders like it, because their risk shrinks every year. The owner cannot use that cash for a dividend or a new factory, but pays less interest and owes less at the sale. In the sample deal, debt falls to 2.5x EBITDA in five years with the sweep and to 3.8x without it.
3. Name your tax rate first, for example 25%. On the income statement, profit before tax falls by $10 and tax by $2.50, so net income falls by $7.50. On the cash flow statement you add the $10 back, because no cash was paid, so cash rises by $2.50. On the balance sheet, cash is up $2.50 and equipment is down $10, so assets fall by $7.50. Equity falls by the same $7.50, and both sides still match.

</details>
