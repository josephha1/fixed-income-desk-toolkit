import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import FormulaParts from "@/components/FormulaParts";
import Hero from "@/components/Hero";
import ReadingIndex from "@/components/ReadingIndex";
import Reveal from "@/components/Reveal";
import RingLink from "@/components/RingLink";
import Words from "@/components/Words";
import calendar from "@/data/calendar.json";
import markets from "@/data/markets.json";
import projections from "@/data/projections.json";
import treasury from "@/data/treasury.json";
import { latest } from "@/lib/data";
import { formatDate, formatYield } from "@/lib/format";
import { SOURCES as OFFICES } from "@/lib/news";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/methodology");

/** `see` is the page that uses it. The parts that fetch data have rules instead of assumptions, and no formula. */
type Model = { id: string; name: string; does: string; formula?: string; rules?: string[]; assumes?: string[]; limits: string[]; code: string; see: [href: string, name: string] };

const real = treasury.latest as { real: Record<string, number>; breakeven: Record<string, number> };

const MODELS: Model[] = [
  {
    id: "candles", name: "Candles", code: "analytics/candles.py", see: ["/charts", "Open the chart desk"],
    does: "Turns a list of daily numbers into the bars that traders read price moves from.",
    formula: `open = the last number before the period began
close = the last number in the period
high = the highest of the open and every number in the period
low = the lowest of them`,
    assumes: [
      "Treasury publishes one yield per maturity per day. A single day has no high or low, so the shortest candle covers a week, and we never invent one.",
      "Weeks run from Monday to Sunday. Months, quarters and years follow the calendar.",
      "The corporate spread is one average per month, so its candles cover a quarter or a year. The distress index has one reading per week, so its shortest candle is a month.",
    ],
    limits: [
      "The wick reaches the highest and lowest published daily numbers. The market may have gone further during a day.",
      "The newest candle is not finished until its week, month, quarter or year is over.",
    ],
  },
  {
    id: "real", name: "Real yields and breakeven", code: "analytics/treasury.py", see: ["/rates", "See them on the Rates page"],
    does: "Splits an ordinary Treasury yield into what inflation is priced to take and what is left.",
    formula: `real yield = the yield of a Treasury whose payments rise with consumer prices (TIPS)
breakeven inflation = ordinary yield - real yield, at the same maturity`,
    assumes: [
      "Both numbers come from Treasury's own daily curves, the par yield curve and the par real yield curve. Real yields exist for 5, 7, 10, 20 and 30 years.",
      `On ${formatDate(latest.date)} the 10-year yield was ${formatYield(latest.yields["10Y"])} and the 10-year real yield was ${formatYield(real.real["10Y"])}. The difference, ${formatYield(real.breakeven["10Y"])}, is the breakeven.`,
    ],
    limits: ["Breakeven is the inflation rate at which both bonds would earn the same. It is not a forecast, because it also holds pay for inflation risk and for how easily each bond can be sold."],
  },
  {
    id: "curve", name: "Zero and forward curve", code: "analytics/zero_curve.py", see: ["/curve-lab", "Try it in the Curve lab"],
    does: "Turns Treasury par yields into discount factors, zero rates and forward rates.",
    formula: `coupon = par yield / 2, as a share of 100
discount(n) = (1 - coupon x sum of earlier discounts) / (1 + coupon)
zero(t) = 2 x (discount(t) ^ (-1 / (2t)) - 1)
forward(a to b) = 2 x ((discount(a) / discount(b)) ^ (1 / (2 x (b - a))) - 1)`,
    assumes: [
      "Coupons are paid every six months and rates compound twice a year.",
      "Between published maturities, par yields follow a smooth monotone curve that cannot create new highs or lows.",
      "Between six-month points, the log of the discount factor is a straight line. Bills under six months use simple interest.",
    ],
    limits: [
      "Treasury uses a different method, called monotone convex, so values between its published maturities can differ slightly from ours.",
      "Forward rates magnify small bends in the par curve. A forward is a breakeven. It is not a forecast.",
    ],
  },
  {
    id: "moves", name: "Curve moves", code: "analytics/curve_moves.py", see: ["/time-machine", "See it in the Time machine"],
    does: "Names the change between two dates, such as a bear flattener.",
    formula: `slope change = 10-year change - 2-year change
bear if the average of the two changes is above zero, bull if below
steepener if the slope change is above zero, flattener if below`,
    assumes: [
      "A slope change under 3 bp counts as parallel, because Treasury rounds each yield to 1 bp. If the average change is also under 3 bp, the curve is little changed.",
      "The time machine keeps the last curve of each week and compares it with 13 weeks earlier.",
    ],
    limits: [
      "Only two maturities decide the name. The rest of the curve can do something else.",
      "Weekly data misses highs and lows inside a week. The explanation beside a name is the usual cause, and may not be the real one.",
    ],
  },
  {
    id: "bonds", name: "Bond pricing and risk", code: "analytics/bonds.py", see: ["/bond-lab", "Try it in the Bond lab"],
    does: "Prices a fixed-rate bond and measures its rate risk.",
    formula: `dirty price = sum of cash flow / (1 + yield / 2) ^ (2t)
clean price = dirty price - accrued interest
Macaulay duration = average payment time, weighted by present value
modified duration = Macaulay duration / (1 + yield / 2)
convexity = sum of PV x 2t x (2t + 1) / (4 x dirty price x (1 + yield / 2) ^ 2)
DV01 per 100 = modified duration x dirty price / 10,000
price change = dirty price x (-duration x move + convexity x move ^ 2 / 2)`,
    assumes: [
      "Two coupons a year, equal half-years, and a bond that is held to maturity with no default.",
      "The search for a yield repeats until the price matches. There is no direct formula.",
    ],
    limits: [
      "Time is counted in years, with no calendar, settlement date or day-count rule. Desks often use simple interest in the last coupon period. This compounds it.",
      "Call options are ignored, so high yield bonds here have more convexity than many real ones.",
    ],
  },
  {
    id: "spreads", name: "G-spread and Z-spread", code: "analytics/bonds.py", see: ["/bond-lab", "See both in the Bond lab"],
    does: "Measures how much more a bond pays than Treasuries.",
    formula: `G-spread = bond yield - Treasury yield at the same maturity
Z-spread = the z that solves:
dirty price = sum of cash flow / (1 + (zero(t) + z) / 2) ^ (2t)`,
    assumes: ["Treasuries are the risk-free curve. The Z-spread adds one constant to every zero rate."],
    limits: ["Neither spread removes the value of a call option. That would be an OAS, which this site does not calculate."],
  },
  {
    id: "savings", name: "Your money in a Treasury", code: "analytics/savings.py", see: ["/money", "Try your own amount"],
    does: "Shows what comes back when you lend to the US government, when it arrives, and what an early sale does to it.",
    formula: `bill, up to 1 year = amount x (1 + yield x first half-year) x (1 + yield x time after it)
note or bond = amount x yield / 2 every six months, and the amount at the end
sale price = the payments still to come, valued at the yield of that day
in today's money = each payment / (1 + inflation) ^ years until it arrives`,
    assumes: [
      "Yields are the latest close. Notes and bonds are bought at face value, so their coupon equals their yield.",
      "A bill earns simple interest for the first half-year, and then interest on interest. Treasury defines the yield of a bill the same way, in 31 CFR part 356, appendix B.",
      "Yields move once, right after you buy, by the same amount at every maturity, and stay there. A fall stops at zero.",
      "Inflation is the breakeven of the nearest maturity until you choose a rate of your own. None is published for less than five years.",
    ],
    limits: [
      "No fees, no taxes and no default, and no rounding to the $100 pieces that Treasuries are sold in.",
      "A real purchase gets the yield of its own auction, or a dealer's price, which will differ a little from these yields.",
    ],
  },
  {
    id: "relative-value", name: "Relative value", code: "analytics/relative_value.py", see: ["/relative-value", "Open Relative value"],
    does: "Scores each bond against others with the same rating, and sizes a pair trade.",
    formula: `fair spread = a + b x ln(1 + years), fitted by least squares
gap = spread - fair spread
score = gap / (1.4826 x median size of the gaps in that rating)
short size = long size x long DV01 / short DV01
3-month breakeven = spread x 0.25 / (duration - 0.25)`,
    assumes: [
      "Each bond is judged against a curve fitted without it.",
      "With the sector option on, fair spread is scaled by the median gap, as a share of fair spread, of the other bonds in that sector.",
      "A score of 1.5 or more is cheap and -1.5 or less is rich, until you move the slider.",
    ],
    limits: [
      "The model does not read news, issue size or bond terms. A cheap bond may deserve its spread.",
      "Trade profit leaves out bond borrowing, funding and bid-offer costs. A matched DV01 protects against a parallel move only.",
    ],
  },
  {
    id: "paper", name: "Paper trades", code: "analytics/paper.py", see: ["/paper-desk", "Put on a trade"],
    does: "Values a Treasury trade at every close since it was put on, and splits the profit into its causes.",
    formula: `face value = size / DV01 of the note, so that one basis point is worth the size
profit = change in price + coupon earned - interest on the loan
carry = coupon earned - interest on the loan
roll-down = (price for the time left, on the first day's curve) - 100
yields moved = -DV01 x change in the yield for the time left
the bend = the rest of the change in price`,
    assumes: [
      "A trade starts with new notes at the day's published yields. A new note costs 100, and its coupon is its yield.",
      "Later it is valued at the yield for the time it has left, read from the same smooth curve that the Bond lab uses.",
      "All the money is borrowed, and the loan is renewed every business day. It costs SOFR, or the yield of a one-month Treasury bill before April 2018. A short seller earns the same rate on the cash from the sale.",
      "A bet on a gap has the same DV01 on both sides. In a butterfly each end has half of the middle's.",
    ],
    limits: [
      "No fees, no gap between buying and selling prices, no tax, and no extra charge for borrowing a note that is hard to find.",
      "Nothing is adjusted after the first day. The sides of a trade age at different speeds, so it slowly becomes a bet on one of them.",
      "Published yields are for new notes. A note that has been around for a while can trade a little away from them.",
      "Between the published yields, the shape of the curve is a choice. For the trades since 2006, straight lines in place of the smooth curve would usually change a one-year result by about $500, and any result by up to $7,200, at $1,000 a basis point.",
    ],
  },
  {
    id: "lbo", name: "Leveraged buyout", code: "analytics/lbo.py", see: ["/deal-lab", "Open the Deal lab"],
    does: "Runs a company's cash flow, debt and sale value one year at a time.",
    formula: `equity = price + fees + cash kept - debt
free cash flow = EBITDA - tax - capex - rise in working capital - interest
tax = rate x (EBITDA - depreciation - deductible interest)
sweep = sweep % x cash left after scheduled payments, the revolver and minimum cash
sale equity = exit multiple x EBITDA - debt + cash
IRR = (sale equity / equity) ^ (1 / years) - 1`,
    assumes: [
      "Interest is charged on the balance at the start of each year. This avoids a circular calculation and slightly overstates interest while debt falls.",
      "Floating rates follow one-year Treasury forwards, or stay at today's SOFR if you switch that off. The gap between Treasury and SOFR rates is ignored.",
      "Interest is deductible up to 30% of EBITDA, and the rest carries forward. US rule 163(j) sets the limit on adjusted taxable income, which has added back depreciation and amortization again for tax years beginning after December 31, 2024. EBITDA is a close stand-in for it.",
      "Financing fees are written off over seven years and share the interest cap. That is a cautious simplification.",
      "The revolver covenant is tested only when more than 40% is drawn. Its level is closing first lien leverage, less cash, plus the cushion.",
    ],
    limits: [
      "Annual steps hide cash squeezes inside a year. Tax losses are not carried forward, and there are no add-on deals, call premiums or management options.",
      "Raising leverage in the sensitivity table does not raise the spreads. In a real deal, more debt would cost more.",
      "Cash that nobody will lend is shown as an unpaid bill. It earns no interest, and a real company would be negotiating with lenders by then.",
    ],
  },
  {
    id: "stress", name: "Stress tests and recovery", code: "analytics/lbo.py", see: ["/deal-lab", "Stress a deal"],
    does: "Finds the smallest EBITDA miss that breaks each limit, and shows who is paid in a distressed sale.",
    formula: `stressed EBITDA = plan EBITDA x (1 - miss), every year from year 1
fixed charge cover = (EBITDA - capex - tax) / (interest + scheduled payments)
sale value = stressed EBITDA x distressed multiple x 95% + cash`,
    assumes: [
      "A search halves the range until the breaking point is known to about 0.05 of a percentage point.",
      "First lien lenders are paid first, then unsecured notes with any unpaid bills, then the sponsor. The 5% deducted is an assumed cost of the process.",
    ],
    limits: ["Revenue, capex and working capital stay on plan when EBITDA misses. Management would normally cut spending."],
  },
  {
    id: "projections", name: "Projections", code: "analytics/projections.py", see: ["/projections", "Open Projections"],
    does: "Shows the future yields the market implies, a range from past moves, and the return if your own view is right.",
    formula: `implied par yield = 2 x (D(start) - D(end)) / sum of D(coupon dates), where D is today's discount factor
one future = today's yield + the changes over 13-week pieces of real history, one after the other
range = where the middle 50% and the middle 80% of all possible futures end
back-test = share of past dates on which the yield really ended inside the 80% range`,
    assumes: [
      "Every order of the pieces is counted, in the way you would count the totals of two dice. Nothing is drawn at random, so the same inputs always give the same range.",
      "The average past change is taken out first, so an old trend is not carried forward. Every piece since 2006 is equally likely.",
      "On the chart, the box of a range holds the middle half of all futures and its line the middle 80%. They are hatched, because they are not candles of real prices.",
      "What Fed officials wrote down is a different rate, the federal funds rate. It is drawn only beside the 3-month Treasury, the yield here that stays closest to it.",
    ],
    limits: [
      "Implied yields include extra pay for risk, so they are breakevens and not forecasts.",
      "The market path uses three-month Treasury rates. Fed funds futures would be a closer match, but that data needs a paid license.",
      "A range assumes that the next two years are made of the same moves as the years since 2006. It knows nothing about the news.",
      "The back-test dates overlap, so they are worth far fewer separate tests. The page says how many.",
      "We checked the count once against 10 million futures drawn at random for each of five Treasuries. The edges of every range agreed to 0.01 points, the smallest step in the data.",
    ],
  },
  {
    id: "writing", name: "Morning brief and credit memo", code: "analytics/brief.py, analytics/memo.py and analytics/number_check.py", see: ["/brief", "Read the morning brief"],
    does: "Turns the data and the deal model into plain sentences.",
    formula: `number in the text = stored fact, after rounding
memo decision = result of the tests listed in the memo`,
    assumes: [
      "The brief says whether rules or an AI model wrote it. An AI version is only used if every number passes the check.",
      "The memo's limits are teaching rules made for this site, not a bank's policy.",
    ],
    limits: ["The check compares value, unit and direction. It cannot catch a true number used in a misleading sentence."],
  },
  {
    id: "figures", name: "The glossary's figures", code: "scripts/figures.py and lib/terms.ts", see: ["/glossary", "Look up a word"],
    does: "Puts a number from the latest data beside the words of the glossary.",
    rules: [
      "Each time the data is updated, one script works out every figure again, with the same functions that the tools use.",
      "The meanings are written by hand. The numbers in the small examples are fixed, so you can check them on paper.",
    ],
    limits: ["The meanings are short on purpose. A contract or a textbook is more exact."],
  },
  {
    id: "live", name: "Live figures", code: "app/api/market/route.ts and lib/market.ts", see: ["/rates", "See the newest curve"],
    does: "Keeps the figures around the site fresh while you read: the Treasury curves, SOFR and the Fed's target range.",
    rules: [
      "While you can see the page, it asks our server every 15 minutes, and when you press Check now.",
      "Our server asks the US Treasury and the New York Fed at most once every 15 minutes. After Check now or a failed try, it may ask again after one minute.",
      "A new curve counts only if it has at least 8 of its 13 maturities and every yield is between -3% and 20%. A curve that jumps more than 2 points from the day before is refused.",
      "When a source fails, its last good numbers stay with their date, and the site says that the try failed.",
    ],
    limits: [
      "Treasury publishes one close per trading day, so nothing here ticks during the day.",
      "The Paper desk uses these figures too. The other labs and Projections work from the last saved close, and for some hours they can be one day behind. The date beside them says which day they use.",
    ],
  },
  {
    id: "news", name: "News and coming dates", code: "app/api/news/route.ts, lib/news.ts and analytics/events.py", see: ["/news", "Read the headlines"],
    does: `Collects headlines from ${OFFICES.length} official offices, and the dates of coming events from ${calendar.sources.length} official calendars.`,
    rules: [
      "While you can see the News page, it asks our server every five minutes. Our server asks the offices at most once every ten minutes.",
      "Only the Fed's own summaries are shown, because they are in the public domain. Every other office gets a headline and a link.",
      "Fed meetings and minutes come from the Federal Reserve, auctions from the US Treasury and economic reports from the New York Fed. The daily script reads them, and nobody types in a date.",
      "When an office does not answer, its older headlines stay. When a calendar cannot be read, its last good dates stay, with the day they were read.",
    ],
    limits: [
      "Topics come from the office and from key words in the headline, so a story can land under the wrong one.",
      "How much an event tends to matter, and which way a surprise usually pushes yields, is our own judgment.",
    ],
  },
  {
    id: "python", name: "Python in your browser", code: "lib/engine.ts, lib/python/worker.mjs and scripts/prepare-engine.mjs", see: ["/bond-lab", "Move a slider and watch it work"],
    does: "Runs the files in analytics/ on your own device, so every tool answers with the same code that the daily script and the tests use.",
    rules: [
      "Python here is Pyodide, a version of Python made for browsers. It works in the background, in what browsers call a worker, so charts keep moving while it thinks.",
      "Each tool opens with answers that were saved at the last data update. When Python has loaded, the controls wake up and every change is worked out in your browser.",
    ],
    limits: ["The sliders need a browser from 2024 or later: Chrome 119, Firefox 124, Safari 17.4, or anything newer. An older one still shows the opening numbers.", "The first visit has to download Python, about 14 MB, or half of that when it arrives compressed. In a browser that does not allow workers, Python runs on the page itself, and the page can pause for a moment."],
  },
];

