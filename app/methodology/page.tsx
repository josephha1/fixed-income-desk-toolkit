import type { Metadata } from "next";
import FormulaParts from "@/components/FormulaParts";
import Hero from "@/components/Hero";
import ReadingIndex from "@/components/ReadingIndex";
import { latest } from "@/lib/data";
import { formatDate } from "@/lib/format";
import markets from "@/data/markets.json";
import projections from "@/data/projections.json";

export const metadata: Metadata = { title: "Methodology" };

type Model = { id: string; name: string; does: string; formula: string; assumes: string[]; limits: string[]; code: string };

const MODELS: Model[] = [
  {
    id: "curve", name: "Zero and forward curve", code: "analytics/zero_curve.py",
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
    id: "moves", name: "Curve moves", code: "analytics/curve_moves.py",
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
    id: "bonds", name: "Bond pricing and risk", code: "analytics/bonds.py",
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
    id: "spreads", name: "G-spread and Z-spread", code: "analytics/bonds.py",
    does: "Measures how much more a bond pays than Treasuries.",
    formula: `G-spread = bond yield - Treasury yield at the same maturity
Z-spread = the z that solves:
dirty price = sum of cash flow / (1 + (zero(t) + z) / 2) ^ (2t)`,
    assumes: ["Treasuries are the risk-free curve. The Z-spread adds one constant to every zero rate."],
    limits: ["Neither spread removes the value of a call option. That would be an OAS, which this site does not calculate."],
  },
  {
    id: "relative-value", name: "Relative value", code: "analytics/relative_value.py",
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
    id: "lbo", name: "Leveraged buyout", code: "analytics/lbo.py",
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
    id: "stress", name: "Stress tests and recovery", code: "analytics/lbo.py",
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
    id: "projections", name: "Projections", code: "analytics/projections.py",
    does: "Shows the future yields the market implies, a range from past moves, and the return if your own view is right.",
    formula: `implied par yield = 2 x (D(start) - D(end)) / sum of D(coupon dates), where D is today's discount factor
range = today's yield + 1,000 random futures, each built from 13-week pieces of real history
80% band = 10th to 90th percentile of those futures`,
    assumes: [
      "The average past change is removed before drawing, so an old trend is not carried forward.",
      "The random draw always starts from the same seed, so the same inputs give the same chart.",
    ],
    limits: [
      "Implied yields include extra pay for risk, so they are breakevens and not forecasts.",
      "The market path uses three-month Treasury rates. Fed funds futures would be a closer match, but that data needs a paid license.",
      "The page reports how often the 80% band held on past dates. Those test periods overlap, so they are not independent.",
    ],
  },
  {
    id: "writing", name: "Morning brief and credit memo", code: "analytics/brief.py, analytics/memo.py and analytics/number_check.py",
    does: "Turns the data and the deal model into plain sentences.",
    formula: `number in the text = stored fact, after rounding
memo decision = result of the tests listed in the memo`,
    assumes: [
      "The brief says whether rules or an AI model wrote it. An AI version is only used if every number passes the check.",
      "The memo's limits are teaching rules made for this site, not a bank's policy.",
    ],
    limits: ["The check compares value, unit and direction. It cannot catch a true number used in a misleading sentence."],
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
  { name: "Treasury par yields", href: "https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics/treasury-yield-curve-methodology",
    what: "Thirteen maturities, from 2006.", timing: "Each trading day. Built from indicative bid prices taken at or near 3:30 PM in New York, not from actual trades.",
    terms: "Published by the US government. We found no licence terms on the source page. US government works are generally free of US copyright.", date: latest.date },
  { name: "SOFR, SOFR averages and the Fed target range", href: "https://www.newyorkfed.org/markets/reference-rates/additional-information-about-reference-rates",
    what: "From April 2018. The site keeps one reading a week.", timing: "Each business day in the morning, for the business day before.",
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
    what: "Official feeds listed on the News page. Only the Fed's summaries are shown. Every other source gets a headline and a link.",
    timing: "The live site checks at most every ten minutes. A saved copy shows if a source does not answer.", terms: "Each source's own terms apply.", date: null },
  { name: "Recession dates", href: "https://www.nber.org/research/data/us-business-cycle-expansions-and-contractions",
    what: "Official start and end months.", timing: "Typed in by hand. A new recession would have to be added.", terms: "National Bureau of Economic Research, cited as the source.", date: null },
  { name: "Photographs", href: "https://unsplash.com/license",
    what: "Decoration only.", timing: "Stored in the project.", terms: "Unsplash License, and Library of Congress photographs by Carol M. Highsmith.", date: null },
];

const LINKS = [...MODELS.map(({ id, name }) => [id, name]), ["sources", "Data sources"], ["made-up", "What is made up"], ["checks", "How it is checked"]];

export default function Page() {
  return (
    <>
      <Hero title={"How it\nworks."} image="towers">
        What each model does, what it assumes, where the data comes from, and which parts are made up.
      </Hero>
      <div className="method">
        <ReadingIndex links={LINKS} />
        <div>
          {MODELS.map((m) => (
            <section key={m.id} id={m.id}>
              <h2>{m.name}</h2>
              <p>{m.does}</p>
              {PARTS[m.id]
                ? <FormulaParts label={m.name} formula={m.formula} parts={PARTS[m.id]} />
                : <pre tabIndex={0} aria-label={`${m.name} formulas`}>{m.formula}</pre>}
              <h3>Assumptions</h3>
              <ul>{m.assumes.map((t) => <li key={t}>{t}</li>)}</ul>
              <h3>Limits</h3>
              <ul>{m.limits.map((t) => <li key={t}>{t}</li>)}</ul>
              <h3>Code: {m.code}</h3>
            </section>
          ))}

          <section id="sources">
            <h2>Data sources</h2>
            <p>A scheduled job checks for new data on weekday evenings, US time. A source that has not published yet keeps its old value, so always read the date beside a number.</p>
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

          <section id="made-up">
            <h2>What is made up</h2>
            <ul>
              <li>All 70 bonds on the Relative value page, with their companies, ratings, spreads and news. Real bond prices need a paid license. Yields there are real Treasury yields plus a made-up spread.</li>
              <li>The three buyout companies in the Deal lab: Northline Filtration, Quillmark Software and Larkholm Pantry. Their growth, margins, multiples, loan spreads and fees are inputs chosen by hand.</li>
              <li>The opening bond in the Bond lab, and its presets. They are priced against real Treasury yields.</li>
              <li>The 40% covenant trigger, the seven-year fee life and the 5% distress cost. They are fixed assumptions, and a real loan agreement would set its own.</li>
            </ul>
          </section>

          <section id="checks">
            <h2>How it is checked</h2>
            <p>
              Tests compare the formulas with sums done by hand. They reprice bonds after a tiny move in yield, and check that
              the buyout balance sheet balances every year, including under severe stress. Tests can miss an error in an
              assumption, so read the limits above. This is an educational project and not investment advice.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
