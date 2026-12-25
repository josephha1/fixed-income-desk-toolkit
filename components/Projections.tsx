"use client";

import { useMemo, useState } from "react";
import DotPlot from "./DotPlot";
import Hero from "./Hero";
import LineChart, { Legend, type Series } from "./LineChart";
import Slider from "./Slider";
import { usePython } from "@/lib/engine";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { signed } from "@/lib/money";
import {
  FAN_TENORS, monthYear, span, type Backtest, type Centre, type Fan, type FanTenor, type FutureCurve,
  type Recession, type Returns, type Sep,
} from "@/lib/projections";
import { RECESSION_SOURCE, RECESSIONS } from "@/lib/recessions";
import type { Curve } from "@/lib/types";

type Props = {
  latest: Curve; history: Record<string, number[]>; recentDates: string[];
  sep: Sep; recession: Recession; funding: { date: string; low: number; high: number };
  marketPath: (number | null)[]; backtest: Record<FanTenor, Backtest>;
  opening: { curve: FutureCurve; fan: Fan; returns: Returns };
};

const time = (iso: string) => Date.parse(iso + "T00:00:00Z");
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const WEEK = 7 * 86_400_000;
const BANDS = RECESSIONS.map(([from, to]) => [time(from), time(to)] as [number, number]);
const DECADES = Array.from({ length: 7 }, (_, i) => Date.UTC(1960 + i * 10, 0, 1));
const pct = (v: number) => `${v.toFixed(2)}%`;
const pair = (p: [number, number] | null) => (p == null ? "–" : p[0] === p[1] ? p[0].toFixed(1) : `${p[0].toFixed(1)} to ${p[1].toFixed(1)}`);
const gain = (v: number) => `${signed(v, 2)}%`;

