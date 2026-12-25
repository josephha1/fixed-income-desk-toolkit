"use client";

import { useMemo, useState } from "react";
import BondBoats from "./BondBoats";
import CurvePull from "./CurvePull";
import DotPlot from "./DotPlot";
import Hero from "./Hero";
import LineChart, { Legend, type Series } from "./LineChart";
import OutlookRange, { EXAMPLES } from "./OutlookRange";
import OutlookRecord from "./OutlookRecord";
import RecessionDial from "./RecessionDial";
import Reveal from "./Reveal";
import RingLink, { Ring } from "./RingLink";
import Slider from "./Slider";
import Term from "./Term";
import Words from "./Words";
import { usePython } from "@/lib/engine";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { signed } from "@/lib/money";
import {
  FAN_TENORS, long, monthYear, span, type Backtest, type Centre, type Fan, type FanTenor, type FedMark, type FutureCurve,
  type RealMonth, type Recession, type Returns, type Sep,
} from "@/lib/projections";
import { RECESSION_SOURCE, RECESSIONS } from "@/lib/recessions";
import type { Curve } from "@/lib/types";

type Props = {
  latest: Curve; history: Record<FanTenor, number[]>; past: Record<FanTenor, RealMonth[]>;
  /** How close the 3-month Treasury has stayed to the Fed's range, in points, in 9 weeks out of 10. */
  policyGap: { within: number; from: string };
  sep: Sep; recession: Recession; funding: { date: string; low: number; high: number };
  marketPath: (number | null)[]; backtest: Record<FanTenor, Backtest>;
  opening: { curve: FutureCurve; fan: Fan; returns: Returns };
};

const time = (iso: string) => Date.parse(iso + "T00:00:00Z");
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const BANDS = RECESSIONS.map(([from, to]) => [time(from), time(to)] as [number, number]);
const DECADES = Array.from({ length: 7 }, (_, i) => Date.UTC(1960 + i * 10, 0, 1));
const pct = (v: number) => `${v.toFixed(2)}%`;
const pair = (p: [number, number] | null) => (p == null ? "–" : p[0] === p[1] ? p[0].toFixed(1) : `${p[0].toFixed(1)} to ${p[1].toFixed(1)}`);
const gain = (v: number) => `${signed(v, 2)}%`;
const OPENING_SHIFT = 50; // bp, the same as in scripts/build_defaults.py
/** 50 -> "0.5 points", 100 -> "1 point" */
const points = (bp: number) => `${Math.abs(bp) / 100} ${Math.abs(bp) === 100 ? "point" : "points"}`;

