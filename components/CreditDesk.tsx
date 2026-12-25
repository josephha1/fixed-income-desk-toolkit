"use client";

import { useMemo, useState } from "react";
import Hero from "./Hero";
import LineChart, { Legend, type Series } from "./LineChart";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { RECESSION_SOURCE, RECESSIONS } from "@/lib/recessions";

type Data = {
  funding: { date: string; sofr: number; low: number; high: number; volume: number | null }[];
  averages: Record<string, number | string>;
  premium: { date: string; spread: number; premium: number }[];
  distress: { date: string; market: number; ig: number; hy: number }[];
  percentiles: { spread: number; premium: number; ig: number; hy: number };
};

const time = (iso: string) => Date.parse(iso);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const day = (t: number) => formatDate(iso(t));
const month = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const year = (t: number) => iso(t).slice(0, 4);
const BANDS = RECESSIONS.map(([from, to]) => [time(from), time(to)] as [number, number]);

function yearTicks(from: string, to: string, gap: number) {
  const last = Number(to.slice(0, 4)), first = Number(from.slice(0, 4)) + 1;
  return Array.from({ length: last - first + 1 }, (_, i) => first + i)
    .filter((y) => (last - y) % gap === 0).map((y) => time(`${y}-01-01`));
}
function ordinal(n: number) {
  const end = n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${end}`;
}

export default function CreditDesk({ data }: { data: Data }) {
  const [since, setSince] = useState(1973);
  const rate = data.funding[data.funding.length - 1];
  const credit = data.premium[data.premium.length - 1];
  const distress = data.distress[data.distress.length - 1];
  const p = data.percentiles;
  const recession = <>Recession (<a href={RECESSION_SOURCE}>NBER</a>)</>;

  const spreads = useMemo<Series[]>(() => {
    const rows = data.premium.filter((r) => Number(r.date.slice(0, 4)) >= since);
    return [
      { name: "Corporate spread", color: "now", points: rows.map((r) => [time(r.date), r.spread]) },
      { name: "Excess bond premium", color: "then", points: rows.map((r) => [time(r.date), r.premium]) },
    ];
  }, [data, since]);
  const stress = useMemo<Series[]>(() => [
    { name: "Investment grade", color: "s1", points: data.distress.map((r) => [time(r.date), r.ig]) },
    { name: "High yield", color: "s2", points: data.distress.map((r) => [time(r.date), r.hy]) },
  ], [data]);
  const funding = useMemo<Series[]>(() => [
    { name: "SOFR", color: "now", points: data.funding.map((r) => [time(r.date), r.sofr]) },
    { name: "Fed target, top", color: "s2", step: true, points: data.funding.map((r) => [time(r.date), r.high]) },
    { name: "Fed target, bottom", color: "s1", step: true, points: data.funding.map((r) => [time(r.date), r.low]) },
  ], [data]);

  const [d30, d90] = [Number(data.averages["30"]), Number(data.averages["90"])];
  const trend = Math.abs(rate.sofr - d90) < 0.05 ? "close to" : rate.sofr > d90 ? "above" : "below";

  return (
    <>
      <Hero title="Credit conditions" image="fed" petals={10}>
        What cash costs overnight, and how much extra investors want for lending to companies.
      </Hero>
      <div className="tiles">
        <div className="tile"><span>SOFR</span><b>{formatYield(rate.sofr)}</b><small>{formatDate(rate.date)}</small></div>
        <div className="tile"><span>Fed target range</span><b>{rate.low.toFixed(2)}–{rate.high.toFixed(2)}%</b><small>Set by the Federal Reserve</small></div>
        <div className="tile"><span>Corporate spread</span><b>{formatBp(credit.spread).replace("+", "")}</b><small>{ordinal(p.spread)} percentile since 1973, {month(time(credit.date))}</small></div>
        <div className="tile"><span>High yield stress index</span><b>{distress.hy.toFixed(2)}</b><small>{ordinal(p.hy)} percentile since 2005, {formatDate(distress.date)}</small></div>
      </div>

      <section className="panel">
        <div className="title flush">
          <h2>What investors charge companies to borrow</h2>
          <div className="switch" role="group" aria-label="Start year">
            {[1973, 2000, 2015].map((y) => <button key={y} aria-pressed={y === since} onClick={() => setSince(y)}>Since {y}</button>)}
          </div>
        </div>
        <p className="lead">
          The corporate spread is the average extra yield over Treasuries. The excess bond premium is the part that
          default risk does not explain, so it measures appetite: below zero, investors are accepting less than usual.
        </p>
        <Legend series={spreads} bands={recession} />
        <LineChart label="Monthly corporate bond spread and excess bond premium" series={spreads} bands={BANDS} zero
          formatX={month} tickX={year} formatY={(v) => formatBp(v).replace("+", "")}
          xTicks={yearTicks(`${since}-01-01`, credit.date, since === 2015 ? 2 : 5)} height={320} />
      </section>

      <div className="grid even">
        <section className="panel">
          <h2>Is the bond market working?</h2>
          <p className="lead">The Corporate Bond Market Distress Index combines new deals, trading and pricing. Zero is calm and one is severe distress.</p>
          <Legend series={stress} bands={recession} />
          <LineChart label="Weekly corporate bond market distress index" series={stress} bands={BANDS} zero
            formatX={day} tickX={year} formatY={(v) => v.toFixed(2)} xTicks={yearTicks("2005-01-01", distress.date, 5)} />
        </section>
        <section className="panel">
          <h2>The base rate for loans</h2>
          <p className="lead">
            SOFR is the overnight cost of borrowing cash against Treasuries. It is now {trend} its 90-day average of{" "}
            {formatYield(d90)}. The 30-day average is {formatYield(d30)}.
          </p>
          <Legend series={funding} />
          <LineChart label="Weekly SOFR and the Federal Reserve target range" series={funding}
            formatX={day} tickX={year} formatY={(v) => `${v.toFixed(2)}%`} xTicks={yearTicks("2018-04-02", rate.date, 2)} />
        </section>
      </div>

      <section className="panel three">
        <div><h2>Why a LevFin desk watches SOFR</h2><p>A Term Loan B pays SOFR plus a margin. At SOFR + 350 bp, today&apos;s base rate gives {formatYield(rate.sofr + 3.5)}, before any fees.</p></div>
        <div><h2>Why a DCM desk watches spreads</h2><p>A new bond is priced as a Treasury yield plus a spread. Tight spreads and calm markets make it easier to bring a deal.</p></div>
        <div><h2>What to be careful about</h2><p>These official series are monthly or weekly and arrive with a delay. A desk would use live index spreads, which need a paid license to republish.</p></div>
      </section>
      <p className="lead">
        Corporate spread and excess bond premium: <a href="https://www.federalreserve.gov/econres/notes/feds-notes/updating-the-recession-risk-and-the-excess-bond-premium-20161006.html">Federal Reserve staff</a>.
        Distress index: <a href="https://www.newyorkfed.org/research/policy/cmdi">Corporate Bond Market Distress Index</a>, © {distress.date.slice(0, 4)} Federal
        Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.
        SOFR and the target range are subject to the Terms of Use posted at newyorkfed.org. The New York Fed is not responsible
        for publication of SOFR by this site, does not sanction or endorse any particular republication, and has no liability for your use.
      </p>
    </>
  );
}