export default function Projections(props: Props) {
  const { latest, opening } = props;
  const last = props.recession.series[props.recession.series.length - 1];
  const funds = props.sep.variables.find((v) => v.name === "Federal funds rate")!;
  const next = Math.min(1, props.sep.years.length - 2); // the first full year ahead
  const ten = opening.curve.points.find((p) => p.label === "10Y")!;
  const end = opening.fan.rows[opening.fan.rows.length - 1];

  return (
    <>
      <Hero title={"Nobody\nknows the\nfuture."} image="exchange">
        What markets and the Fed imply about future rates, how wrong a range can be, and a place to test your own view.
      </Hero>
      <p className="move">
        <b>Nothing on this page is a forecast by this site, or advice.</b> Each part answers a different question, from
        the Treasury curve of {formatDate(latest.date)}.
      </p>
      <div className="tiles">
        <a className="tile" href="#implied"><span>10-year, implied in 1 year</span><b>{pct(ten.future)}</b><small>{pct(ten.today)} today</small></a>
        <a className="tile" href="#fed"><span>Fed officials, end of {props.sep.years[next]}</span><b>{funds.median[next]?.toFixed(1)}%</b><small>median federal funds rate</small></a>
        <a className="tile" href="#range"><span>10-year, 80% range in 1 year</span><b>{end[2].toFixed(1)}–{end[5].toFixed(1)}%</b><small>from past moves</small></a>
        <a className="tile" href="#recession"><span>Recession model, {monthYear(last[0])}</span><b>{last[1].toFixed(0)}%</b><small>New York Fed, one model</small></a>
      </div>
      <Implied latest={latest} opening={opening.curve} />
      <FedPath {...props} />
      <Range {...props} opening={opening.fan} />
      <RecessionOdds recession={props.recession} />
      <YourView latest={latest} opening={opening.returns} />
      <section className="panel three">
        <div><h2>Three kinds of number</h2><p>An implied rate is a breakeven from prices. A projection is what Fed officials wrote down. A range is arithmetic on the past. None of them knows about news that has not happened.</p></div>
        <div><h2>Where it comes from</h2><p>
          Yields: <a href="https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics">US Treasury</a>.
          Fed projections: <a href={props.sep.url}>Summary of Economic Projections, {formatDate(props.sep.date)}</a>.
          Recession probability: <a href={props.recession.url}>The Yield Curve as a Leading Indicator, Federal Reserve Bank of New York</a>.
          Recession dates: <a href={RECESSION_SOURCE}>NBER</a>.
        </p></div>
        <div><h2>How fresh it is</h2><p>A script checks every source each weekday. The Treasury curve is daily, the recession model is monthly, and Fed officials publish projections four times a year. If a source fails, the last good numbers stay, with their date.</p></div>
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
    { name: "Today", color: "then", points: result.points.map((p, i) => [i, p.today]) },
  ];
  const find = (label: string) => result.points.find((p) => p.label === label)!;
  const two = find("2Y"), ten = find("10Y");

  return (
    <>
      <div className="part" id="implied">
        <h2>What the market has built in</h2>
        <p>Today&apos;s curve already contains a rate for every future period. Move the slider to see the whole curve those rates add up to.</p>
      </div>
      <Problem text={error} />
      <div className="grid">
        <section className="panel">
          <Legend series={series} />
          <LineChart label={`Treasury par yields today and implied in ${span(months)}`} series={series} height={360}
            formatX={(i) => `${names[i]} Treasury`} tickX={(i) => names[i]} formatY={pct} xTicks={names.map((_, i) => i)} />
        </section>
        <aside className="panel">
          <h2>How far ahead</h2>
          <Slider label="From now" unit="months" value={months} min={0} max={60} step={3} disabled={!ready} onChange={setMonths} />
          <div className="presets">
            {[3, 6, 12, 24, 36, 60].map((m) => (
              <button key={m} className="btn" aria-pressed={m === months} disabled={!ready} onClick={() => setMonths(m)}>{m < 12 ? `${m}M` : `${m / 12}Y`}</button>
            ))}
          </div>
          <dl aria-live="polite">
            <dt>2-year yield</dt><dd>{pct(two.future)}, {formatBp((two.future - two.today) * 100)}</dd>
            <dt>10-year yield</dt><dd>{pct(ten.future)}, {formatBp((ten.future - ten.today) * 100)}</dd>
            <dt>2s10s slope</dt><dd>{formatBp((ten.future - two.future) * 100)}</dd>
          </dl>
          <p>
            <b>Read it as a breakeven.</b> If this curve came true, every Treasury would earn the same as cash until then.
            For longer bonds to beat cash, yields must end up below this line.
          </p>
        </aside>
      </div>
      <p className="lead">
        Investors usually want extra pay for tying up money, called the term premium. It sits inside these rates, so a
        higher implied yield can be pay for risk and not a belief that yields will rise. The 30-year is left out because
        its future yield would need rates past 30 years, which Treasury does not publish.
      </p>
    </>
  );
}

