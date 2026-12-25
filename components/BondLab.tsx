"use client";

import { useState } from "react";
import CashFlows from "./CashFlows";
import Hero from "./Hero";
import Glide from "./BondGlide";
import PriceCurve from "./PriceCurve";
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

const LIMIT = 400; // the largest yield change to test, in basis points. It is the width of the chart.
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

  const c = r.chosen;

  return (
    <>
      <Hero title="Bond lab" image="certificate">
        Build a bond, move its yield, and watch the price, the risk and the hedge respond.
      </Hero>
      {error && <p className="problem" role="alert">{error}</p>}
      <div className="bl-readings">
        <div><span>Clean price</span><b><Glide value={r.clean} format={(v) => v.toFixed(3)} /></b><small>Accrued {r.accrued.toFixed(3)}, dirty {r.dirty.toFixed(3)}</small></div>
        <div><span>Yield</span><b><Glide value={r.yield} format={formatYield} /></b><small>Treasury {formatYield(r.treasury)}</small></div>
        <div><span>G-spread</span><b><Glide value={r.g_spread} format={(v) => formatBp(Math.round(v))} /></b><small>Z-spread {formatBp(Math.round(r.z_spread))}</small></div>
        <div><span>Position DV01</span><b><Glide value={r.position_dv01} format={dollars} /></b><small>Lost if yields rise 1 bp</small></div>
      </div>

      <div className="bl-bench">
        <section>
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
        <section className="panel bl-price">
          <h2>Drag the bead to move the yield</h2>
          <PriceCurve r={r} shift={c.shift} limit={LIMIT} disabled={!ready} onShift={setShift} />
          <p className="lead">
            Duration is the straight line touching the curve at today&apos;s yield. The real price bends above it.
            That gap is convexity, and it helps whoever owns the bond. The round lens magnifies the gap under the bead.
          </p>
        </section>
      </div>

      <div className="bl-pair">
        <section>
          <h2>What if yields move?</h2>
          <p className="lead">This slider and the bead on the chart are the same control.</p>
          <Slider label="Yield change" unit="bp" value={shift} min={-LIMIT} max={LIMIT} step={5} disabled={!ready} onChange={setShift} />
          <p className="bl-result">{c.exact < 0 ? "You lose" : "You gain"}<b><Glide value={Math.abs(c.exact)} format={dollars} /></b>on ${face} million of face value</p>
          <dl>
            <dt>Duration alone says</dt><dd><Glide value={c.duration} format={dollars} /></dd>
            <dt>Duration plus convexity says</dt><dd><Glide value={c.convexity} format={dollars} /></dd>
            <dt>Full repricing says</dt><dd><Glide value={c.exact} format={dollars} /></dd>
          </dl>
        </section>
        <section>
          <h2>Hedge the rate risk</h2>
          <p className="lead">Short this much of one new Treasury and a parallel 1 bp move in yields nets to about zero.</p>
          <div className="scroll"><table className="soft">
            <thead><tr><th>Treasury</th><th>DV01 per $1 million</th><th>Short</th></tr></thead>
            <tbody>
              {r.hedges.map((h) => (
                <tr key={h.label}><td>{h.label}</td><td>{dollars(h.dv01)}</td><td><b><Glide value={h.face_millions} format={(v) => `$${v.toFixed(1)} million`} /></b></td></tr>
              ))}
            </tbody>
          </table></div>
          <p className="lead">The hedge leaves you with credit risk: if this bond&apos;s spread widens, you still lose.</p>
        </section>
      </div>

      <section className="panel bl-beam">
        <h2>When do you get your money back?</h2>
        <p className="lead">
          Each coin is a payment, placed at the time it arrives. The filled part is what it is worth today and the
          dashed ring is what it pays. The large coin holds the face value and the last coupon. A coin&apos;s area shows its value.
          Drag the pivot to feel the balance, then let go.
        </p>
        <CashFlows flows={r.flows} duration={r.macaulay} />
      </section>

      <section className="bl-notes">
        <div><h2>Modified duration</h2><b><Glide value={r.modified} format={(v) => v.toFixed(2)} /></b><p>If the yield rises by 1 percentage point, the price falls by roughly {r.modified.toFixed(1)}%.</p></div>
        <div><h2>Convexity</h2><b><Glide value={r.convexity} format={(v) => v.toFixed(1)} /></b><p>The bend in the price line. For a 1 point move it adds about {(r.convexity / 200).toFixed(2)}% back, whichever way yields go.</p></div>
        <div><h2>What this leaves out</h2><p>Many high yield bonds can be repaid early by the company. That caps the upside, so real ones have less convexity than shown here.</p></div>
      </section>
    </>
  );
}