// What the parts of two formulas mean. The key must match the words in the formula.
const PARTS: Record<string, Record<string, string>> = {
  curve: {
    "coupon": "is one half-year payment on a bond priced at 100. A par bond pays a coupon equal to its yield, and half of it arrives every six months.",
    "sum of earlier discounts": "adds up the discount factors for every coupon date before this one. Times the coupon, it is what those earlier payments are worth today.",
    "discount(n)": "is what $1 paid after n half-years is worth today. Each one is solved from the ones before it, starting with the shortest.",
    "zero(t)": "is the yearly rate on a single payment t years away, with no coupons on the way.",
    "forward(a to b)": "is the rate between two future dates that makes one long investment equal two shorter ones in a row.",
  },
  bonds: {
    "dirty price": "is what the buyer really pays: the value today of every payment still to come.",
    "cash flow": "is one payment from the bond. It is half the yearly coupon, and the last one also returns the face value.",
    "(1 + yield / 2) ^ (2t)": "is how much $1 would grow in t years at the bond's yield, with interest added twice a year. Dividing by it turns a future payment into its value today.",
    "accrued interest": "is the part of the next coupon the seller has already earned. It is taken off to get the price that is quoted.",
    "Macaulay duration": "is in years. It is where the bond's payments would balance, if each one weighed its present value.",
    "modified duration": "is roughly the percent the price falls when the yield rises by one percentage point.",
    "convexity": "is how much duration itself changes as the yield moves. It corrects the straight-line estimate.",
    "DV01 per 100": "is the price change, per 100 of face value, when the yield moves by one basis point.",
  },
};

