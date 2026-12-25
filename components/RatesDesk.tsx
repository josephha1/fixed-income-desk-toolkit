"use client";

import { useState } from "react";
import CurveChart from "./CurveChart";
import Glide from "./Glide";
import Hero from "./Hero";
import YieldGap from "./YieldGap";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { explainMove } from "@/lib/moves";
import type { Comparison, Curve, Tenor } from "@/lib/types";

type Props = { tenors: Tenor[]; latest: Curve; comparisons: Comparison[] };

const METRICS = [
  { name: "2Y yield", tenor: "2Y", about: "The 2-year mostly reflects where investors expect the Fed to set rates over the next two years." },
  { name: "10Y yield", tenor: "10Y", about: "The 10-year is the benchmark for mortgages and most corporate bonds. A company's 10-year bond is quoted as this yield plus a spread." },
  { name: "2s10s", slope: "2s10s", short: "2Y", long: "10Y", about: "This is how much more the 10-year pays than the 2-year. Below zero, the curve is inverted, which has often come before recessions." },
  { name: "5s30s", slope: "5s30s", short: "5Y", long: "30Y", about: "This is the slope of the long end. It tends to move with inflation worries, government borrowing and pension demand more than with the next Fed meeting." },
];

const STRAIGHT_UP = 50; // the move in basis points at which an arrow points straight up or down

/** An arrow that tilts with the move: flat is no change, straight up is 50 bp or more higher. */
function Tilt({ move }: { move: number }) {
  const angle = Math.max(-90, Math.min(90, (move / STRAIGHT_UP) * 90));
  return (
    <svg className="tilt" viewBox="-12 -12 24 24" aria-hidden="true">
      <path d="M-9,0H8M2,-6L8,0L2,6" style={{ transform: `rotate(${-angle}deg)` }} />
    </svg>
  );
}

export default function RatesDesk({ tenors, latest, comparisons }: Props) {
  const [versus, setVersus] = useState(1);
  const [open, setOpen] = useState(2);
  const [trueTime, setTrueTime] = useState(false);
  const base = comparisons[versus];
  const metric = METRICS[open];

  function read(curve: Curve, m: (typeof METRICS)[number]) {
    return m.slope ? curve.slopes[m.slope] : curve.yields[m.tenor!];
  }
  function change(m: (typeof METRICS)[number]) {
    const now = read(latest, m), then = read(base.curve, m);
    if (now == null || then == null) return null;
    return m.slope ? now - then : (now - then) * 100;
  }

  return (
    <>
      <Hero title={"The\nTreasury\ncurve"} image="treasury">
        What the US government pays to borrow, from one month to thirty years. Every other
        dollar bond is priced off this line.
      </Hero>
      <div className="title">
        <h2>Latest close, {formatDate(latest.date)}</h2>
        <div className="switch" role="group" aria-label="Compare with">
          <span>Compare with</span>
          {comparisons.map((c, i) => (
            <button key={c.label} aria-pressed={i === versus} onClick={() => setVersus(i)}>
              {c.label} ago
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="coins" role="group" aria-label="Pick a number to see its math">
          {METRICS.map((m, i) => {
            const value = read(latest, m), move = change(m);
            return (
              <button key={m.name} className={`coin ${m.slope ? "drop" : "round"}`} aria-pressed={i === open} onClick={() => setOpen(i)}>
                <span>{m.name}</span>
                <b>{value == null ? "–" : <Glide value={value} format={(v) => (m.slope ? formatBp(v) : `${v.toFixed(2)}%`)} />}</b>
                {move == null ? <small>No comparison</small> : (
                  <small><Tilt move={move} /><span><Glide value={move} format={formatBp} /> vs {base.label} ago</span></small>
                )}
              </button>
            );
          })}
        </div>
        <p className="lead">
          Pick one to see its math. Each arrow tilts with the size of the move: flat is no change, and straight up or
          down is {STRAIGHT_UP} bp or more.
        </p>
      </div>

      {base.move && (
        <p className="move">
          <b>{base.move.name}</b> since {formatDate(base.curve.date)}: 2Y {formatBp(base.move.short_bp)},
          10Y {formatBp(base.move.long_bp)}. {explainMove(base.move)}
        </p>
      )}

      <div className="grid">
        <section className="panel">
          <div className="legend">
            <span><i className="now" />{formatDate(latest.date)}</span>
            <span><i className="then" />{formatDate(base.curve.date)}</span>
            <span className="only-motion"><i className="ghost" />Ghost string, not data. Pluck it.</span>
            <label>
              <input type="checkbox" checked={trueTime} onChange={(e) => setTrueTime(e.target.checked)} />
              Space by years
            </label>
          </div>
          <CurveChart tenors={tenors} now={latest} then={base.curve} nowName={formatDate(latest.date)} thenName={formatDate(base.curve.date)} trueTime={trueTime} pluck />
        </section>

        <aside className="panel" aria-live="polite">
          <h2>Show the math: {metric.name}</h2>
          {metric.slope ? (
            <>
              <p className="formula">
                ({latest.yields[metric.long!]?.toFixed(2)}% − {latest.yields[metric.short!]?.toFixed(2)}%) × 100
                <br />= <b>{formatBp(latest.slopes[metric.slope] ?? 0)}</b>
              </p>
              {latest.yields[metric.short!] != null && latest.yields[metric.long!] != null && (
                <YieldGap key="slope" first={{ name: `${metric.short} yield`, value: latest.yields[metric.short!]! }} second={{ name: `${metric.long} yield`, value: latest.yields[metric.long!]! }} />
              )}
              <p>{metric.long} yield minus {metric.short} yield. One basis point (bp) is 0.01%.</p>
            </>
          ) : (
            <>
              <p className="formula"><b>{latest.yields[metric.tenor!]?.toFixed(2)}%</b></p>
              <p>
                A par yield, published by Treasury. A new {metric.tenor!.replace("Y", "-year")} bond with this
                coupon would be worth exactly its face value of 100.
              </p>
              {latest.yields[metric.tenor!] != null && base.curve.yields[metric.tenor!] != null && (
                <>
                  <h3>Its change since {formatDate(base.curve.date)}</h3>
                  <YieldGap key="change" first={{ name: `${base.label} ago`, value: base.curve.yields[metric.tenor!]! }} second={{ name: "Latest", value: latest.yields[metric.tenor!]! }} />
                </>
              )}
            </>
          )}
          <p>{metric.about}</p>
        </aside>
      </div>

      <details className="panel">
        <summary>Every maturity as a table</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Maturity</th><th>{formatDate(latest.date)}</th><th>{formatDate(base.curve.date)}</th><th>Change</th></tr>
            </thead>
            <tbody>
              {tenors.map(({ label }) => {
                const a = latest.yields[label], b = base.curve.yields[label];
                return (
                  <tr key={label}>
                    <th>{label}</th>
                    <td>{formatYield(a)}</td>
                    <td>{formatYield(b)}</td>
                    <td>{a == null || b == null ? "–" : formatBp((a - b) * 100)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