function FedPath({ sep, marketPath, latest, funding }: Props) {
  const funds = sep.variables.find((v) => v.name === "Federal funds rate")!;
  const middle = (funding.low + funding.high) / 2, bill = latest.yields["3M"];
  const people = sep.dots?.reduce((sum, [, counts]) => sum + counts[0], 0);

  return (
    <>
      <div className="part" id="fed">
        <h2>What the Fed projects</h2>
        <p>Four times a year, each Fed official writes down where rates and the economy should go. These are from {formatDate(sep.date)}. They are personal views, not a promise or a plan.</p>
      </div>
      <div className="grid">
        <section className="panel">
          <div className="legend">
            {sep.dots && <span><i className="official" />One official</span>}
            <span><i className="then" />Fed median</span>
            <span><i className="box" />Central tendency</span>
            <span><i className="market" />Market implied</span>
          </div>
          <DotPlot sep={sep} market={marketPath} />
        </section>
        <aside className="panel">
          <h2>Fed against market</h2>
          <div className="scroll"><table>
            <thead><tr><th>End of</th><th>Fed</th><th>Market</th><th>Gap</th></tr></thead>
            <tbody>
              {marketPath.map((market, i) => (
                <tr key={sep.years[i]}><td>{sep.years[i]}</td><td>{funds.median[i]?.toFixed(1)}%</td><td>{formatYield(market)}</td>
                  <td>{market == null || funds.median[i] == null ? "–" : formatBp(Math.round((market - funds.median[i]!) * 100))}</td></tr>
              ))}
            </tbody>
          </table></div>
          <p>Published Fed medians are rounded to 0.1. The market column is the 3-month Treasury rate implied at each year end. It stands in for fed funds futures, whose data needs a paid license.</p>
          {bill != null && (
            <p>
              The two do not start level. The 3-month Treasury pays {pct(bill)} today, {formatBp(Math.round((bill - middle) * 100))} against
              the {middle.toFixed(3)}% middle of the Fed&apos;s range on {formatDate(funding.date)}. The market side also includes term premium.
            </p>
          )}
        </aside>
      </div>
      <section className="panel">
        <h2>The full set of projections</h2>
        <div className="scroll"><table>
          <thead><tr><th>Percent</th><th>Measure</th>{sep.years.map((y) => <th key={y}>{y}</th>)}</tr></thead>
          <tbody>{sep.variables.flatMap((v) => [
            <tr key={v.name}><td><b>{v.name}</b></td><td>Median</td>{v.median.map((m, i) => <td key={i}><b>{m?.toFixed(1) ?? "–"}</b></td>)}</tr>,
            ...(v.before ? [<tr key={v.name + "before"}><td /><td>Median last time</td>{v.before.map((m, i) => <td key={i}>{m?.toFixed(1) ?? "–"}</td>)}</tr>] : []),
            <tr key={v.name + "central"}><td /><td>Central tendency</td>{v.central.map((p, i) => <td key={i}>{pair(p)}</td>)}</tr>,
            <tr key={v.name + "range"}><td /><td>Range</td>{v.range.map((p, i) => <td key={i}>{pair(p)}</td>)}</tr>,
          ])}</tbody>
        </table></div>
        <p className="lead">
          The median is the middle answer{people ? ` of ${people} officials for ${sep.years[0]}` : ""}. The central tendency drops the three highest and three lowest.
          GDP and inflation are changes from fourth quarter to fourth quarter, unemployment is the fourth quarter average, and the funds rate is at year end.
          The Fed does not collect a longer run figure for core inflation.
        </p>
      </section>
    </>
  );
}