const SOURCES = [
  { name: "Treasury par yields and real yields", href: "https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics/treasury-yield-curve-methodology",
    what: "Thirteen maturities, and five real yields from inflation-protected Treasuries, from January 2006.", timing: "Each trading day. Built from indicative bid prices taken at or near 3:30 PM in New York, not from actual trades.",
    terms: "Published by the US government. We found no license terms on the source page. US government works are generally free of US copyright.", date: latest.date },
  { name: "SOFR, SOFR averages and the Fed target range", href: "https://www.newyorkfed.org/markets/reference-rates/additional-information-about-reference-rates",
    what: "From April 2018. The daily file has every business day, and the Credit page keeps one reading a week.", timing: "Each business day in the morning, for the business day before.",
    terms: "New York Fed Terms of Use. Republishing is allowed with the notice shown on the Credit page.", date: markets.funding[markets.funding.length - 1].date },
  { name: "Corporate spread and excess bond premium", href: "https://www.federalreserve.gov/econres/notes/feds-notes/updating-the-recession-risk-and-the-excess-bond-premium-20161006.html",
    what: "Monthly averages from 1973, for bonds of US non-financial companies.", timing: "Around the fourth business day of each month. The whole history can be revised.",
    terms: "Federal Reserve Board staff. Board website content is in the public domain unless marked, with a request to cite the source.", date: markets.premium[markets.premium.length - 1].date },
  { name: "Corporate Bond Market Distress Index", href: "https://www.newyorkfed.org/research/policy/cmdi",
    what: "Weekly readings from 2005.", timing: "Weekly figures, released with a delay. At launch in 2022 the New York Fed said it would publish once a month.",
    terms: "New York Fed Terms of Use, with attribution.", date: markets.distress[markets.distress.length - 1].date },
  { name: "Fed officials' projections", href: projections.sep.url,
    what: "Rates, growth, unemployment and inflation, with each official's rate dot.", timing: "Four times a year.",
    terms: "Federal Reserve Board. Public domain unless marked, with a request to cite the source.", date: projections.sep.date },
  { name: "Recession probability from the yield curve", href: projections.recession.url,
    what: "One model's chance of a recession twelve months ahead.", timing: "Monthly.",
    terms: "New York Fed Terms of Use, with attribution.", date: projections.recession.through },
  { name: "News headlines", href: "https://www.federalreserve.gov/feeds/feeds.htm",
    what: `${OFFICES.map((o) => o.name).join(", ")}. Only the Fed's summaries are shown. Every other office gets a headline and a link.`,
    timing: "While someone reads, at most once every ten minutes.", terms: "Each source's own terms apply.", date: null },
  { name: "Coming dates", href: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
    what: "Fed meetings and minutes, Treasury's tentative auction schedule, and the New York Fed's calendar of economic reports.",
    timing: "Read on weekdays with the other data. Auction dates are tentative until Treasury announces them.", terms: "Public calendars of the Federal Reserve, the US Treasury and the New York Fed.", date: calendar.checked },
  { name: "Recession dates", href: "https://www.nber.org/research/data/us-business-cycle-expansions-and-contractions",
    what: "Official start and end months.", timing: "Typed in by hand. A new recession would have to be added.", terms: "National Bureau of Economic Research, cited as the source.", date: null },
  { name: "Photographs", href: "https://unsplash.com/license",
    what: "Decoration only.", timing: "Stored in the project.", terms: "Unsplash License. The others come from the Library of Congress, Cornell University Library and the Federal Reserve, and have no known restrictions.", date: null },
];

