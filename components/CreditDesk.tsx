"use client";

import CreditBuilder, { type SpreadMark } from "./CreditBuilder";
import CreditHealth, { type Health } from "./CreditHealth";
import CreditSofr from "./CreditSofr";
import CreditSpread from "./CreditSpread";
import Hero from "./Hero";
import Reveal from "./Reveal";
import RingLink from "./RingLink";
import Term from "./Term";
import Words from "./Words";
import type { Row } from "@/lib/candles";
import { monthYear, type Range } from "@/lib/credit";
import { formatDate, formatYield } from "@/lib/format";
import { useMarket } from "@/lib/useFigures";

export type CreditData = {
  sofr: { weeks: Row[]; months: Row[]; ranges: Range[]; inside: number; averages: { date: string; days30: number; days90: number } };
  spread: { years: Row[]; quarters: Row[]; now: SpreadMark; narrowest: SpreadMark; widest: SpreadMark; history: number[]; rank: number; premium: number; times: { recession: number; other: number } };
  distress: { ig: Health; hy: Health; weeks: number; since: string };
};

const MARGIN = 350; // basis points: an example of what a riskier company pays over SOFR
const DAY_COUNT = "https://www.newyorkfed.org/medialibrary/Microsites/arrc/files/2020/ARRC_SOFR_Synd_Loan_Conventions.pdf";

export default function CreditDesk({ data: { sofr, spread, distress } }: { data: CreditData }) {
  const { sofr: rate } = useMarket();
  const loan = rate.value + MARGIN / 100, week = distress.hy.now.date;
  return (
    <>
      <Hero title="Credit conditions" image="offices">
        What cash costs overnight, and how much extra investors want for lending to companies.
      </Hero>
      <CreditSofr {...sofr} />
      <CreditBuilder now={spread.now} narrowest={spread.narrowest} widest={spread.widest} history={spread.history} />
      <CreditSpread years={spread.years} quarters={spread.quarters} now={spread.now} widest={spread.widest} times={spread.times} premium={spread.premium} />
      <CreditHealth {...distress} />

      <section className="cr-band deep cr-slope cr-note">
        <Words className="cr-big">Why a LevFin desk watches SOFR</Words>
        <Reveal as="ol" className="cr-sum" aria-label="A loan rate, added up">
          <li><b>{formatYield(rate.value)}</b><span>SOFR for {formatDate(rate.date)}</span></li>
          <li><i aria-hidden="true">+</i><b>{formatYield(MARGIN / 100)}</b><span>an example margin of {MARGIN} bp</span></li>
          <li><i aria-hidden="true">=</i><b>{formatYield(loan)}</b><span>what the company pays, before any fees</span></li>
        </Reveal>
        <p className="cr-lede">
          LevFin is leveraged finance: loans and bonds for companies that already owe a lot. A <Term id="term-loan-b">Term Loan B</Term> pays SOFR plus a margin, so when SOFR moves, the bill moves with it.
          These loans <a href={DAY_COUNT} target="_blank" rel="noreferrer">usually count a year as 360 days</a>, so a full year at {formatYield(loan)} costs {formatYield((loan * 365) / 360)} of the loan.
        </p>
        <RingLink href="/deal-lab">See loans at work in the Deal lab</RingLink>
      </section>

      <section className="cr-band paper cr-bend cr-note">
        <Words className="cr-big">Why a DCM desk watches spreads</Words>
        <Months rank={spread.rank} history={spread.history} />
        <p className="cr-lede">
          DCM is debt capital markets: the desk that brings new bonds to investors. A new bond is priced as a Treasury yield plus a spread, so tight spreads and calm markets make it easier to bring a deal.
          In {monthYear(spread.now.date, "long")} the average spread was {Math.round(spread.now.spread * 10) / 10} bp. Of every 100 months since 1973, about {spread.rank} were this narrow or narrower. They are the dark bars.
        </p>
      </section>

      <section className="cr-band deep cr-arch cr-note cr-end">
        <Words className="cr-big">What to be careful about</Words>
        <Reveal as="ul" className="cr-ages">
          <li><b>{formatDate(rate.date)}</b><span>is the newest SOFR. One rate for each business day, out the next morning.</span></li>
          <li><b>{formatDate(week)}</b><span>is the newest week of the distress index. It comes out once a month.</span></li>
          <li><b>{monthYear(spread.now.date)}</b><span>is the newest month of the corporate spread.</span></li>
        </Reveal>
        <p className="cr-lede">
          These official series are daily, weekly or monthly, and they arrive with a delay. A desk would use live index spreads, which need a paid license to republish.
        </p>
        <p className="cr-sources">
          Corporate spread and excess bond premium: <a href="https://www.federalreserve.gov/econres/notes/feds-notes/updating-the-recession-risk-and-the-excess-bond-premium-20161006.html">Federal Reserve staff</a>.
          Distress index: <a href="https://www.newyorkfed.org/research/policy/cmdi">Corporate Bond Market Distress Index</a>, © {week.slice(0, 4)} Federal
          Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.
          SOFR and the target range are subject to the Terms of Use posted at newyorkfed.org. The New York Fed is not responsible
          for publication of SOFR by this site, does not sanction or endorse any particular republication, and has no liability for your use.
        </p>
      </section>
    </>
  );
}

/** A hundred bars, from the narrowest month to the widest. Each bar is the spread at that place in the order. */
function Months({ rank, history }: { rank: number; history: number[] }) {
  const sorted = [...history].sort((a, b) => a - b), most = sorted[sorted.length - 1];
  return (
    <Reveal className="cr-hundred" role="img" aria-label={`Of every 100 months since 1973, about ${rank} had an average spread as narrow as now or narrower`}>
      <div>
        {Array.from({ length: 100 }, (_, i) => {
          const spread = sorted[Math.floor(((i + 0.5) / 100) * sorted.length)];
          return <i key={i} className={i < rank ? "on" : ""} style={{ "--i": i, height: `${(spread / most) * 100}%` } as React.CSSProperties} />;
        })}
      </div>
      <p aria-hidden="true"><b style={{ width: `${rank}%` }}>{rank} of 100</b><span>Widest months</span></p>
    </Reveal>
  );
}