function Range({ latest, history, recentDates, backtest, opening }: Omit<Props, "opening"> & { opening: Fan }) {
  const [tenor, setTenor] = useState<FanTenor>("10Y");
  const [months, setMonths] = useState(12);
  const [centre, setCentre] = useState<Centre>("today");
  const { result, error, ready } = usePython<Fan>(
    "fan_chart", { tenor, months, centre, par_yields: latest.yields, history: history[tenor] }, opening,
  );

  const { series, areas, ticks } = useMemo(() => {
    const start = time(latest.date);
    const at = result.rows.map(([week, ...values]) => [start + week * WEEK, ...values]);
    const past = history[tenor].slice(-recentDates.length).map((v, i) => [time(recentDates[i]), v] as [number, number]);
    const line = (name: string, color: string, column: number): Series => ({ name, color, points: at.map((row) => [row[0], row[column]]) });
    const finish = at[at.length - 1][0], ticks = [];
    for (let year = new Date(past[0][0]).getUTCFullYear(); year <= new Date(finish).getUTCFullYear(); year++) {
      for (const month of [0, 6]) ticks.push(Date.UTC(year, month, 1));
    }
    return {
      series: [
        { name: "Actual", color: "then", points: past }, line("Centre", "now", 1),
        line("90% are below", "edge", 5), line("75% are below", "edge", 4), line("25% are below", "edge", 3), line("10% are below", "edge", 2),
      ],
      areas: [
        { color: "fan80", points: at.map((r) => [r[0], r[2], r[5]] as [number, number, number]) },
        { color: "fan50", points: at.map((r) => [r[0], r[3], r[4]] as [number, number, number]) },
      ],
      ticks: ticks.filter((t) => t >= past[0][0] && t <= finish),
    };
  }, [result, history, tenor, recentDates, latest.date]);

  const end = result.rows[result.rows.length - 1];
  const test = backtest[tenor].rows.find((r) => r.centre === centre && r.months === months)!;
  const verdict = test.inside < 75 ? "The band was too narrow." : test.inside > 85 ? "The band was a little too wide." : "That is close to the 80% it claims.";
  const lengths = backtest[tenor].rows.filter((r) => r.centre === centre).map((r) => r.months);

  return (
    <>
      <div className="part" id="range">
        <h2>How far it could wander</h2>
        <p>
          This range comes from history alone. It cuts {Math.floor(result.weeks_of_history / 52)} years of weekly yield changes
          into 13-week pieces, joins random pieces into 1,000 made-up futures, and marks where they end up.
        </p>
      </div>
      <Problem text={error} />
      <div className="grid">
        <section className="panel">
          <div className="legend">
            <span><i className="then" />Actual</span><span><i className="now" />{centre === "today" ? "Today's yield, held" : "Implied by the curve"}</span>
            <span><i className="fan50" />50% of paths</span><span><i className="fan80" />80% of paths</span>
          </div>
          <LineChart label={`${tenor} Treasury yield with a simulated range for ${span(months)}`} series={series} areas={areas} height={470}
            formatX={(ms) => formatDate(day(ms))} tickX={(ms) => (new Date(ms).getUTCMonth() ? "Jul" : day(ms).slice(0, 4))} formatY={pct} xTicks={ticks} />
        </section>
        <aside className="panel">
          <div className="switch" role="group" aria-label="Yield">
            <span>Yield</span>
            {FAN_TENORS.map((t) => <button key={t} aria-pressed={t === tenor} disabled={!ready} onClick={() => setTenor(t)}>{t}</button>)}
          </div>
          <div className="switch" role="group" aria-label="Centre the range on">
            <span>Centre</span>
            <button aria-pressed={centre === "today"} disabled={!ready} onClick={() => setCentre("today")}>Today</button>
            <button aria-pressed={centre === "forward"} disabled={!ready} onClick={() => setCentre("forward")}>Forward</button>
          </div>
          <Slider label="How far ahead" unit="months" value={months} min={3} max={24} step={3} disabled={!ready} onChange={setMonths} />
          <p className="formula" aria-live="polite"><b>{end[2].toFixed(2)} to {end[5].toFixed(2)}%</b><br />holds 80% of paths in {span(months)}</p>
          <h3>Did it work before?</h3>
          <p>
            Run on {test.tests} past dates since {formatDate(backtest[tenor].from)}, using only data known by then, the band
            held the real yield <b>{test.inside.toFixed(0)}%</b> of the time. {verdict} It missed {test.above} times above and {test.below} below.
          </p>
          <p>The dates overlap, so this is worth only about {test.separate} separate tests.</p>
        </aside>
      </div>
      <section className="panel">
        <h2>The back-test in full</h2>
        <div className="scroll"><table className="hits">
          <thead><tr><th>Inside the 80% band</th>{lengths.map((m) => <th key={m}>{m}M</th>)}</tr></thead>
          <tbody>{FAN_TENORS.map((t) => (
            <tr key={t}><td>{t} yield</td>{backtest[t].rows.filter((r) => r.centre === centre).map((r) => (
              <td key={r.months} className={t === tenor && r.months === months ? "on" : ""}>{r.inside.toFixed(0)}%</td>
            ))}</tr>
          ))}</tbody>
        </table></div>
        <p className="lead">
          A perfect band would score 80% everywhere. This table is centred on {centre === "today" ? "the yield on the start date" : "the forward on the start date"}.
          The simulation assumes the future moves like the past since 2006, removes the past trend, and puts no floor under yields, so very low yields can go below zero.
          {tenor === "30Y" && centre === "forward" ? " The 30-year forward needs rates past 30 years, so the last zero rate is held flat." : ""}
        </p>
      </section>
    </>
  );
}