export default function Projections(props: Props) {
  const { latest, opening, sep, recession } = props;
  const last = recession.series[recession.series.length - 1];
  const funds = sep.variables.find((v) => v.name === "Federal funds rate")!;
  const next = Math.min(1, sep.years.length - 2); // the first full year ahead
  const ten = opening.curve.points.find((p) => p.label === "10Y")!;
  const year = opening.fan.rows.find((r) => r.months === 12)!;
  const bond = opening.returns.bonds.find((b) => b.name === "10-year Treasury")!;
  const asks: [id: string, ask: string, answer: string, about: string][] = [
    ["price", "What is already in the price?", pct(ten.future), `the 10-year yield in 1 year, from today's prices. It is ${pct(ten.today)} now`],
    ["fed", "What does the Fed expect?", `${funds.median[next]?.toFixed(1)}%`, `the middle official's policy rate for the end of ${sep.years[next]}`],
    ["range", "How wrong could everyone be?", `${year.p10.toFixed(1)} to ${year.p90.toFixed(1)}%`, "where 8 in 10 made-up futures leave the 10-year yield in 1 year"],
    ["recession", "Could a recession come?", `${last[1].toFixed(0)}%`, `the odds for ${monthYear(last[0])}, from one model at the New York Fed`],
    ["view", "What if you are right?", gain(bond.total), `a 10-year Treasury over 1 year, if yields rise ${points(OPENING_SHIFT)}. Try your own view`],
  ];

  return (
    <>
      <Hero title={"Nobody\nknows the\nfuture."} image="boardroom">
        See what markets and the Fed expect from interest rates, how wrong they could be, and what your own view would earn.
      </Hero>
      <section className="ol-top" aria-label="The five questions on this page">
        <p className="ol-plain">
          <b>Nothing on this page is a forecast by this site, or advice.</b> It shows what others expect and how far rates have moved before.
          The numbers start from the Treasury curve of {formatDate(latest.date)}.
        </p>
        <Reveal as="ol" className="ol-asks">
          {asks.map(([id, ask, answer, about], i) => (
            <li key={id} style={{ "--i": i } as React.CSSProperties}>
              <a href={`#${id}`}><span>{ask}</span><b>{answer}</b><small>{about}</small><Ring /></a>
            </li>
          ))}
        </Reveal>
      </section>
      <Implied latest={latest} opening={opening.curve} />
      <FedPath {...props} />
      <Range {...props} opening={opening.fan} />
      <RecessionOdds recession={recession} />
      <YourView latest={latest} opening={opening.returns} />
      <section className="ol-notes">
        <div><h3>Three kinds of number</h3><p>An implied rate comes from prices. A projection is what Fed officials wrote down. A range is arithmetic on the past. None of them knows about news that has not happened.</p></div>
        <div><h3>Where it comes from</h3><p>
          Yields: <a href="https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics">US Treasury</a>.
          Fed projections: <a href={sep.url}>Summary of Economic Projections, {formatDate(sep.date)}</a>.
          Recession odds: <a href={recession.url}>The Yield Curve as a Leading Indicator, Federal Reserve Bank of New York</a>.
          Recession dates: <a href={RECESSION_SOURCE}>NBER</a>.
        </p></div>
        <div><h3>How fresh it is</h3><p>A script looks for new numbers on weekdays at about 9:20 AM, 4:20 PM and 6:20 PM New York time. The Treasury curve is daily, the recession model is monthly, and Fed officials publish projections four times a year. If a source fails, the last good numbers stay, with their date.</p></div>
        <div className="ol-links"><RingLink href="/methodology#projections">How each number is worked out</RingLink><RingLink href="/charts?line=10y&period=month&range=5y">Real 10-year candles, month by month</RingLink></div>
      </section>
    </>
  );
}

function Problem({ text }: { text: string | null }) {
  return text && <p className="problem" role="alert">{text}</p>;
}

function Implied({ latest, opening }: { latest: Curve; opening: FutureCurve }) {
  const [months, setMonths] = useState(12);
  const { result, error, ready } = usePython<FutureCurve>("future_curve", { par_yields: latest.yields, months }, opening);
  const names = result.points.map((p) => p.label);
  const series: Series[] = [
    { name: `Implied in ${span(months)}`, color: "now", points: result.points.map((p, i) => [i, p.future]) },
    { name: `Today, ${formatDate(latest.date)}`, color: "then", points: result.points.map((p, i) => [i, p.today]) },
  ];
  const find = (label: string) => result.points.find((p) => p.label === label)!;
  const two = find("2Y"), ten = find("10Y");

  return (
    <section className="ol-band deep" id="price">
      <div className="ol-head">
        <Words className="ol-ask">What is already in the price?</Words>
        <div>
          <p className="ol-answer" aria-live="polite">
            Treasuries are priced as if the 10-year yield will be <b>{pct(ten.future)}</b> in {span(months)}. It is <b className="quiet">{pct(ten.today)}</b> today.
          </p>
          <p className="ol-why">
            A <Term id="yield">yield</Term> is what a bond pays you for each year. Lending for ten years and lending for one year pay different rates today, and together they
            fix a rate for every year in between. Move the slider to see the whole <Term id="yield-curve">curve</Term> those rates add up to.
          </p>
        </div>
      </div>
      <Problem text={error} />
      <div className="ol-split">
        <div>
          <Legend series={series} />
          <LineChart label={`Treasury par yields today and implied in ${span(months)}`} series={series} height={380}
            formatX={(i) => `${names[i]} Treasury`} tickX={(i) => names[i]} formatY={pct} xTicks={names.map((_, i) => i)} />
          <p className="ol-how">How to read this: each point is a Treasury of one length, from 3 months to 20 years. White is today. Lime is what today&apos;s prices imply.</p>
        </div>
        <div>
          <Slider label="How far ahead" unit="months" value={months} min={3} max={60} step={3} disabled={!ready} onChange={setMonths} />
          <div className="presets">
            {[3, 6, 12, 24, 36, 60].map((m) => (
              <button key={m} className="btn" aria-pressed={m === months} disabled={!ready} onClick={() => setMonths(m)}>{span(m)}</button>
            ))}
          </div>
          <dl aria-live="polite">
            <dt>2-year yield</dt><dd>{pct(two.future)}, {formatBp((two.future - two.today) * 100)}</dd>
            <dt>10-year yield</dt><dd>{pct(ten.future)}, {formatBp((ten.future - ten.today) * 100)}</dd>
            <dt>10-year minus 2-year</dt><dd>{formatBp((ten.future - two.future) * 100)}</dd>
          </dl>
          <p className="ol-text">
            <b>Read it as a breakeven.</b> If this curve came true, every Treasury would earn the same as cash until then.
            For longer bonds to beat cash, yields must end up below this line.
          </p>
        </div>
      </div>
      <p className="ol-small">
        One basis point (bp) is 0.01%. Investors usually want extra pay for tying up money, called the <Term id="term-premium">term premium</Term>. It sits inside these rates, so a
        higher implied yield can be pay for risk and not a belief that yields will rise. The 30-year is left out because
        its future yield would need rates past 30 years, which Treasury does not publish.
      </p>
    </section>
  );
}