// Shorter names for the list beside the text
const SHORT: Record<string, string> = {
  real: "Real yields", curve: "Zero and forward", bonds: "Bond pricing", spreads: "Spreads", savings: "Your money", stress: "Stress tests",
  writing: "Brief and memo", figures: "Glossary figures", news: "News and dates", python: "Python",
};
const LINKS = [...MODELS.map(({ id, name }) => [id, SHORT[id] ?? name]), ["sources", "Data sources"], ["daily", "The daily file"], ["made-up", "What is made up"], ["checks", "How it is checked"]];

// The rows of the file that visitors can download, read once while the site is built
const DAYS = readFileSync(join(process.cwd(), "public/daily.csv"), "utf8").trim().split("\n").slice(1).map((row) => row.slice(0, 10));
const STEPS: [name: string, text: string][] = [
  ["An office publishes it", "The US Treasury posts one yield per maturity per trading day. The New York Fed, the Federal Reserve Board and others publish the rest. Each has its own timetable."],
  ["A script fetches it", "It looks every hour on weekdays, from morning to late evening in New York. The most watched figures are also checked while you read."],
  ["It has to make sense", "A curve with too few maturities or an impossible yield is refused. When a source fails, the last good number stays, with its date."],
  ["Python works on it", "The same Python files run in the script, in the tests and in your browser. They use no outside packages, so you can read every step."],
  ["You see it with its date", "Always read the date beside a number. A number that is an estimate, or made up for teaching, says so."],
];