function RecessionOdds({ recession: r }: { recession: Recession }) {
  const series: Series[] = useMemo(
    () => [{ name: "Probability", color: "now", points: r.series.map(([d, p]) => [time(d), p]) }], [r],
  );
  const last = r.series[r.series.length - 1];
  const peak = r.series.filter(([d]) => d >= "2022").reduce((a, b) => (b[1] > a[1] ? b : a));
  const latestRecession = r.record[r.record.length - 1];
  const falseAlarm = peak[1] > 50 && latestRecession.end < "2022" && !r.in_recession;
  const strong = r.record.filter((x) => x.highest > 50).length;

  return (
    <>
      <div className="part" id="recession">
        <h2>Recession odds from the curve</h2>
        <p>The New York Fed turns one number, the 10-year yield minus the 3-month yield, into the chance that the US is in recession 12 months later.</p>
      </div>
      <div className="grid">
        <section className="panel">
          <Legend series={series} bands={<>Recession (<a href={RECESSION_SOURCE}>NBER</a>)</>} />
          <LineChart label="Probability of a US recession, predicted 12 months earlier" series={series} bands={BANDS} height={360} zero
            formatX={(ms) => monthYear(day(ms))} tickX={(ms) => String(new Date(ms).getUTCFullYear())} formatY={(v) => `${v.toFixed(0)}%`} xTicks={DECADES} />
          <p className="lead">Each point sits on the month being predicted. The curve behind it is from a year earlier.</p>
        </section>
        <aside className="panel">
          <p className="formula"><b>{last[1].toFixed(1)}%</b><br />chance of recession in {monthYear(last[0])}</p>
          <p>From the {monthYear(r.through)} average gap of {r.spread.toFixed(2)} points between the 10-year and the 3-month.</p>
          <h3>Its record</h3>
          {falseAlarm && (
            <p>
              <b>It is one model, and its last alarm has not come true.</b> After the curve inverted in 2022, it reached {peak[1].toFixed(0)}% for {monthYear(peak[0])}.
              The NBER has dated no recession since the one that ended in {monthYear(latestRecession.end)}.
            </p>
          )}
          <p>It has missed the other way too. Its reading went above 50% in only {strong} of the last {r.record.length} recessions.</p>
          <p>Source: <a href={r.url}>The Yield Curve as a Leading Indicator</a>, Federal Reserve Bank of New York.</p>
        </aside>
      </div>
      <details className="panel">
        <summary>What it said before each recession</summary>
        <div className="scroll"><table>
          <thead><tr><th>Recession months</th><th>Odds for the first month</th><th>Highest odds during it</th></tr></thead>
          <tbody>{r.record.map((x) => (
            <tr key={x.start}><td>{monthYear(x.start)} to {monthYear(x.end)}</td><td>{x.first.toFixed(0)}%</td><td>{x.highest.toFixed(0)}%</td></tr>
          ))}</tbody>
        </table></div>
        <p className="lead">The New York Fed&apos;s file counts a recession from the month after the economy peaked. The odds are its published figures.</p>
      </details>
    </>
  );
}