function FedPath({ sep, marketPath, latest, funding }: Props) {
  const funds = sep.variables.find((v) => v.name === "Federal funds rate")!;
  const middle = (funding.low + funding.high) / 2, bill = latest.yields["3M"];
  const people = sep.dots?.reduce((sum, [, counts]) => sum + counts[0], 0);
  const next = Math.min(1, sep.years.length - 2), median = funds.median[next], market = marketPath[next];

  return (
    <section className="ol-part" id="fed">
      <div className="ol-head">
        <Words className="ol-ask">What does the Fed expect?</Words>
        <div>
          <p className="ol-answer">
            The middle Fed official puts the policy rate at <b>{median?.toFixed(1)}%</b> at the end of {sep.years[next]}. It is <b className="quiet">{funding.low.toFixed(2)} to {pct(funding.high)}</b> now.
          </p>
          <p className="ol-why">
            Four times a year, each official writes down the <Term id="fed-funds">policy rate</Term> they think will be right at the end of each year. These answers are from {formatDate(sep.date)}.
            They are personal views, not a promise or a plan.
          </p>
        </div>
      </div>
      <div className="ol-split">
        <div className="panel">
          <div className="legend">
            {sep.dots && <span><i className="official" />One official</span>}
            <span><i className="then" />Middle answer, the median</span>
            <span><i className="box" />Without the 3 highest and 3 lowest</span>
            <span><i className="market" />What the market implies</span>
          </div>
          <DotPlot sep={sep} market={marketPath} />
        </div>
        <div>
          <h3>Fed against market</h3>
          <div className="scroll"><table>
            <thead><tr><th>End of</th><th>Fed</th><th>Market</th><th>Gap</th></tr></thead>
            <tbody>
              {marketPath.map((rate, i) => (
                <tr key={sep.years[i]}><td>{sep.years[i]}</td><td>{funds.median[i]?.toFixed(1)}%</td><td>{formatYield(rate)}</td>
                  <td>{rate == null || funds.median[i] == null ? "–" : formatBp(Math.round((rate - funds.median[i]!) * 100))}</td></tr>
              ))}
            </tbody>
          </table></div>
          <p className="ol-text">
            {market != null && median != null && <><b>These are two different rates.</b> </>}
            The market column is the 3-month Treasury rate implied at each year end. It stands in for fed funds futures, whose data needs a paid license.
          </p>
          {bill != null && (
            <p className="ol-text">
              They do not start level. The 3-month Treasury pays {pct(bill)} today, {formatBp(Math.round((bill - middle) * 100))} against
              the {middle.toFixed(3)}% middle of the Fed&apos;s range on {formatDate(funding.date)}. The market side also includes term premium.
            </p>
          )}
        </div>
      </div>
      <details className="ol-more">
        <summary>Growth, jobs and inflation: the full set of projections</summary>
        <div className="scroll"><table>
          <thead><tr><th>Percent</th><th>Measure</th>{sep.years.map((y) => <th key={y}>{y}</th>)}</tr></thead>
          <tbody>{sep.variables.flatMap((v) => [
            <tr key={v.name}><td><b>{v.name}</b></td><td>Median</td>{v.median.map((m, i) => <td key={i}><b>{m?.toFixed(1) ?? "–"}</b></td>)}</tr>,
            ...(v.before ? [<tr key={v.name + "before"}><td /><td>Median last time</td>{v.before.map((m, i) => <td key={i}>{m?.toFixed(1) ?? "–"}</td>)}</tr>] : []),
            <tr key={v.name + "central"}><td /><td>Central tendency</td>{v.central.map((p, i) => <td key={i}>{pair(p)}</td>)}</tr>,
            <tr key={v.name + "range"}><td /><td>Range</td>{v.range.map((p, i) => <td key={i}>{pair(p)}</td>)}</tr>,
          ])}</tbody>
        </table></div>
        <p className="ol-small">
          The median is the middle answer{people ? ` of ${people} officials for ${sep.years[0]}` : ""}, rounded to 0.1. The central tendency drops the three highest and three lowest.
          GDP and inflation are changes from fourth quarter to fourth quarter, unemployment is the fourth quarter average, and the funds rate is at year end.
          The Fed does not collect a longer run figure for core inflation.
        </p>
      </details>
    </section>
  );
}

