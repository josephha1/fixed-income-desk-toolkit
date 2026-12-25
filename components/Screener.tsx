"use client";

import { useMemo, useState } from "react";
import BondScatter, { SHAPES } from "./BondScatter";
import Hero from "./Hero";
import Slider from "./Slider";
import { usePython } from "@/lib/engine";
import { formatBp, formatYield } from "@/lib/format";
import { dollars } from "@/lib/money";
import type { Curve } from "@/lib/types";

type Bond = { id: string; issuer: string; sector: string; rating: string; coupon: number; years: number; spread: number; size_millions: number; story: string };
export type ScoredBond = Bond & {
  fair: number; gap: number; score: number; yield: number; price: number; duration: number; dv01: number;
  breakeven: number; flag: "cheap" | "rich" | "fair";
};
type Screen = { bonds: ScoredBond[]; curves: Record<string, [number, number][]> };
type Trade = { short_face: number; dv01: number; gap_closing: number; carry: number; ten_bp_against: number };
type Props = { latest: Curve; universe: Bond[]; opening: Screen };

const RATINGS = ["AA", "A", "BBB", "BB", "B"];
const NO_TRADE: Trade = { short_face: 0, dv01: 0, gap_closing: 0, carry: 0, ten_bp_against: 0 };

function Mark({ flag }: { flag: ScoredBond["flag"] }) {
  return <svg className={`key bond ${flag}`} width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true"><path d={SHAPES[flag]} /></svg>;
}

