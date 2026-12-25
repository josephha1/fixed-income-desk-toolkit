"use client";

import { useState } from "react";
import CashFlows from "./CashFlows";
import Hero from "./Hero";
import LineChart, { Legend, type Series } from "./LineChart";
import Slider from "./Slider";
import { usePython } from "@/lib/engine";
import { formatBp, formatYield } from "@/lib/format";
import { dollars } from "@/lib/money";
import type { Curve } from "@/lib/types";

type Scenario = { shift: number; exact: number; duration: number; convexity: number };
export type BondLabResult = {
  yield: number; clean: number; accrued: number; dirty: number; macaulay: number; modified: number;
  convexity: number; dv01: number; position_dv01: number; market_value: number; treasury: number;
  g_spread: number; z_spread: number; chosen: Scenario; scenarios: Scenario[];
  hedges: { label: string; dv01: number; face_millions: number }[];
  flows: [number, number, number][]; curve: [number, number, number][];
};

const round = (v: number, step: number) => Math.round(v / step) * step;

export default function BondLab({ latest, opening }: { latest: Curve; opening: BondLabResult }) {
  const [coupon, setCoupon] = useState(6.5);
  const [years, setYears] = useState(8);
  const [quote, setQuote] = useState<"yield" | "price">("yield");
  const [value, setValue] = useState(7.5);
  const [face, setFace] = useState(10);
  const [shift, setShift] = useState(100);
  const { result: r, error, ready } = usePython<BondLabResult>("bond_lab", {
    coupon, years, quote, value, face_millions: face, shift_bp: shift, par_yields: latest.yields,
  }, opening);

  const ten = latest.yields["10Y"]!, thirty = latest.yields["30Y"]!;
  const presets = [
    { name: "New 10-year Treasury", coupon: ten, years: 10, y: ten },
    { name: "Investment grade", coupon: 5.5, years: 10, y: round(ten + 1, 0.05) },
    { name: "High yield", coupon: 7.75, years: 8, y: 8.25 },
    { name: "Distressed", coupon: 6, years: 4, y: 18 },
    { name: "30-year zero", coupon: 0, years: 30, y: thirty },
  ];
  function load(p: (typeof presets)[number]) {
    setCoupon(p.coupon); setYears(p.years); setQuote("yield"); setValue(p.y);
  }
  function switchQuote(next: "yield" | "price") {
    if (next === quote) return;
    setQuote(next);
    setValue(Number((next === "price" ? r.clean : r.yield).toFixed(3)));
  }

  const lines: Series[] = [
    { name: "Actual price", color: "now", points: r.curve.map(([y, p]) => [y, p]) },
    { name: "Duration estimate", color: "then", points: r.curve.map(([y, , p]) => [y, p]) },
  ];
  const low = r.curve[0][0], high = r.curve[r.curve.length - 1][0];
  const ticks = Array.from({ length: Math.floor(high) - Math.ceil(low) + 1 }, (_, i) => Math.ceil(low) + i);
  const c = r.chosen;

  return (
    <>
      <Hero title="Bond lab" image="certificate">
        Build a bond, move its yield, and watch the price, the risk and the hedge respond.
      </Hero>
      {error && <p className="problem" role="alert">{error}</p>}
      <div className="grid inputs">
        <section className="panel">
          <h2>Your bond</h2>
          <div className="presets">
            {presets.map((p) => <button key={p.name} className="btn" disabled={!ready} onClick={() => load(p)}>{p.name}</button>)}
          </div>
          <Slider label="Coupon" unit="%" value={coupon} min={0} max={15} step={0.05} disabled={!ready} onChange={setCoupon} />
          <Slider label="Maturity" unit="years" value={years} min={0.25} max={30} step={0.25} disabled={!ready} onChange={setYears} />
          <div className="switch" role="group" aria-label="Quote by" style={{ marginTop: 18 }}>
            <span>Quote by</span>
            <button aria-pressed={quote === "yield"} onClick={() => switchQuote("yield")}>Yield</button>
            <button aria-pressed={quote === "price"} onClick={() => switchQuote("price")}>Price</button>
          </div>
          {quote === "yield"
            ? <Slider label="Yield" unit="%" value={value} min={0} max={30} step={0.01} disabled={!ready} onChange={setValue} />
            : <Slider label="Clean price" value={value} min={10} max={200} step={0.125} disabled={!ready} onChange={setValue} />}
          <Slider label="Position size" unit="$ million" value={face} min={1} max={100} step={1} disabled={!ready} onChange={setFace} />
        </section>

        <div className="stack">
          <div className="tiles">
            <div className="tile"><span>Clean price</span><b>{r.clean.toFixed(3)}</b><small>Accrued {r.accrued.toFixed(3)}, dirty {r.dirty.toFixed(3)}</small></div>
            <div className="tile"><span>Yield</span><b>{formatYield(r.yield)}</b><small>Treasury {formatYield(r.treasury)}</small></div>
            <div className="tile"><span>G-spread</span><b>{formatBp(Math.round(r.g_spread))}</b><small>Z-spread {formatBp(Math.round(r.z_spread))}</small></div>
            <div className="tile"><span>Position DV01</span><b>{dollars(r.position_dv01)}</b><small>Lost if yields rise 1 bp</small></div>
          </div>
          <section className="panel">
            <Legend series={lines} />
            <LineChart
              label="Price against yield" series={lines} height={340} markers={[r.yield]}
              formatX={(y) => `Yield ${y.toFixed(2)}%`} tickX={(y) => `${y}%`} formatY={(p) => p.toFixed(1)} xTicks={ticks}
            />
            <p className="lead">
              Duration is the straight line touching the curve at today&apos;s yield. The real price bends above it.
              That gap is convexity, and it helps whoever owns the bond.
            </p>
          </section>
        </div>
      </div>

      <section className="panel">
        <h2>When do you get your money back?</h2>
        <p className="lead">
          Grey bars are payments. White is what each is worth today. The triangle marks the Macaulay duration, the point
          where today&apos;s values balance. Bar heights are compressed so that small coupons stay visible.
        </p>
        <CashFlows flows={r.flows} duration={r.macaulay} />
      </section>

      <div className="grid even">
        <section className="panel">
          <h2>What if yields move?</h2>
          <Slider label="Yield change" unit="bp" value={shift} min={-300} max={300} step={5} disabled={!ready} onChange={setShift} />
          <p className="formula"><b className={c.exact < 0 ? "down" : "up"}>{dollars(c.exact)}</b><br />on ${face} million of face value</p>
          <dl>
            <dt>Duration alone says</dt><dd>{dollars(c.duration)}</dd>
            <dt>Duration plus convexity says</dt><dd>{dollars(c.convexity)}</dd>
            <dt>Full repricing says</dt><dd>{dollars(c.exact)}</dd>
          </dl>
        </section>
        <section className="panel">
          <h2>Hedge the rate risk</h2>
          <p className="lead">Short this much of one new Treasury and a parallel 1 bp move in yields nets to about zero.</p>
          <div className="scroll"><table>
            <thead><tr><th>Treasury</th><th>DV01 per $1 million</th><th>Short</th></tr></thead>
            <tbody>
              {r.hedges.map((h) => (
                <tr key={h.label}><td>{h.label}</td><td>{dollars(h.dv01)}</td><td><b>${h.face_millions.toFixed(1)} million</b></td></tr>
              ))}
            </tbody>
          </table></div>
          <p className="lead">The hedge leaves you with credit risk: if this bond&apos;s spread widens, you still lose.</p>
        </section>
      </div>

      <section className="panel three">
        <div><h2>Modified duration {r.modified.toFixed(2)}</h2><p>If the yield rises by 1 percentage point, the price falls by roughly {r.modified.toFixed(1)}%.</p></div>
        <div><h2>Convexity {r.convexity.toFixed(1)}</h2><p>The bend in the price line. For a 1 point move it adds about {(r.convexity / 200).toFixed(2)}% back, whichever way yields go.</p></div>
        <div><h2>What this leaves out</h2><p>Many high yield bonds can be repaid early by the company. That caps the upside, so real ones have less convexity than shown here.</p></div>
      </section>
    </>
  );
}