function Range({ latest, history, past, policyGap, sep, funding, backtest, opening }: Omit<Props, "opening"> & { opening: Fan }) {
  const [tenor, setTenor] = useState<FanTenor>("10Y");
  const [months, setMonths] = useState(12);
  const [centre, setCentre] = useState<Centre>("today");
  const [implied, setImplied] = useState(false);
  const [fed, setFed] = useState(false);
  const [examples, setExamples] = useState<number | null>(null); // the seed of the example futures on show
  // Python works out all 24 months at once, so the slider only picks one of them and never has to wait.
  const { result: fan, error, ready } = usePython<Fan>(
    "fan_chart", { tenor, months: 24, centre, par_yields: latest.yields, history: history[tenor] }, opening,
  );
  const row = fan.rows.find((r) => r.months === months)!, now = latest.yields[fan.tenor]!;
  const name = `${long(fan.tenor)} Treasury yield`, showFed = fed && fan.tenor === "3M";

  // The Fed writes down year ends. The chart keeps those that fall on it.
  const marks = useMemo<FedMark[]>(() => {
    const funds = sep.variables.find((v) => v.name === "Federal funds rate")!;
    const until = day(time(latest.date) + 108 * 7 * 86_400_000);
    return sep.years.flatMap((year, i) => {
      const date = `${year}-12-31`, median = funds.median[i], range = funds.range[i];
      return /^\d{4}$/.test(year) && date > latest.date && date < until && median != null && range ? [{ date, median, low: range[0], high: range[1] }] : [];
    });
  }, [sep, latest]);
  const choose = (t: FanTenor) => { setTenor(t); if (t !== "3M") setFed(false); };

  const tested = backtest[fan.tenor], tests = tested.rows.filter((r) => r.centre === fan.centre);
  const test = tests.find((r) => r.months === months)!;
  const verdict = test.inside < 75 ? "So the range has been too narrow." : test.inside > 85 ? "So the range has been a little too wide." : "That is close to the 80% it claims.";

  return (
    <section className="ol-band deep" id="range">
      <div className="ol-head">
        <Words className="ol-ask">How wrong could everyone be?</Words>
        <div>
          <p className="ol-answer" aria-live="polite">
            Very. The {name} is <b className="quiet">{pct(now)}</b> today. In {span(months)}, 8 in 10 futures built from past moves end between <b>{pct(row.p10)}</b> and <b>{pct(row.p90)}</b>.
          </p>
          <p className="ol-why">
            Each future is made of 13-week pieces of real history since 2006, joined in any order. There are {fan.pieces.toLocaleString("en-US")} pieces to choose from,
            and the site counts every combination, so the answer never depends on luck. It assumes the future moves like the past, and it may not.
          </p>
        </div>
      </div>
      <Problem text={error} />
      <div className="ol-tools">
        <div className="switch" role="group" aria-label="Treasury">
          <span>Treasury</span>
          {FAN_TENORS.map((t) => <button key={t} aria-pressed={t === tenor} disabled={!ready} onClick={() => choose(t)}>{long(t)}</button>)}
        </div>
        <div className="switch" role="group" aria-label="Also show">
          <span>Also show</span>
          <button aria-pressed={implied} onClick={() => setImplied(!implied)}>What the market implies</button>
          <button aria-pressed={showFed} disabled={!ready} onClick={() => { if (!showFed) setTenor("3M"); setFed(!showFed); }}>What Fed officials wrote down</button>
          <button aria-pressed={examples != null} onClick={() => setExamples(examples == null ? 1 : null)}>{EXAMPLES} example futures</button>
        </div>
      </div>
      <OutlookRange fan={fan} past={past[fan.tenor]} history={history[fan.tenor]} start={latest.date} now={now} months={months} onMonths={setMonths}
        implied={implied} fed={showFed ? marks : null} examples={examples} />
      <div className="legend">
        <span><i className="candle up" />A real month, yield rose</span>
        <span><i className="candle down" />A real month, yield fell</span>
        <span><i className="ol-could-key" />A range. The box holds half of all futures, the line 8 in 10</span>
        {implied && <span><i className="market" />{name} the market implies</span>}
        {showFed && <span><i className="ol-fed-key" />Fed officials&apos; policy rate: middle answer, lowest and highest</span>}
        {examples != null && <span><i className="ol-example-key" />Example futures, not forecasts</span>}
      </div>
      <p className="ol-how" aria-live="polite">
        How to read this: solid candles are real months, from the yield at the start to the yield at the end. Hatched ones are ranges for the months ahead, and nothing in them has happened.
        {showFed && ` The Fed's marks are a different rate: its overnight policy rate, ${funding.low.toFixed(2)} to ${pct(funding.high)} now. They fit on this scale because the 3-month Treasury has stayed within ${policyGap.within.toFixed(2)} points of the middle of the Fed's range in 9 weeks out of 10 since ${monthYear(policyGap.from)}.`}
        {examples != null && " Each thin line joins random 13-week pieces of the past, so some end outside the ranges."}
      </p>
      <div className="ol-pair">
        <div>
          <Slider label="How far ahead" unit="months" value={months} min={3} max={24} step={3} onChange={(m) => setMonths(Math.round(m / 3) * 3)} />
          <p className="ol-text" aria-live="polite">
            Half of the futures end between <b>{pct(row.p25)}</b> and <b>{pct(row.p75)}</b>. The market implies {pct(row.implied)}.
          </p>
          <div className="switch" role="group" aria-label="Build the ranges around">
            <span>Build the ranges around</span>
            <button aria-pressed={centre === "today"} disabled={!ready} onClick={() => setCentre("today")}>Today&apos;s yield</button>
            <button aria-pressed={centre === "forward"} disabled={!ready} onClick={() => setCentre("forward")}>What the market implies</button>
          </div>
          {examples != null && <button className="btn" onClick={() => setExamples(examples + 1)}>Draw {EXAMPLES} others</button>}
        </div>
        <div>
          <h3>Did it work before?</h3>
          <p className="ol-text">
            We stood on {test.tests} past dates from {monthYear(tested.starts[0])} on, used only what was known then, and waited {span(months)}.
            The yield ended inside the range <b>{test.inside.toFixed(0)}%</b> of the time. {verdict}
          </p>
          <OutlookRecord starts={tested.starts.slice(0, test.tests)} record={test.record}
            label={`Of ${test.tests} past start dates, the yield ended above the range ${test.above} times and below it ${test.below} times.`} />
          <p className="ol-small">
            One bar for each start date. The misses come in runs, because dates four weeks apart share most of their future. This is worth only about {test.separate} separate tests.
          </p>
        </div>
      </div>
      <details className="ol-more">
        <summary>The back-test in full</summary>
        <div className="scroll"><table className="hits">
          <thead><tr><th>Inside the 80% range</th>{tests.map((r) => <th key={r.months}>{r.months} months</th>)}</tr></thead>
          <tbody>{FAN_TENORS.map((t) => (
            <tr key={t}><td>{long(t)} yield</td>{backtest[t].rows.filter((r) => r.centre === fan.centre).map((r) => (
              <td key={r.months} className={t === fan.tenor && r.months === months ? "on" : ""}>{r.inside.toFixed(0)}%</td>
            ))}</tr>
          ))}</tbody>
        </table></div>
        <p className="ol-small">
          A perfect range would score 80% everywhere. Here the ranges are built around {fan.centre === "today" ? "the yield on the start date" : "the yield that the market implied on the start date"}.
          The average past change is taken out, so an old trend is not carried forward. Nothing stops a yield from going below zero, so very low yields can.
          {fan.tenor === "30Y" ? " A 30-year yield implied for later needs rates past 30 years, so the last rate is held flat." : ""}
        </p>
      </details>
    </section>
  );
}