function YourView({ latest, opening }: { latest: Curve; opening: Returns }) {
  const [shift, setShift] = useState(50);
  const [spread, setSpread] = useState(25);
  const [months, setMonths] = useState(12);
  const { result, error, ready } = usePython<Returns>(
    "scenario_returns", { par_yields: latest.yields, months, yield_bp: shift, spread_bp: spread }, opening,
  );
  const low = Math.min(0, ...result.bonds.map((b) => b.total)), high = Math.max(0, ...result.bonds.map((b) => b.total));
  const at = (v: number) => ((v - low) / (high - low || 1)) * 100;

  return (
    <>
      <div className="part" id="view">
        <h2>Your view</h2>
        <p>Pick what you think happens to yields. See what each bond would return if you were right, and how much room it leaves you to be wrong.</p>
      </div>
      <Problem text={error} />
      <div className="grid inputs">
        <section className="panel">
          <Slider label="Treasury yields change by" unit="bp" value={shift} min={-200} max={200} step={5} disabled={!ready} onChange={setShift} />
          <Slider label="Corporate spread changes by" unit="bp" value={spread} min={-100} max={300} step={5} disabled={!ready} onChange={setSpread} />
          <Slider label="Over" unit="months" value={months} min={3} max={24} step={3} disabled={!ready} onChange={setMonths} />
          <div className="presets">
            <button className="btn" disabled={!ready} onClick={() => { setShift(0); setSpread(0); }}>Nothing changes</button>
            <button className="btn" disabled={!ready} onClick={() => { setShift(100); setSpread(0); }}>Yields up 1 point</button>
            <button className="btn" disabled={!ready} onClick={() => { setShift(-100); setSpread(150); }}>Yields down, spreads up</button>
          </div>
        </section>
        <section className="panel">
          <h2>Total return over {span(months)}</h2>
          <div className="returns" aria-live="polite">
            {result.bonds.map((b) => (
              <div key={b.name}>
                <span>{b.name}</span>
                <span className="track">
                  <i className={b.total < 0 ? "loss" : ""} style={{ left: `${at(Math.min(0, b.total))}%`, width: `${at(Math.abs(b.total) + low)}%` }} />
                  <em style={{ left: `${at(0)}%` }} />
                </span>
                <b>{gain(b.total)}</b>
              </div>
            ))}
          </div>
          <p className="lead">Rolling Treasury bills over the same time is worth {gain(result.cash)} at today&apos;s implied rates. Hatched bars are losses.</p>
        </section>
      </div>
      <section className="panel">
        <h2>Where each return comes from</h2>
        <div className="scroll"><table>
          <thead><tr><th>Bond</th><th>Yield now</th><th>Carry</th><th>Roll-down</th><th>Yield change</th><th>Spread change</th><th>Total</th><th>Breakeven to zero</th><th>Breakeven to bills</th></tr></thead>
          <tbody>{result.bonds.map((b) => (
            <tr key={b.name}><td>{b.name}</td><td>{pct(b.yield)}</td><td>{gain(b.carry)}</td><td>{gain(b.roll_down)}</td><td>{gain(b.yields)}</td><td>{gain(b.spread)}</td>
              <td className={b.total < 0 ? "down" : ""}><b>{gain(b.total)}</b></td>
              <td>{b.breakeven == null ? "Matures" : formatBp(Math.round(b.breakeven))}</td><td>{b.breakeven_cash == null ? "Matures" : formatBp(Math.round(b.breakeven_cash))}</td></tr>
          ))}</tbody>
        </table></div>
        <p className="lead">
          Carry is coupon income, with coupons reinvested at the short rates today&apos;s curve implies. Roll-down is the gain or loss from the bond getting
          shorter on an unchanged curve. Breakeven to zero is how far its yield can rise before you lose money. Breakeven to bills is how far it can rise
          before Treasury bills would have been better.
        </p>
        <p className="lead">
          All maturities move by the same amount. Each bond starts at 100. The corporate bond is made up: 10 years, at 1.50 points over Treasuries, with no default.
          Dealing costs, taxes and financing are left out.
        </p>
      </section>
    </>
  );
}