export default function Screener({ latest, universe, opening }: Props) {
  const [rating, setRating] = useState("BB");
  const [useSector, setUseSector] = useState(true);
  const [threshold, setThreshold] = useState(1.5);
  const { result, error, ready } = usePython<Screen>("screen", {
    bonds: universe, par_yields: latest.yields, use_sector: useSector, threshold,
  }, opening);

  const group = useMemo(() => result.bonds.filter((b) => b.rating === rating), [result, rating]);
  const ranked = useMemo(() => [...group].sort((a, b) => b.score - a.score), [group]);
  const [picked, setPicked] = useState("BB8");
  const bond = group.find((b) => b.id === picked) ?? ranked[0];
  const flagged = useMemo(() => result.bonds.filter((b) => b.flag !== "fair").sort((a, b) => b.score - a.score), [result]);

  // Pair trade: the picked bond against a chosen short in the same rating
  const [shortId, setShortId] = useState("");
  const [face, setFace] = useState(10);
  const [close, setClose] = useState(50);
  const short = group.find((b) => b.id === shortId && b.id !== bond.id)
    ?? [...ranked].reverse().filter((b) => b.id !== bond.id).sort((a, b) => a.score - b.score + (Math.abs(a.years - bond.years) - Math.abs(b.years - bond.years)) * 0.3)[0];
  const { result: trade } = usePython<Trade>("pair_trade", { buy: bond, sell: short, face_millions: face, close_share: close / 100 }, NO_TRADE);

  function choose(b: ScoredBond) { setRating(b.rating); setPicked(b.id); setShortId(""); }

  return (
    <>
      <Hero title={"Cheap or rich?"} image="floorToday" petals={11}>
        Fit a curve through bonds of the same rating, find the ones that pay too much or too little, and build the trade.
      </Hero>
      <p className="move"><b>These 70 bonds and companies are made up.</b> Real corporate bond prices need a paid license, so the spreads were set by hand to look sensible for each rating. Treasury yields are real.</p>
      {error && <p className="problem" role="alert">{error}</p>}

      <div className="title">
        <div className="switch" role="group" aria-label="Rating">
          <span>Rating</span>
          {RATINGS.map((r) => <button key={r} aria-pressed={r === rating} onClick={() => { setRating(r); setPicked(""); setShortId(""); }}>{r}</button>)}
        </div>
        <label className="check"><input type="checkbox" checked={useSector} disabled={!ready} onChange={(e) => setUseSector(e.target.checked)} /> Allow for sector differences</label>
      </div>

      <div className="grid">
        <section className="panel">
          <div className="legend">
            <span><Mark flag="cheap" />Cheap, pays extra</span><span><Mark flag="rich" />Rich, pays less</span>
            <span><Mark flag="fair" />Fair</span><span><i className="s2" />Fitted {rating} curve</span>
          </div>
          <BondScatter bonds={group} curve={result.curves[rating]} picked={bond.id} onPick={setPicked} />
        </section>
        <aside className="panel" aria-live="polite">
          <h2>{bond.issuer}</h2>
          <p>{bond.coupon}% coupon, {bond.years} years, {bond.rating}, {bond.sector.toLowerCase()}</p>
          <p className="formula"><b className={bond.flag === "cheap" ? "up" : bond.flag === "rich" ? "down" : ""}>{formatBp(Math.round(bond.gap))}</b><br />{bond.flag === "fair" ? "close to fair value" : `${bond.flag} against fair value`}</p>
          <dl>
            <dt>Spread</dt><dd>{Math.round(bond.spread)} bp</dd>
            <dt>Fair spread</dt><dd>{Math.round(bond.fair)} bp</dd>
            <dt>Price and yield</dt><dd>{bond.price.toFixed(2)}, {formatYield(bond.yield)}</dd>
            <dt>Issue size</dt><dd>${bond.size_millions} million</dd>
            <dt>3-month breakeven</dt><dd>{bond.breakeven.toFixed(0)} bp wider</dd>
          </dl>
          <h3>What the desk knows</h3>
          <p>{bond.story || "Nothing unusual on file for this bond."}</p>
        </aside>
      </div>

      <section className="panel">
        <Slider label="How unusual a gap must be to count (in typical misses)" value={threshold} min={0.5} max={4} step={0.1} disabled={!ready} onChange={setThreshold} />
        <h2 style={{ marginTop: 22 }}>{flagged.length} bonds stand out</h2>
        <div className="scroll">
          <table className="picks">
            <thead><tr><th>Issuer</th><th>Rating</th><th>Years</th><th>Spread</th><th>Fair</th><th>Gap</th><th>Price</th><th>Verdict</th></tr></thead>
            <tbody>
              {flagged.map((b) => (
                <tr key={b.id} className={b.id === bond.id ? "on" : ""}>
                  <td><button onClick={() => choose(b)}>{b.issuer}</button></td><td>{b.rating}</td><td>{b.years}</td>
                  <td>{Math.round(b.spread)} bp</td><td>{Math.round(b.fair)} bp</td><td>{formatBp(Math.round(b.gap))}</td><td>{b.price.toFixed(2)}</td>
                  <td className={b.flag === "cheap" ? "up" : "down"}>{b.flag === "cheap" ? "Cheap" : "Rich"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Build the pair trade</h2>
        <p className="lead">Buy one bond and short another with the same rating. Matching DV01 removes the bet on rates, so you are left with the gap between them.</p>
        <div className="grid even">
          <div>
            <label className="field">Buy<select value={bond.id} onChange={(e) => setPicked(e.target.value)}>{ranked.map((b) => <option key={b.id} value={b.id}>{b.issuer}, {b.years}y ({formatBp(Math.round(b.gap))})</option>)}</select></label>
            <label className="field">Short<select value={short.id} onChange={(e) => setShortId(e.target.value)}>{ranked.filter((b) => b.id !== bond.id).map((b) => <option key={b.id} value={b.id}>{b.issuer}, {b.years}y ({formatBp(Math.round(b.gap))})</option>)}</select></label>
            <Slider label="Buy" unit="$ million" value={face} min={1} max={50} step={1} disabled={!ready} onChange={setFace} />
            <Slider label="Share of the gap that closes" unit="%" value={close} min={0} max={100} step={5} disabled={!ready} onChange={setClose} />
          </div>
          <dl>
            <dt>Buy {bond.issuer}</dt><dd>${face} million</dd>
            <dt>Short {short.issuer}</dt><dd>${trade.short_face.toFixed(1)} million</dd>
            <dt>Profit if {close}% of the gap closes</dt><dd className={trade.gap_closing < 0 ? "down" : "up"}>{dollars(trade.gap_closing)}</dd>
            <dt>Carry over 3 months</dt><dd className={trade.carry < 0 ? "down" : "up"}>{dollars(trade.carry)}</dd>
            <dt>If the gap widens 10 bp instead</dt><dd className="down">{dollars(trade.ten_bp_against)}</dd>
          </dl>
        </div>
        <p className="lead">Before the cost of borrowing the short bond, funding the long one, and crossing the bid-offer spread. On a real desk those costs can use up a small gap.</p>
      </section>

      <section className="panel three">
        <div><h2>Cheap is a question</h2><p>The model only sees rating, maturity and sector. A bond can sit above the curve because the market expects a downgrade. Check the news before calling it a bargain.</p></div>
        <div><h2>How the curve is fitted</h2><p>Spread = a + b × ln(1 + years). Each bond is measured against a curve fitted without it, so an odd bond cannot hide by pulling the line towards itself.</p></div>
        <div><h2>What breakeven means</h2><p>Extra spread earned over three months, divided by remaining duration. If the spread widens by more than that, a matching Treasury would have done better.</p></div>
      </section>
    </>
  );
}