function RecessionOdds({ recession: r }: { recession: Recession }) {
  const series: Series[] = useMemo(
    () => [{ name: "Probability", color: "now", points: r.series.map(([d, p]) => [time(d), p]) }], [r],
  );
  const [index, setIndex] = useState(r.series.length - 1);
  const last = r.series[r.series.length - 1];
  const markers = useMemo(() => [time(r.series[index][0])], [r, index]);
  const peak = r.series.filter(([d]) => d >= "2022").reduce((a, b) => (b[1] > a[1] ? b : a));
  const latestRecession = r.record[r.record.length - 1];
  const falseAlarm = peak[1] > 50 && latestRecession.end < "2022" && !r.in_recession;
  const strong = r.record.filter((x) => x.highest > 50).length;

  return (
    <section className="ol-part" id="recession">
      <div className="ol-head">
        <Words className="ol-ask">Could a recession come?</Words>
        <div>
          <p className="ol-answer">
            One always could. A model at the New York Fed puts the odds at <b>{last[1].toFixed(0)}%</b> for {monthYear(last[0])}.
          </p>
          <p className="ol-why">
            It looks at one number, the 10-year yield minus the 3-month yield, and turns it into the chance that the US is in recession 12 months later.
            The gap averaged {r.spread.toFixed(2)} points in {monthYear(r.through)}. When short rates pay more than long ones, the <Term id="inversion">curve is inverted</Term> and the odds go up.
          </p>
        </div>
      </div>
      <div className="panel">
        <RecessionDial series={r.series} through={r.through} peak={peak} index={index} onChange={setIndex} />
        <Legend series={series} bands={<>Recession (<a href={RECESSION_SOURCE}>NBER</a>)</>} />
        <LineChart label="Probability of a US recession, predicted 12 months earlier" series={series} bands={BANDS} markers={markers} height={320} zero
          formatX={(ms) => monthYear(day(ms))} tickX={(ms) => String(new Date(ms).getUTCFullYear())} formatY={(v) => `${v.toFixed(0)}%`} xTicks={DECADES} />
        <p className="ol-how">How to read this: each point sits on the month being predicted, and the curve behind it is from a year earlier. The dotted line is the month on the dial.</p>
      </div>
      <div className="ol-pair even">
        {falseAlarm && (
          <p className="ol-text">
            <b>Its last alarm has not come true.</b> After the curve inverted in 2022, the odds reached {peak[1].toFixed(0)}% for {monthYear(peak[0])}.
            The NBER, which dates US recessions, has found none since the one that ended in {monthYear(latestRecession.end)}.
          </p>
        )}
        <p className="ol-text"><b>It has missed the other way too.</b> Its reading went above 50% in only {strong} of the last {r.record.length} recessions. It is one model. Source: <a href={r.url}>Federal Reserve Bank of New York</a>.</p>
      </div>
      <details className="ol-more">
        <summary>What it said before each recession</summary>
        <div className="scroll"><table>
          <thead><tr><th>Recession months</th><th>Odds for the first month</th><th>Highest odds during it</th></tr></thead>
          <tbody>{r.record.map((x) => (
            <tr key={x.start}><td>{monthYear(x.start)} to {monthYear(x.end)}</td><td>{x.first.toFixed(0)}%</td><td>{x.highest.toFixed(0)}%</td></tr>
          ))}</tbody>
        </table></div>
        <p className="ol-small">The New York Fed&apos;s file counts a recession from the month after the economy peaked. The odds are its published figures.</p>
      </details>
    </section>
  );
}