export default function Page() {
  return (
    <>
      <Hero title={"How it\nworks."} image="offices">
        What each model does, what it assumes, where the data comes from, and which parts are made up.
      </Hero>
      <section className="ol-band deep" id="path">
        <Words className="ol-ask">From an office to your screen</Words>
        <Reveal as="ol" className="ol-steps">
          {STEPS.map(([name, text], i) => (
            <li key={name} style={{ "--i": i } as React.CSSProperties}><b>{i + 1}</b><h3>{name}</h3><p>{text}</p></li>
          ))}
        </Reveal>
      </section>
      <div className="method">
        <ReadingIndex links={LINKS} />
        <div>
          {MODELS.map((m) => (
            <section key={m.id} id={m.id}>
              <Words>{m.name}</Words>
              <p className="ol-does">{m.does}</p>
              {m.formula && (PARTS[m.id]
                ? <FormulaParts label={m.name} formula={m.formula} parts={PARTS[m.id]} />
                : <pre tabIndex={0} aria-label={`${m.name} formulas`}>{m.formula}</pre>)}
              {m.rules && <><h3>How it works</h3><ul>{m.rules.map((t) => <li key={t}>{t}</li>)}</ul></>}
              {m.assumes && <><h3>Assumptions</h3><ul>{m.assumes.map((t) => <li key={t}>{t}</li>)}</ul></>}
              <h3>Limits</h3>
              <ul>{m.limits.map((t) => <li key={t}>{t}</li>)}</ul>
              <div className="ol-foot"><p>Code: {m.code}</p><RingLink href={m.see[0]}>{m.see[1]}</RingLink></div>
            </section>
          ))}

          <section id="sources">
            <Words>Data sources</Words>
            <p>
              A script looks for new data every hour on weekdays, from 8:37 AM to 10:37 PM New York time. GitHub runs it, and can start it a few hours late. A source that has not published yet keeps its old value, so always read the date beside a number.
            </p>
            {SOURCES.map((s) => (
              <div className="source" key={s.name}>
                <h3><a href={s.href}>{s.name}</a></h3>
                <dl>
                  <dt>Covers</dt><dd>{s.what}</dd>
                  <dt>Timing</dt><dd>{s.timing}</dd>
                  <dt>Terms</dt><dd>{s.terms}</dd>
                  {s.date && <><dt>Latest here</dt><dd>{formatDate(s.date)}</dd></>}
                </dl>
              </div>
            ))}
          </section>

          <section id="daily">
            <Words>The daily file</Words>
            <p className="ol-does">Every daily number behind the charts is in one file that anyone can download and open in a spreadsheet.</p>
            <ul>
              <li>It has {DAYS.length.toLocaleString("en-US")} days, from {formatDate(DAYS[0])} to {formatDate(DAYS[DAYS.length - 1])}. Each row is a day.</li>
              <li>The columns are the 13 Treasury yields, the five real yields and SOFR, all in percent.</li>
              <li>An empty cell means that no number was published for that day, or not yet.</li>
              <li>It grows each time the script finds a new close.</li>
            </ul>
            <p><a className="btn primary" href="/daily.csv" download>Download daily.csv</a></p>
          </section>

          <section id="made-up">
            <Words>What is made up</Words>
            <ul>
              <li>All 70 bonds on the Relative value page, with their companies, ratings, spreads and news. Real bond prices need a paid license. Yields there are real Treasury yields plus a made-up spread.</li>
              <li>The three buyout companies in the Deal lab: Northline Filtration, Quillmark Software and Larkholm Pantry. Their growth, margins, multiples, loan spreads and fees are inputs chosen by hand.</li>
              <li>The opening bond in the Bond lab, and its presets. They are priced against real Treasury yields.</li>
              <li>The 40% covenant trigger, the seven-year fee life and the 5% distress cost. They are fixed assumptions, and a real loan agreement would set its own.</li>
              <li>The corporate bond on the Projections page: 10 years, at 1.50 points over Treasuries.</li>
              <li>The example futures on the Projections page. They are glued together from pieces of real history, but none of them happened.</li>
            </ul>
          </section>

          <section id="checks">
            <Words>How it is checked</Words>
            <p>
              Tests compare the formulas with sums done by hand. They reprice bonds after a tiny move in yield, and check that
              the buyout balance sheet balances every year, including under severe stress. Others feed the readers of
              data and news broken pages, and check that nothing false gets through. They run on every change to the code. Tests can miss an error in an
              assumption, so read the limits above. This is an educational project and not investment advice.
            </p>
            <p>
              Two more scripts share no code with the site, so a mistake would have to be made twice to stay hidden. One downloads
              the official files again and rebuilds every candle. The other works out every saved paper trade with a cash account in
              place of formulas. Both run after each data update.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
