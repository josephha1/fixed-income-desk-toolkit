# Day 13: how to test and read this codebase

You do not need to know every line. You do need to find where a number comes from, and explain how you know it is right.

## Follow one number

Take the $5,714 DV01 on the Bond lab page.

1. `components/BondLab.tsx` prints `r.position_dv01`.
2. `usePython` in `lib/engine.ts` asks Python for `bond_lab`.
3. `analytics/engine.py` matches that name to a function.
4. `bond_lab` in `analytics/bonds.py` multiplies DV01 per 100 of face value by the size of the position.
5. `risk_measures` works out the DV01: 6.0747 × 94.0649 ÷ 10,000 = 0.05714.

A $10 million position is 100,000 lots of $100, so the answer is 0.05714 × 100,000 = $5,714.

Any number on the site can be traced this way. Start at the page, find the name, and search for it in `analytics/`.

## What a test is

A test is a small function that says what the answer must be. Run them all from the project folder:

```bash
python -m pytest
```

A dot is a pass and an F is a failure. To run one file, or one test:

```bash
python -m pytest tests/test_bonds.py
python -m pytest -k accrued
```

The tests here use four kinds of check.

| Kind | Example | Why it helps |
| --- | --- | --- |
| By hand | `test_one_year_bond_by_hand` | You can check it on paper |
| Known truth | `test_bond_is_worth_100_when_coupon_equals_yield` | Finance says it must hold |
| Two routes | `test_risk_measures_match_repricing` | A formula must agree with a small bump in yield |
| Nothing goes missing | `test_books_balance_every_year` | Money cannot appear or vanish |

## A real bug from this project

The Deal lab said its floating rates followed one-year Treasury forwards. The code asked for this:

    forward_rate(curve, year, year + 1)

The third input is the **length** of the period, not its end date. Year 3's rate should have covered the one year that starts two years from now. It covered three years.

Every test passed. The only test of that function used a flat curve, where forwards of every length are the same. The balance sheet still balanced too, because interest at the wrong rate adds up just as neatly.

A new test uses a sloped curve and checks each forward against two discount factors. It failed before the fix and passes now. Northline's IRR hardly moved: it was 16.53% and is now 16.55%. On a steeper curve the error would have been larger.

There are two lessons here. A test only covers the cases it contains, and an answer that looks sensible can still be wrong.

## Try it

1. In `analytics/bonds.py`, change `10_000` to `1_000` in the `dv01` line. Predict which tests will fail, then run them. Change it back.
2. Write a test that says a zero-coupon bond never has accrued interest on a coupon date.
3. Pick a number on the Deal lab page and follow it back to its formula. Say each step out loud.

# Interview questions

1. How do you know that a model is right?
2. Tell me about a mistake in your work.
3. What is the weakest part of this model?

<details><summary>What a strong answer includes</summary>

1. Check it against a case that you can solve by hand. Check what must always hold: a bond is worth 100 when its coupon equals its yield, and a balance sheet balances. Get the same number by a second route, such as moving the yield a little instead of using the formula. Then say what your checks do not cover.
2. Say in one sentence what was wrong. Explain why it stayed hidden: here every test passed, because the only test of that function used a flat curve. Say how much it mattered: the IRR moved from 16.53% to 16.55%. Finish with what you changed so that it cannot come back.
3. Name a real weakness, because every model has one. The Deal lab works in whole years, and a company can run out of cash in the middle of one. It also keeps every lender's margin the same when you add debt. Say which way that bends the answer: real lenders would charge more, so the return with a lot of debt looks a little too good.

</details>
