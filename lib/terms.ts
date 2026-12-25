// Desk words in plain English. `short` is for anyone, and `desk` is for the trading floor.
// Every `value` comes from data/figures.json, which scripts/figures.py works out again each day.
// The numbers in the examples are small and fixed, so you can check them by hand.
import F from "@/data/figures.json";
import { formatBp, formatDate, formatYield } from "./format";

export type Term = {
  id: string; term: string; short: string; desk: string;
  example?: string;
  /** The page of this site that shows it. */
  page?: string;
  /** Today's number, and what it is the number of. */
  value?: string; of?: string;
  /** Ids of related words. */
  also?: string[];
};

const close = formatDate(F.date);
const level = (bp: number) => formatBp(Math.round(bp)).replace("+", "");
const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const slope = `change in 2s10s since ${formatDate(F.slope_since)}. The curve got ${F.slope_change > 0 ? "steeper" : F.slope_change < 0 ? "flatter" : "neither steeper nor flatter"}`;
const sample = "in the Deal lab's opening example, a made-up company";

export const TERMS: Term[] = [
  {
    id: "2s10s", term: "2s10s", page: "/rates",
    short: "The 10-year Treasury yield minus the 2-year yield, a quick measure of how steep the yield curve is.",
    desk: "Said \"twos tens\" and quoted in basis points. A trader who expects it to grow buys the 2-year and sells the 10-year with the same DV01.",
    example: "If the 2-year yields 4.00% and the 10-year 4.50%, 2s10s is 50 basis points.",
    value: formatBp(F.slope), of: `2s10s, ${close}`, also: ["yield-curve", "steepener", "flattener", "inversion"],
  },
  {
    id: "accrued-interest", term: "Accrued interest", page: "/bond-lab",
    short: "The interest a bond has earned since its last payment but has not paid out yet.",
    desk: "The buyer pays it to the seller and gets it back in the next coupon. Treasuries count the actual days, and most US corporate bonds count months of 30 days in a year of 360.",
    example: "A 6% bond pays 3.00 per 100 every half-year, so a third of the way in it has accrued 1.00.",
    also: ["clean-price", "coupon"],
  },
  {
    id: "basis-point", term: "Basis point", page: "/rates",
    short: "One hundredth of one percentage point, so 100 of them make 1%.",
    desk: "Written bp and said \"bip\". Desks quote yield moves and spreads this way because \"up 1%\" is unclear: it could mean one percentage point, or one percent of the yield.",
    example: "A yield that goes from 4.50% to 4.75% has risen by 25 basis points.",
    value: formatBp(F.ten_change), of: `change in the 10-year Treasury yield on ${close}`, also: ["yield", "spread", "dv01"],
  },
  {
    id: "bid-and-ask", term: "Bid and ask",
    short: "The bid is the price a dealer pays to buy from you, and the ask is the price it charges to sell to you.",
    desk: "The gap is what it costs to trade right away. It widens when a bond trades rarely or the market is nervous. Quoted in yield, the bid is the higher number, because a higher yield means a lower price.",
    example: "At 99.50 bid and 99.75 ask, buying $1,000 of face value and selling it straight back costs $2.50.",
    also: ["dealer", "on-the-run", "price"],
  },
  {
    id: "bond", term: "Bond", page: "/bond-lab",
    short: "A loan cut into pieces that people can buy and sell: the borrower pays interest and returns the money on a set date.",
    desk: "The issuer owes the coupons and then the face value at maturity. The price is what investors will pay today for that list of payments.",
    example: "$1,000 of a 3-year bond with a 5% coupon pays $25 six times, and then your $1,000 back.",
    also: ["coupon", "par", "yield", "treasury"],
  },
  {
    id: "breakeven", term: "Breakeven inflation", page: "/rates",
    short: "The inflation rate at which an ordinary Treasury and an inflation-protected one would pay you the same.",
    desk: "It is the ordinary yield minus the real yield on TIPS of the same maturity. It is close to the inflation investors expect, but it also holds a premium for inflation risk and a discount because TIPS are harder to trade.",
    example: "5.00% on the ordinary note and 2.80% on TIPS give a breakeven of 2.20% a year.",
    value: formatYield(F.breakeven), of: `a year over the next 10 years, ${close}`, also: ["tips", "real-yield"],
  },
  {
    id: "butterfly", term: "Butterfly", page: "/paper-desk",
    short: "A bet on the middle of the yield curve against its two ends, such as the 5-year against the 2-year and the 10-year.",
    desk: "The ends are the wings. Each one gets half of the middle's DV01, so a move of the whole curve by the same amount cancels out. Here 2s5s10s is the 5-year yield minus the average of the other two. Many desks quote twice that number.",
    example: "With yields of 4.00%, 4.10% and 4.40%, the middle is 10 basis points below the average of the ends, 4.20%.",
    value: formatBp(F.butterfly), of: `2s5s10s, ${close}`, also: ["2s10s", "yield-curve", "dv01"],
  },
  {
    id: "candle", term: "Candle", page: "/charts",
    short: "A mark on a chart that shows where a number started and ended, and how high and low it went in between.",
    desk: "The body runs from open to close and the wick from high to low. Treasury publishes one yield a day, so here a week's wick reaches the highest and lowest daily closes, never a trade during the day.",
    example: "A week that opens at 4.50%, touches 4.62% and closes at 4.55% has a body of 5 basis points.",
    value: `${F.week_open.toFixed(2)}% to ${F.week_close.toFixed(2)}%`, of: `open and close of the 10-year yield, week to ${formatDate(F.week_end)}`, also: ["yield", "basis-point"],
  },
  {
    id: "carry", term: "Carry", page: "/relative-value",
    short: "What you earn from simply holding a bond while nothing else changes.",
    desk: "On a position bought with borrowed money, it is the interest earned less the cost of the borrowing, usually the repo rate. It is negative when overnight rates are above the bond's yield.",
    example: "A bond that yields 5.00% and is financed at 4.20% carries 0.80% a year.",
    value: `${F.carry < 0 ? "−" : ""}${Math.abs(F.carry).toFixed(2)}%`, of: `a year: the 10-year Treasury yield on ${close} less SOFR on ${formatDate(F.sofr_date)}`, also: ["roll-down", "repo", "sofr"],
  },
  {
    id: "clean-price", term: "Clean and dirty price", page: "/bond-lab",
    short: "The clean price is the one you see quoted, and the dirty price is what you pay: it adds the interest built up since the last payment.",
    desk: "Dirty equals clean plus accrued interest. Quoting it clean keeps the price from dropping on every coupon date, when nothing about the bond has changed.",
    example: "Halfway between payments a 6% bond has earned 1.50, so a clean price of 99.00 costs you 100.50.",
    also: ["accrued-interest", "price"],
  },
  {
    id: "convexity", term: "Convexity", page: "/bond-lab",
    short: "The bend in the link between price and yield: an ordinary bond gains more when yields fall than it loses when they rise by the same amount.",
    desk: "Duration is a straight-line estimate. Convexity corrects it by half the convexity times the yield change squared. A bond that can be repaid early can have negative convexity.",
    example: "A 10-year bond with a 5% coupon, priced at 100, gains 17.2 if its yield drops to 3% and loses 14.2 if it climbs to 7%.",
    value: F.convexity.toFixed(1), of: `convexity of a new 10-year Treasury at the ${close} yield`, also: ["duration", "dv01"],
  },
  {
    id: "coupon", term: "Coupon", page: "/money",
    short: "The interest a bond pays each year, as a percentage of its face value.",
    desk: "Treasury notes and most US corporate bonds pay half of it every six months. It is fixed when the bond is sold, so it does not change when market yields do.",
    example: "A 6% coupon on $1,000 of face value pays $30 every six months.",
    value: `$${F.half_year_payment.toFixed(2)}`, of: `every six months on $1,000 of a new 10-year note at the ${close} yield`, also: ["par", "yield", "bond"],
  },
  {
    id: "covenant", term: "Covenant", page: "/deal-lab",
    short: "A promise in a loan contract that limits what the borrower may do.",
    desk: "A maintenance covenant is tested on a schedule, usually every quarter, such as debt below a set multiple of EBITDA. An incurrence covenant is tested only when the company acts, for example when it wants to borrow more.",
    example: "With a limit of 6.0x and EBITDA of $100 million, the tested debt must stay at or below $600 million.",
    also: ["term-loan-b", "leverage", "default"],
  },
  {
    id: "credit-rating", term: "Credit rating", page: "/relative-value",
    short: "A grade from an agency for how likely a borrower is to pay everything back on time.",
    desk: "S&P and Fitch run from AAA down to D, and Moody's from Aaa down to C. A plus, a minus or a number marks the steps in between, called notches.",
    also: ["investment-grade", "high-yield", "default"],
  },
  {
    id: "dealer", term: "Dealer",
    short: "A firm that stands ready to buy and sell bonds with its own money.",
    desk: "It quotes a bid and an ask, earns the gap, and carries the risk of what it holds. Primary dealers are the firms that trade with the New York Fed and are expected to bid at every Treasury auction.",
    also: ["bid-and-ask", "repo", "hedge"],
  },
  {
    id: "default", term: "Default", page: "/credit",
    short: "When a borrower breaks its promise to lenders, most often by missing a payment.",
    desk: "Expected loss is the chance of default times the share of the money that is not recovered. A spread has to cover that loss, plus the risk that things turn out worse than expected.",
    example: "A 3% chance of default with 40 cents recovered on the dollar is an expected loss of 1.8%.",
    also: ["spread", "credit-rating", "covenant"],
  },
  {
    id: "duration", term: "Duration", page: "/bond-lab",
    short: "How strongly a bond's price reacts to yields: a duration of 7 means a price about 7% lower if yields rise by one percentage point.",
    desk: "That figure is modified duration. Macaulay duration is the average wait for the payments in years, weighted by what each is worth today. For a bond that pays twice a year, modified is Macaulay divided by one plus half the yield.",
    example: "With a duration of 7, a yield that rises by 0.25 points takes about 1.75% off the price.",
    value: F.duration.toFixed(2), of: `modified duration of a new 10-year Treasury at the ${close} yield`, also: ["dv01", "convexity", "yield"],
  },
  {
    id: "dv01", term: "DV01", page: "/bond-lab",
    short: "How many dollars a bond loses when its yield rises by one basis point, or gains when it falls by one.",
    desk: "Short for dollar value of an 01. It is modified duration times market value times 0.0001. Desks size and hedge with it, because $1 million of 2-year notes and $1 million of 30-year bonds carry very different risk.",
    example: "$1 million of bonds at a price of 100 with a duration of 8 has a DV01 of $800.",
    value: `$${Math.round(F.dv01_per_million).toLocaleString("en-US")}`, of: `for $1 million of a new 10-year Treasury, ${close}`, also: ["duration", "basis-point", "hedge"],
  },
  {
    id: "ebitda", term: "EBITDA", page: "/deal-lab",
    short: "A company's profit before interest, tax and the wear on what it owns, used as a rough measure of the cash it makes.",
    desk: "Earnings before interest, taxes, depreciation and amortization. It leaves out investment in equipment and working capital, so it is not cash flow. Lenders check the add-backs that make it look larger.",
    example: "Sales of $1,000 million less $800 million of operating costs, not counting depreciation, leave EBITDA of $200 million.",
    value: `$${Math.round(F.ebitda)} million`, of: `starting EBITDA ${sample}`, also: ["leverage", "lbo", "covenant"],
  },
  {
    id: "fed-funds", term: "Fed funds rate", page: "/projections",
    short: "The rate banks charge each other for overnight loans, which the Federal Reserve steers.",
    desk: "The Fed sets a target range at eight scheduled meetings a year. These loans have no collateral, unlike the repo loans behind SOFR.",
    value: `${F.fed_low.toFixed(2)}% to ${F.fed_high.toFixed(2)}%`, of: `the Fed's target range on ${formatDate(F.sofr_date)}`, also: ["sofr", "repo", "forward-rate"],
  },
  {
    id: "flattener", term: "Flattener", page: "/trainer",
    short: "A move that narrows the gap between long-term and short-term yields, so the curve gets flatter.",
    desk: "In a bear flattener yields rise and short ones rise more, which often happens when investors expect the Fed to raise rates. In a bull flattener yields fall and long ones fall more. It is also the name of the trade that gains from the move.",
    example: "The 2-year rises by 20 basis points and the 10-year by 5. The gap shrinks by 15: a bear flattener.",
    value: formatBp(F.slope_change), of: slope, also: ["steepener", "2s10s", "inversion"],
  },
  {
    id: "forward-rate", term: "Forward rate", page: "/curve-lab",
    short: "The rate that today's market sets for a loan that starts on a later date.",
    desk: "Two zero rates pin it down: lending for five years and then for five more has to match lending for ten, or someone could make money without risk. It is not a pure forecast, because it also holds a term premium.",
    example: "If one year pays 4% and two years pay 5% a year, the second year on its own pays about 6.01%.",
    value: formatYield(F.forward), of: `the five-year rate that starts in five years, or 5y5y, ${close}`, also: ["zero-rate", "term-premium", "yield-curve"],
  },
  {
    id: "g-spread", term: "G-spread", page: "/bond-lab",
    short: "A bond's yield minus the yield of a government bond with the same time left.",
    desk: "The Treasury yield is read off the curve between two published maturities. It compares one yield with one point on the curve, so it misses the shape of the curve on the way there.",
    example: "A 6-year bond yields 6.20% and the Treasury curve reads 4.90% at 6 years. The G-spread is 130 basis points.",
    value: level(F.g_spread), of: "for the Bond lab's opening example, a made-up bond", also: ["z-spread", "spread", "oas"],
  },
  {
    id: "hedge", term: "Hedge", page: "/bond-lab",
    short: "A second position that gains when the first one loses.",
    desk: "To take rate risk out of a corporate bond, sell Treasuries short with the same DV01. The risk that the company's spread widens stays, and so does the risk that the curve changes shape.",
    example: "Bonds that lose $5,000 a basis point are hedged by a short position that gains $5,000 a basis point.",
    value: `$${F.hedge_millions.toFixed(1)} million`, of: "of 10-year Treasuries to sell short against $10 million of the Bond lab's opening example", also: ["dv01", "relative-value", "dealer"],
  },
  {
    id: "high-yield", term: "High yield", page: "/credit",
    short: "Bonds from riskier companies, which have to pay more interest to find lenders.",
    desk: "Rated BB+ or lower by S&P and Fitch, or Ba1 or lower by Moody's. Also called junk bonds. Their prices follow the health of the company more than Treasury yields.",
    value: F.distress_hy.toFixed(2), of: `New York Fed distress index for high yield bonds on ${formatDate(F.distress_date)}. It runs from 0 to 1, and higher means more stress`, also: ["investment-grade", "credit-rating", "leveraged-loan"],
  },
  {
    id: "inversion", term: "Inversion", page: "/time-machine",
    short: "When short loans pay more than long ones, the reverse of the usual order.",
    desk: "It usually means investors expect the Fed to cut rates. It has often come before a recession, but the wait has been long and uneven, so it is a warning and not a clock.",
    example: "A 2-year yield of 4.80% and a 10-year yield of 4.30% put 2s10s at −50 basis points.",
    value: `${F.inverted} of ${F.weeks.toLocaleString("en-US")}`, of: `week-end closes since ${month(F.weeks_from)} had the 2-year yield above the 10-year`, also: ["2s10s", "yield-curve", "flattener"],
  },
  {
    id: "investment-grade", term: "Investment grade", page: "/credit",
    short: "Bonds from borrowers that the rating agencies see as fairly safe.",
    desk: "Rated BBB− or higher by S&P and Fitch, or Baa3 or higher by Moody's. Many funds may hold little or nothing below that line, so a cut to high yield can force them to sell.",
    value: F.distress_ig.toFixed(2), of: `New York Fed distress index for investment grade bonds on ${formatDate(F.distress_date)}. It runs from 0 to 1, and higher means more stress`, also: ["high-yield", "credit-rating", "spread"],
  },
  {
    id: "irr", term: "IRR", page: "/deal-lab",
    short: "The yearly growth rate an investment works out to, counting when the money went in and when it came out.",
    desk: "The internal rate of return is the discount rate that makes the present value of all the cash flows zero. A quick sale flatters it, so desks read it next to MOIC.",
    example: "Put in $100 and get $200 back five years later. That is 14.9% a year.",
    value: `${F.irr.toFixed(1)}%`, of: `a year if sold after ${F.hold} years, ${sample}`, also: ["moic", "lbo"],
  },
  {
    id: "lbo", term: "LBO", page: "/deal-lab",
    short: "Buying a company largely with borrowed money, which the company itself then has to pay back.",
    desk: "A leveraged buyout makes money in three ways: EBITDA grows, debt is paid down, or the company is sold for a higher multiple. The debt makes both gains and losses larger for the owner.",
    example: "Pay $1,000 with $600 of debt and sell for $1,200. The owner's $400 becomes $600, a gain of 50% on a rise of 20%, before interest.",
    also: ["leverage", "irr", "moic", "term-loan-b"],
  },
  {
    id: "leverage", term: "Leverage", page: "/deal-lab",
    short: "How much a company owes compared with what it earns.",
    desk: "Lenders quote it as debt divided by EBITDA. More of it lifts the owner's return when things go well, and leaves less room when they do not.",
    example: "$600 million of debt on $120 million of EBITDA is 5.0x.",
    value: `${F.leverage.toFixed(1)}x`, of: `debt to EBITDA at the start ${sample}`, also: ["ebitda", "covenant", "leveraged-loan"],
  },
  {
    id: "leveraged-loan", term: "Leveraged loan", page: "/deal-lab",
    short: "A loan to a company that already owes a lot compared with what it earns.",
    desk: "It is usually first in line for repayment, secured on the company's assets, and floating: SOFR plus a spread. Banks arrange it and sell most of it to loan funds and CLOs, which are funds that pool loans.",
    example: "With SOFR at 4.00%, a loan at SOFR plus 350 basis points costs 7.50% a year.",
    value: formatYield(F.loan_rate), of: `SOFR plus ${F.loan_spread} basis points, the loan ${sample}`, also: ["term-loan-b", "sofr", "high-yield"],
  },
  {
    id: "maturity", term: "Maturity", page: "/rates",
    short: "The date a bond ends and the borrower pays back the face value.",
    desk: "Desks also use it for the time left until then. A 10-year note bought three years ago has seven years to maturity, and it trades like other seven-year notes.",
    also: ["par", "yield-curve", "roll-down"],
  },
  {
    id: "moic", term: "MOIC", page: "/deal-lab",
    short: "How many times over an investor gets the money back.",
    desk: "Multiple of invested capital: all the cash that came back divided by the cash that went in. It ignores time, so 2.0x after three years and 2.0x after ten look the same.",
    example: "$250 back on $100 is 2.5x.",
    value: `${F.moic.toFixed(2)}x`, of: `if sold after ${F.hold} years, ${sample}`, also: ["irr", "lbo"],
  },
  {
    id: "oas", term: "OAS",
    short: "The extra yield on a bond after taking out the value of any right to repay it early.",
    desk: "Option-adjusted spread. A model prices that right over many possible paths for rates. For a bond the company can call, OAS is below the Z-spread, because part of the spread only pays you for the call.",
    example: "A Z-spread of 200 basis points with a call worth 45 leaves an OAS of 155.",
    also: ["z-spread", "g-spread", "convexity"],
  },
  {
    id: "on-the-run", term: "On the run",
    short: "The newest Treasury of each length, and the one people trade most.",
    desk: "Older ones are off the run. Because the newest is the easiest to trade and to borrow against, it often yields a little less. Treasury builds its daily curve from quotes on these issues.",
    also: ["treasury", "bid-and-ask", "yield-curve"],
  },
  {
    id: "par", term: "Par", page: "/bond-lab",
    short: "The face value of a bond: the amount the borrower pays back at the end.",
    desk: "Prices are quoted for every 100 of par. On a coupon date, a bond whose coupon equals its yield costs exactly 100. Above 100 it trades at a premium, and below 100 at a discount.",
    example: "A price of 98 means $980 for $1,000 of face value.",
    also: ["price", "coupon", "maturity"],
  },
  {
    id: "price", term: "Price", page: "/bond-lab",
    short: "What you pay for a bond today, quoted for every 100 of face value.",
    desk: "It is today's value of every payment still to come. So it falls when the yield rises, and rises when the yield falls.",
    example: "A 2-year bond with a 5% coupon costs 100.00 at a 5% yield and 98.14 at a 6% yield.",
    value: F.old_price.toFixed(2), of: `what a 10-year note sold at 100 on ${formatDate(F.old_date)}, with a ${F.old_coupon.toFixed(2)}% coupon, is worth at the ${close} yields`, also: ["yield", "clean-price", "duration"],
  },
  {
    id: "real-yield", term: "Real yield", page: "/rates",
    short: "What an investment earns each year on top of inflation.",
    desk: "The market's version is the yield on TIPS. It is close to the ordinary yield minus expected inflation, and it shows how expensive borrowing is once rising prices are counted.",
    example: "Earn 5% while prices rise 3%, and you can buy about 1.9% more a year later.",
    value: formatYield(F.real), of: `on 10-year TIPS, ${close}`, also: ["tips", "breakeven", "yield"],
  },
  {
    id: "relative-value", term: "Relative value", page: "/relative-value",
    short: "Comparing similar bonds to find one that pays too much or too little for its risk.",
    desk: "A trader buys the cheap bond and sells the rich one with the same DV01. The trade then depends on the gap between the two, and hardly on where yields go.",
    also: ["rich-and-cheap", "spread", "hedge"],
  },
  {
    id: "repo", term: "Repo", page: "/credit",
    short: "Borrowing cash for a short time by selling a bond and agreeing to buy it back at a slightly higher price.",
    desk: "The gap between the two prices is the interest. Dealers finance the bonds they own this way. The other side of the trade, a reverse repo, is how a short seller gets the bond it has to deliver.",
    example: "Sell a bond for $1,000,000 and buy it back the next day for $1,000,111. The $111 is one day of interest at 4%, counted over 360 days.",
    value: `$${(F.sofr_billions / 1000).toFixed(2)} trillion`, of: `of overnight Treasury repo behind SOFR on ${formatDate(F.sofr_date)}`, also: ["sofr", "carry", "dealer"],
  },
  {
    id: "rich-and-cheap", term: "Rich and cheap", page: "/relative-value",
    short: "Rich means expensive compared with similar bonds, and cheap means the reverse.",
    desk: "A cheap bond yields more than others with the same risk and time left, so its spread is wide. There is often a reason, so read the news on the company before calling it a mistake.",
    example: "Similar bonds trade at a spread of 150 basis points and one trades at 180. That one looks 30 cheap.",
    also: ["relative-value", "spread", "bid-and-ask"],
  },
  {
    id: "roll-down", term: "Roll-down", page: "/projections",
    short: "The small price gain a bond makes as it gets shorter, when shorter bonds yield less.",
    desk: "It counts on the curve keeping its shape. A steep curve gives more of it, and an inverted curve turns it into a loss. Desks add it to carry.",
    example: "Buy a 10-year note at 100 with a 5% coupon. If 9-year notes yield 4.95% a year later, it is worth 100.36.",
    value: `${F.roll_down < 0 ? "−" : "+"}${Math.abs(F.roll_down).toFixed(2)}%`, of: `on a new 10-year Treasury over 12 months, if the ${close} curve does not change`, also: ["carry", "yield-curve", "maturity"],
  },
  {
    id: "short-sale", term: "Short sale", page: "/paper-desk",
    short: "Selling a bond that you borrowed, to buy it back later. You gain if its price falls, which happens when its yield rises.",
    desk: "The cash from the sale earns interest, and you owe the bond's coupons for as long as you are short. Both run through the repo market. A bond that many people want to borrow is called special, and it costs more to be short.",
    example: "Sell at 100.00 and buy back at 97.00, and you keep 3.00 per 100 before interest.",
    value: `$${(1000 / F.dv01_per_million).toFixed(2)} million`, of: `of a new 10-year Treasury to sell short, to gain about $1,000 for each basis point its yield rises, ${close}`, also: ["repo", "carry", "hedge"],
  },
  {
    id: "sofr", term: "SOFR", page: "/credit",
    short: "What it costs to borrow cash overnight with US Treasuries as the security.",
    desk: "The Secured Overnight Financing Rate is the volume-weighted median of overnight Treasury repo trades. The New York Fed publishes it each business day, and it took over from dollar LIBOR as the base for loans and swaps.",
    example: "Interest on $1 million for one day at 4% is $111.11, because money markets count 360 days in a year.",
    value: formatYield(F.sofr), of: `SOFR for ${formatDate(F.sofr_date)}`, also: ["repo", "fed-funds", "leveraged-loan"],
  },
  {
    id: "spread", term: "Spread", page: "/credit",
    short: "The extra yield a borrower pays compared with a safer one, usually the US government.",
    desk: "It pays investors for the risk of default and for bonds that are harder to sell. When a spread widens, the bond's price falls even if Treasury yields have not moved.",
    example: "A company bond at 6.50% against a Treasury at 5.00% has a spread of 150 basis points.",
    value: level(F.spread), of: `average US corporate bond spread, ${month(F.spread_month)}`, also: ["g-spread", "z-spread", "oas", "default"],
  },
  {
    id: "steepener", term: "Steepener", page: "/trainer",
    short: "A move that widens the gap between long-term and short-term yields, so the curve gets steeper.",
    desk: "In a bull steepener yields fall and short ones fall more. In a bear steepener yields rise and long ones rise more. It is also the name of the trade that gains from the move: buy the 2-year and sell the 10-year with the same DV01.",
    example: "The 2-year falls by 20 basis points and the 10-year by 5. The gap grows by 15: a bull steepener.",
    value: formatBp(F.slope_change), of: slope, also: ["flattener", "2s10s", "yield-curve"],
  },
  {
    id: "term-loan-b", term: "Term loan B", page: "/deal-lab",
    short: "A large company loan that is sold to investment funds and repaid almost entirely at the end.",
    desk: "It usually lasts about seven years, repays 1% a year, and has no regular covenant tests. A term loan A is the version banks keep, and it is repaid faster.",
    example: "On a $700 million loan, 1% a year is $7 million. Nearly all the rest falls due at maturity.",
    also: ["leveraged-loan", "covenant", "lbo"],
  },
  {
    id: "term-premium", term: "Term premium", page: "/projections",
    short: "The extra yield investors ask for lending long instead of lending short over and over.",
    desk: "It is the long yield minus the average short rate expected over the same years. Nobody can observe it, so economists estimate it with models, and those estimates have at times been below zero.",
    example: "If short rates are expected to average 4.30% over ten years and the 10-year yields 5.00%, the term premium is 0.70%.",
    also: ["forward-rate", "yield-curve"],
  },
  {
    id: "tips", term: "TIPS", page: "/rates",
    short: "US government bonds whose value rises with consumer prices.",
    desk: "Treasury Inflation-Protected Securities are sold with 5, 10 and 30 years to run. The principal follows the consumer price index, the fixed coupon is paid on that adjusted amount, and at maturity you get at least the original face value.",
    example: "After 3% inflation, $1,000 of principal has become $1,030, and a 2% coupon is paid on the $1,030.",
    value: formatYield(F.real), of: `yield above inflation on 10-year TIPS, ${close}`, also: ["real-yield", "breakeven", "treasury"],
  },
  {
    id: "treasury", term: "Treasury", page: "/money",
    short: "Money lent to the US government, which promises to pay it back with interest.",
    desk: "Bills last up to one year and pay once, at the end. Notes last 2 to 10 years and bonds 20 or 30, and both pay a coupon every six months. Their yields are the base for pricing most other borrowing in dollars.",
    value: `${F.lowest.toFixed(2)}% to ${F.highest.toFixed(2)}%`, of: `lowest and highest yield on the curve from 1 month to 30 years, ${close}`, also: ["bond", "yield-curve", "on-the-run", "tips"],
  },
  {
    id: "yield", term: "Yield", page: "/money",
    short: "What a bond earns you per year at today's price, if you keep it to the end and every payment arrives.",
    desk: "Yield to maturity is the one rate that discounts all the payments back to the price. You earn exactly that only if you can put every coupon back to work at the same rate.",
    example: "Pay $980 today for $1,000 in one year, and you earn $20 on $980, or about 2.04%.",
    value: formatYield(F.ten), of: `10-year Treasury, ${close}`, also: ["price", "coupon", "yield-curve"],
  },
  {
    id: "yield-curve", term: "Yield curve", page: "/rates",
    short: "A line that shows what one borrower pays for each length of loan, from short to long.",
    desk: "For Treasuries it usually slopes up. It reflects where investors expect short rates to go, plus a term premium for waiting longer.",
    value: formatBp(F.long_minus_short), of: `30-year yield minus 1-month yield, ${close}`, also: ["2s10s", "steepener", "inversion", "zero-rate"],
  },
  {
    id: "z-spread", term: "Z-spread", page: "/bond-lab",
    short: "A bond's extra yield measured against the whole Treasury curve, not just one point on it.",
    desk: "It is the fixed number of basis points that, added to every zero rate, makes the discounted payments equal the dirty price. The Z stands for zero volatility: it assumes the payments never change, so it ignores any right to repay early.",
    value: level(F.z_spread), of: "for the Bond lab's opening example, a made-up bond", also: ["g-spread", "oas", "zero-rate"],
  },
  {
    id: "zero-rate", term: "Zero rate", page: "/curve-lab",
    short: "The yearly rate on money that is lent today and paid back all at once on one date, with nothing in between.",
    desk: "Also called a spot rate. A par yield mixes many payment dates, so desks work out one zero rate for each date, a step known as bootstrapping, and discount every payment at its own rate.",
    example: "$907.03 lent today at 5% a year, compounded yearly, grows to $1,000 in two years.",
    value: formatYield(F.zero), of: `10-year zero rate from the ${close} curve`, also: ["forward-rate", "yield-curve", "z-spread"],
  },
];

export const TERM: Record<string, Term | undefined> = Object.fromEntries(TERMS.map((t) => [t.id, t]));
