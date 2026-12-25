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
