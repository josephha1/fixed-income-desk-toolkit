"use client";

import { useMemo, useState } from "react";
import BigCandle from "./BigCandle";
import { CandleLegend } from "./Candles";
import CurveCandles from "./CurveCandles";
import CurveChart from "./CurveChart";
import Freshness from "./Freshness";
import RatesInflation from "./RatesInflation";
import RatesNumbers from "./RatesNumbers";
import RingLink from "./RingLink";
import Term from "./Term";
import Words from "./Words";
import { headline, inWords, percent, withNewest } from "@/lib/curveWords";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { explainMove } from "@/lib/moves";
import { useMarket } from "@/lib/useFigures";
import type { Comparison, Curve, Tenor, YieldRange } from "@/lib/types";

type Props = { tenors: Tenor[]; latest: Curve; comparisons: Comparison[]; children: React.ReactNode };

/** The maturities that have a line of their own on the chart desk. */
const DESK_LINES: Record<string, string> = { "3M": "3m", "2Y": "2y", "5Y": "5y", "10Y": "10y", "30Y": "30y" };

const inBp = (r: YieldRange) => Math.round((r.close - r.open) * 100);

export default function RatesDesk({ tenors, latest: savedLatest, comparisons: saved, children }: Props) {
  const market = useMarket();
  const { latest, comparisons } = useMemo(
    () => withNewest({ latest: savedLatest, comparisons: saved }, market.latest, market.before),
    [savedLatest, saved, market.latest, market.before],
  );
  const [versus, setVersus] = useState(2); // a month: long enough for the candles to have a body
  const [view, setView] = useState<"candles" | "line">("candles");
  const [picked, setPicked] = useState("10Y");
  const [pointed, setPointed] = useState<string | null>(null);
  const [trueTime, setTrueTime] = useState(false);

  const base = comparisons[versus], from = formatDate(base.curve.date), to = formatDate(latest.date);
  // A close that came in after this page was built makes "a week" a day too long, so then the sentence names the day.
  const newer = latest !== savedLatest, since = `since ${from}`, ago = newer ? since : `in ${base.label.replace("1 ", "a ")}`;
  const said = headline(base, newer ? `Since ${from}` : undefined);
  const active = (view === "candles" && pointed) || picked, range = base.candles[active];

  return (
    <>
      <section className="rt-now" aria-labelledby="rates-now">
        <p className="pretitle">Treasury yields, close of {to}</p>
        <div aria-live="polite"><Words key={said} id="rates-now" className="rt-said">{said}</Words></div>
        <div className="rt-choose">
          <div className="switch" role="group" aria-label="Compare the latest close with">
            <span>Compare with</span>
            {comparisons.map((c, i) => <button key={c.label} aria-pressed={i === versus} onClick={() => setVersus(i)}>{c.label} ago</button>)}
          </div>
          <div className="switch" role="group" aria-label="Draw it as">
            <span>Draw it as</span>
            <button aria-pressed={view === "candles"} onClick={() => setView("candles")}>Candles</button>
            <button aria-pressed={view === "line"} onClick={() => setView("line")}>Line</button>
          </div>
        </div>
      </section>

      <section className="rt-desk" aria-label="The curve, maturity by maturity">
        <div className="rt-chart">
          {view === "candles" ? (
            <>
              <CandleLegend><span><i className="through" />The latest curve, through every close</span></CandleLegend>
              <CurveCandles
                tenors={tenors} candles={base.candles} picked={picked} active={active} onPoint={setPointed}
                onPick={(tenor) => { setPicked(tenor); setPointed(null); }}
                label={`${said} One candle for each maturity, from ${from} to ${to}. The table below has every number.`}
              />
            </>
          ) : (
            <>
              <div className="legend">
                <span><i className="now" />{to}</span>
                <span><i className="then" />{from}</span>
                <span className="only-motion"><i className="ghost" />Ghost string, not data. Pluck it.</span>
                <label><input type="checkbox" checked={trueTime} onChange={(e) => setTrueTime(e.target.checked)} />Space by years</label>
              </div>
              <CurveChart tenors={tenors} now={latest} then={base.curve} nowName={to} thenName={from} trueTime={trueTime} pluck />
            </>
          )}
        </div>

        <aside className="rt-picked" aria-live="polite">
          <h3>{inWords(active)}</h3>
          {range ? (
            <>
              <BigCandle range={range} />
              <p>
                {inBp(range)
                  ? <>{range.close > range.open ? "Up" : "Down"} {Math.abs(inBp(range))} <Term id="basis-point">{Math.abs(inBp(range)) === 1 ? "basis point" : "basis points"}</Term> {ago}, from {percent(range.open)} to {percent(range.close)}.</>
                  : <>The yield is back where it was on {from}: {percent(range.close)}.</>}
              </p>
            </>
          ) : <p>Treasury did not publish this maturity on both days.</p>}
          {DESK_LINES[active]
            ? <RingLink href={`/charts?line=${DESK_LINES[active]}&period=week&range=1y`}>Its past year, week by week</RingLink>
            : <p className="rt-none">The chart desk follows 3M, 2Y, 5Y, 10Y and 30Y week by week. This one has no line there.</p>}
        </aside>

        <div className="rt-how">
          <p>
            <b>How to read this.</b>{" "}
            {view === "candles"
              ? <>Each candle is one loan to the US government, from 1 month to 30 years. It opens at the yield of {from} and closes at the yield of {to}. The thin line reaches the highest and lowest daily yields in between, and the number on top is the change in basis points (0.01%). Treasury publishes one yield a day, so there is no high or low within a day.</>
              : <>The lime line is what each loan to the US government paid at the close of {to}, from 1 month to 30 years. The white line is the same on {from}. Where lime sits higher, the yield rose.</>}
          </p>
          <p>
            <b>What a rise means.</b> When a yield rises, the price of bonds that people already own falls. Their payments are fixed, and a new bond now pays more.
          </p>
          {base.move && <p><b>What desks call it.</b> {base.move.name}. {explainMove(base.move)}</p>}
        </div>

        <details className="rt-table">
          <summary>Every number as a table</summary>
          <div className="scroll">
            <table>
              <thead><tr><th>Maturity</th><th>{from}</th><th>Highest</th><th>Lowest</th><th>{to}</th><th>Change</th></tr></thead>
              <tbody>
                {tenors.map(({ label }) => {
                  const r = base.candles[label];
                  return (
                    <tr key={label}>
                      <th>{inWords(label)}</th>
                      <td>{formatYield(r?.open ?? base.curve.yields[label])}</td><td>{formatYield(r?.high)}</td><td>{formatYield(r?.low)}</td>
                      <td>{formatYield(r?.close ?? latest.yields[label])}</td><td>{r ? formatBp(inBp(r)) : "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
        <div className="rt-fresh">
          <Freshness />
          {market.latest.date > latest.date && (
            <p>A newer close, of {formatDate(market.latest.date)}, is out. The candles here still end on {to}, because a high and a low need every day in between.</p>
          )}
        </div>
      </section>

      <RatesNumbers latest={latest} then={base.curve} ago={ago} />
      <RatesInflation latest={latest} />
      {children}
    </>
  );
}