function YourView({ latest, opening }: { latest: Curve; opening: Returns }) {
  const [shift, setShift] = useState(OPENING_SHIFT);
  const [spread, setSpread] = useState(25);
  const [months, setMonths] = useState(12);
  const { result, error, ready } = usePython<Returns>(
    "scenario_returns", { par_yields: latest.yields, months, yield_bp: shift, spread_bp: spread }, opening,
  );
  const ten = result.bonds.find((b) => b.name === "10-year Treasury")!;
  const view = shift === 0 ? "stay where they are" : `${shift > 0 ? "rise" : "fall"} ${points(shift)}`;

  return (
    <section className="ol-band lime" id="view">
      <div className="ol-head">
        <Words className="ol-ask">What if you are right?</Words>
        <div>
          <p className="ol-answer" aria-live="polite">
            If Treasury yields {view} over {span(months)}, a 10-year Treasury returns <b>{gain(ten.total)}</b>. Rolling short Treasury bills returns <b>{gain(result.cash)}</b>.
          </p>
          <p className="ol-why">
            When yields rise, the price of a bond you own falls. Pull the curve to where you think yields will go, and see what each bond would earn and how much room it leaves you to be wrong.
          </p>
        </div>
      </div>
      <Problem text={error} />
      <div className="ol-pair even">
        <div className="panel">
          <h3>Pull the curve</h3>
          <div className="legend"><span><i className="then" />Today</span><span><i className="now" />Your view</span></div>
          <CurvePull latest={latest} shift={shift} min={-200} max={200} step={5} disabled={!ready} onChange={setShift} />
        </div>
        <div className="panel">
          <h3>Total return over {span(months)}</h3>
          <div className="legend"><span><i className="zero-key" />Waterline, 0%</span><span><i className="bills" />Treasury bills, {gain(result.cash)}</span></div>
          <BondBoats returns={result} />
        </div>
      </div>
      <div className="ol-sliders">
        <Slider label="Treasury yields change by" unit="bp" value={shift} min={-200} max={200} step={5} disabled={!ready} onChange={setShift} />
        <Slider label="Corporate spread changes by" unit="bp" value={spread} min={-100} max={300} step={5} disabled={!ready} onChange={setSpread} />
        <Slider label="Over" unit="months" value={months} min={3} max={24} step={3} disabled={!ready} onChange={setMonths} />
      </div>
      <div className="presets">
        <button className="btn" disabled={!ready} onClick={() => { setShift(0); setSpread(0); }}>Nothing changes</button>
        <button className="btn" disabled={!ready} onClick={() => { setShift(100); setSpread(0); }}>Yields up 1 point</button>
        <button className="btn" disabled={!ready} onClick={() => { setShift(-100); setSpread(150); }}>Yields down, spreads up</button>
      </div>
      <p className="ol-text">
        How to read the boats: the deck sits at the bond&apos;s total return. Above the waterline is a gain. Below it is a loss, and the hull is hatched.
        A bigger boat is a longer bond, which moves further when yields change. The boat with the square sail is a made-up corporate bond, and
        only that one feels the <Term id="spread">spread</Term>. One hundred bp is one point.
      </p>
      <details className="ol-more">
        <summary>Where each return comes from</summary>
        <div className="scroll"><table>
          <thead><tr><th>Bond</th><th>Yield now</th><th>Carry</th><th>Roll-down</th><th>Yield change</th><th>Spread change</th><th>Total</th><th>Breakeven to zero</th><th>Breakeven to bills</th></tr></thead>
          <tbody>{result.bonds.map((b) => (
            <tr key={b.name}><td>{b.name}</td><td>{pct(b.yield)}</td><td>{gain(b.carry)}</td><td>{gain(b.roll_down)}</td><td>{gain(b.yields)}</td><td>{gain(b.spread)}</td>
              <td className={b.total < 0 ? "down" : ""}><b>{gain(b.total)}</b></td>
              <td>{b.breakeven == null ? "Matures" : formatBp(Math.round(b.breakeven))}</td><td>{b.breakeven_cash == null ? "Matures" : formatBp(Math.round(b.breakeven_cash))}</td></tr>
          ))}</tbody>
        </table></div>
        <p className="ol-small">
          <Term id="carry">Carry</Term> is coupon income, with coupons reinvested at the short rates today&apos;s curve implies. <Term id="roll-down">Roll-down</Term> is the gain or loss from the bond getting
          shorter on an unchanged curve. Breakeven to zero is how far its yield can rise before you lose money. Breakeven to bills is how far it can rise
          before Treasury bills would have been better.
        </p>
        <p className="ol-small">
          All maturities move by the same amount. Each bond starts at 100. The corporate bond is made up: 10 years, at 1.50 points over Treasuries, with no default.
          Dealing costs, taxes and financing are left out.
        </p>
      </details>
    </section>
  );
}
