"use client";

import { useMemo, useState } from "react";
import CurvePast from "./CurvePast";
import CurveRecord from "./CurveRecord";
import ForwardBridge from "./ForwardBridge";
import Glide from "./Glide";
import LineChart, { type Series } from "./LineChart";
import RingLink from "./RingLink";
import Slider from "./Slider";
import Term from "./Term";
import { percent, yearsLater, yearsOf } from "@/lib/curveWords";
import { usePython } from "@/lib/engine";
import { formatDate } from "@/lib/format";
import type { Curve, Forwards } from "@/lib/types";
import { useMarket } from "@/lib/useFigures";

export type CurveLabResult = {
  par: [number, number][]; zero: [number, number][]; forward: [number, number][];
  start_rate: number | null; end_rate: number; forward_rate: number;
  grow_to_start: number; grow_to_end: number;
};
type Props = { latest: Curve; opening: CurveLabResult; past: Forwards };

const cash = (value: number) => `$${value.toFixed(2)}`;

export default function CurveLab({ latest: saved, opening, past }: Props) {
  const market = useMarket(), { date, yields } = market.latest.date > saved.date ? market.latest : saved;
  const [start, setStart] = useState(5);
  const [length, setLength] = useState(5);
  const { result: r, error, ready } = usePython<CurveLabResult>("curve_lab", { par_yields: yields, start, length }, opening);
  const series = useMemo<Series[]>(() => [
    { name: "Par", color: "s2", points: r.par },
    { name: "Zero", color: "s1", points: r.zero },
    { name: "1-year forward", color: "now", points: r.forward },
  ], [r.par, r.zero, r.forward]);
  const end = start + length, code = `${start}y${length}y`, above = r.start_rate == null ? 0 : Math.round((r.forward_rate - r.start_rate) * 100);

  return (
    <>
      {error && <p className="problem" role="alert">{error}</p>}
      <section className="cl-ask" aria-labelledby="curve-ask">
        <h2 className="pretitle" id="curve-ask">Forward rate calculator, curve of {formatDate(date)}{!ready && !error && ". Starting Python"}</h2>
        <p className="cl-said" aria-live="polite">
          Lend for <u>{yearsOf(length)}</u>, starting {start ? <>in <u>{yearsOf(start)}</u></> : <u>today</u>}, and the curve says{" "}
          <b><Glide value={r.forward_rate} format={percent} /></b> a year.
        </p>
        <div className="cl-set">
          <Slider label="Starts in" unit={start === 1 ? "year" : "years"} value={start} min={0} max={29} step={1} disabled={!ready}
            onChange={(v) => { setStart(v); setLength(Math.min(length, 30 - v)); }} />
          <Slider label="Lasts for" unit={length === 1 ? "year" : "years"} value={length} min={1} max={30 - start} step={1} disabled={!ready} onChange={setLength} />
        </div>
        <p className="cl-means">
          This is a <Term id="forward-rate">forward rate</Term>: a rate for a loan in the future that today&apos;s yields already contain.
          This loan would run from {yearsLater(date, start)} to {yearsLater(date, end)}. Desks call its rate the {code}.
        </p>
      </section>

      <section className="cl-chart" aria-label="The rates on one chart, and the math">
        <div>
          <div className="legend">
            <span><i className="s2" />Par</span><span><i className="s1" />Zero</span><span><i className="now" />1-year forward</span><span><i className="span" />Your loan</span>
          </div>
          <LineChart
            label="Par, zero and one-year forward rates by maturity" series={series} height={420}
            formatX={(t) => (t < 1 ? "6 months" : yearsOf(t))} tickX={(t) => `${t}Y`} formatY={(v) => percent(v)} xTicks={[1, 5, 10, 15, 20, 25, 30]}
            overlay={(scales) => (
              <ForwardBridge scales={scales} zero={r.zero} start={start} end={end} forward={r.forward_rate} disabled={!ready}
                onMove={(from, to) => { setStart(from); setLength(to - from); }} />
            )}
          />
          <p className="cl-tip"><b>How to read this.</b> Drag the two white beads to choose when your loan starts and ends. The bridge between them sits at the height of the forward rate.</p>
        </div>
        <div className="cl-math">
          <h3>Show the math</h3>
          <ol>
            <li>$100 lent for {yearsOf(end)} grows to <b>{cash(r.grow_to_end)}</b></li>
            {start > 0 && <li>$100 lent for {yearsOf(start)} grows to <b>{cash(r.grow_to_start)}</b></li>}
            <li>{start > 0 ? <>To end up level, {cash(r.grow_to_start)} must become {cash(r.grow_to_end)} in the {length === 1 ? "last year" : `last ${length} years`}. That takes</> : <>That is</>} <b>{percent(r.forward_rate)} a year</b></li>
          </ol>
          {start > 0 && (
            <p>
              It is the even point between two plans. If {length}-year rates turn out higher than {percent(r.forward_rate)} in {yearsOf(start)}, lending
              for {yearsOf(start)} and then for {length} more pays best. If they turn out lower, one loan of {end} years does. It is {Math.abs(above)} {Math.abs(above) === 1 ? "basis point" : "basis points"} {above < 0 ? "below" : "above"} what {yearsOf(start)} {start === 1 ? "pays" : "pay"} today.
            </p>
          )}
        </div>
        <dl className="cl-kinds">
          <div><dt>Par yield</dt><dd>The interest that makes a new bond worth exactly 100. This is what Treasury publishes. It blends the rates of every payment date, so it is an average.</dd></div>
          <div><dt>Zero rate</dt><dd>The rate for one single payment on one date, with no interest on the way. Desks price a bond with it, payment by payment.</dd></div>
          <div><dt>Forward rate</dt><dd>The future rate that makes one long loan and two shorter ones pay the same. The lime line shows it for a one-year loan that starts on each date. It makes small bends in the curve look large. The hump near 15 years comes from the 20-year yield, which sits high next to its neighbors.</dd></div>
        </dl>
      </section>

      <CurvePast periods={past.periods} start={past.start} length={past.length} />
      <CurveRecord record={past.record} start={past.start} length={past.length} />
      <section className="cl-next">
        <RingLink href="/projections">What could come next</RingLink>
        <RingLink href="/rates">Today&apos;s whole curve</RingLink>
        <RingLink href="/methodology">Every formula on this site</RingLink>
      </section>
    </>
  );
}
