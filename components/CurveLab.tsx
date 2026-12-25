"use client";

import { useMemo, useState } from "react";
import ForwardBridge from "./ForwardBridge";
import Glide from "./Glide";
import Hero from "./Hero";
import LineChart, { Legend, type Series } from "./LineChart";
import Slider from "./Slider";
import { usePython } from "@/lib/engine";
import { formatBp, formatYield } from "@/lib/format";
import type { Curve } from "@/lib/types";

export type CurveLabResult = {
  par: [number, number][]; zero: [number, number][]; forward: [number, number][];
  start_rate: number | null; end_rate: number; forward_rate: number;
  grow_to_start: number; grow_to_end: number;
};

export default function CurveLab({ latest, opening }: { latest: Curve; opening: CurveLabResult }) {
  const [start, setStart] = useState(5);
  const [length, setLength] = useState(5);
  const { result: r, error, ready } = usePython<CurveLabResult>(
    "curve_lab", { par_yields: latest.yields, start, length }, opening,
  );
  const series = useMemo<Series[]>(() => [
    { name: "Par", color: "now", points: r.par },
    { name: "Zero", color: "s1", points: r.zero },
    { name: "1-year forward", color: "then", points: r.forward },
  ], [r.par, r.zero, r.forward]);
  const end = start + length;

  return (
    <>
      <Hero title="Curve lab" image="note">
        Treasury publishes par yields. See what they imply: the rate for a single payment on any
        date, and the rate the market has built in for the future.
      </Hero>
      {error && <p className="problem" role="alert">{error}</p>}
      <div className="grid">
        <section className="panel">
          <Legend series={series} />
          <LineChart
            label="Par, zero and one-year forward rates by maturity" series={series} height={380}
            formatX={(t) => (t < 1 ? "6 months" : `${t} years`)} tickX={(t) => `${t}Y`}
            formatY={(v) => `${v.toFixed(2)}%`} xTicks={[1, 5, 10, 15, 20, 25, 30]}
            overlay={(scales) => (
              <ForwardBridge scales={scales} zero={r.zero} start={start} end={end} forward={r.forward_rate} disabled={!ready}
                onMove={(from, to) => { setStart(from); setLength(to - from); }} />
            )}
          />
          <p className="lead">
            Drag the two beads along the zero curve to choose when the forward starts and ends. The bridge between them sits
            at the forward rate, read on the same scale. It is the compound average of the one-year forwards that start
            between the beads. The sliders set the same two dates exactly.
          </p>
          <p className="lead">
            The forward line exaggerates small bends in the par curve. The hump near 15 years comes from the
            20-year yield sitting high against the 10-year and 30-year, so read it as a rough guide.
          </p>
        </section>
        <aside className="panel">
          <h2>Forward rate calculator</h2>
          <Slider label="Starts in" unit="years" value={start} min={0} max={29} step={1} disabled={!ready}
            onChange={(v) => { setStart(v); setLength(Math.min(length, 30 - v)); }} />
          <Slider label="Lasts for" unit="years" value={length} min={1} max={30 - start} step={1} disabled={!ready} onChange={setLength} />
          <p className="formula"><b><Glide value={r.forward_rate} format={formatYield} /></b><br />{start}y{length}y forward</p>
          <h3>Show the math</h3>
          <p>
            $100 in a {end}-year zero grows to ${r.grow_to_end.toFixed(2)}.
            {start > 0 && ` $100 in a ${start}-year zero grows to $${r.grow_to_start.toFixed(2)}.`}
          </p>
          {start > 0 && (
            <p>
              To end up level, the second investment must turn ${r.grow_to_start.toFixed(2)} into
              ${r.grow_to_end.toFixed(2)} over {length} {length === 1 ? "year" : "years"}. That takes {formatYield(r.forward_rate)}.
            </p>
          )}
          {r.start_rate != null && (
            <p>
              Think of it as a breakeven. If you expect {length}-year rates to be above {formatYield(r.forward_rate)} in{" "}
              {start} {start === 1 ? "year" : "years"}, starting short and reinvesting wins. The forward is{" "}
              {formatBp((r.forward_rate - r.start_rate) * 100)} against today&apos;s {start}-year zero rate.
            </p>
          )}
        </aside>
      </div>
      <section className="ponds">
        <div><h2>Par yield</h2><p>The coupon that makes a new bond worth exactly 100. It blends the rates for every coupon date, so it is an average.</p></div>
        <div><h2>Zero rate</h2><p>The rate for one payment on one date. It prices any bond cash flow by cash flow, which is what a Z-spread needs.</p></div>
        <div><h2>Forward rate</h2><p>The future rate that makes a long bond and a series of short bonds pay the same. It is a breakeven, and a poor forecast.</p></div>
      </section>
    </>
  );
}
