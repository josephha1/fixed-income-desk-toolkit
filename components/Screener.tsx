"use client";

import { useMemo, useState } from "react";
import Glide from "./BondGlide";
import BondScatter, { SHAPES } from "./BondScatter";
import { weight } from "./PairScale";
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

const RATINGS = ["All", "AA", "A", "BBB", "BB", "B"];
const NO_TRADE: Trade = { short_face: 0, dv01: 0, gap_closing: 0, carry: 0, ten_bp_against: 0 };

function Mark({ flag }: { flag: ScoredBond["flag"] }) {
  return <svg className={`key bub ${flag}`} width="20" height="20" viewBox="-12 -12 24 24" aria-hidden="true"><circle className="body" r={flag === "fair" ? 7 : 10} /><path d={SHAPES[flag]} /></svg>;
}

export default function Screener({ latest, universe, opening }: Props) {
  const [rating, setRating] = useState("All"); // which bonds the chart shows
  const [useSector, setUseSector] = useState(true);
  const [threshold, setThreshold] = useState(1.5);
  const { result, error, ready } = usePython<Screen>("screen", {
    bonds: universe, par_yields: latest.yields, use_sector: useSector, threshold,
  }, opening);

  const [picked, setPicked] = useState("BB8");
  const bond = result.bonds.find((b) => b.id === picked)!;
  const ranked = useMemo(() => result.bonds.filter((b) => b.rating === bond.rating).sort((a, b) => b.score - a.score), [result, bond.rating]);
  const flagged = useMemo(() => result.bonds.filter((b) => b.flag !== "fair").sort((a, b) => b.score - a.score), [result]);

  // Pair trade: the picked bond against a chosen short in the same rating
  const [shortId, setShortId] = useState("");
  const [face, setFace] = useState(10);
  const [close, setClose] = useState(50);
  const short = ranked.find((b) => b.id === shortId && b.id !== bond.id)
    ?? [...ranked].reverse().filter((b) => b.id !== bond.id).sort((a, b) => a.score - b.score + (Math.abs(a.years - bond.years) - Math.abs(b.years - bond.years)) * 0.3)[0];
  const { result: trade, ready: traded } = usePython<Trade>("pair_trade", { buy: bond, sell: short, face_millions: face, close_share: close / 100 }, NO_TRADE);

  const [equalFace, setEqualFace] = useState(false); // shows what goes wrong without the hedge ratio
  const ratio = bond.dv01 / short.dv01; // dollars of the short bond for each dollar bought
  const sellFace = equalFace ? face : face * ratio;
  const left = weight(bond, face) - weight(short, sellFace);
  const [everyBond, setEveryBond] = useState(false);
  const rows = everyBond ? [...result.bonds].sort((a, b) => b.score - a.score) : flagged;

  function choose(id: string) {
    const next = result.bonds.find((b) => b.id === id)!;
    setPicked(id); setShortId("");
    if (rating !== "All") setRating(next.rating);
  }
  function show(r: string) {
    setRating(r);
    // Keep the picked bond on the chart: if it is filtered out, pick the cheapest one that is left
    if (r === "All" || bond.rating === r) return;
    setPicked(result.bonds.filter((b) => b.rating === r).sort((a, b) => b.score - a.score)[0].id);
    setShortId("");
  }

  return (
    <>
      <Hero title={"Cheap or rich?"} image="floorToday">
        Fit a curve through bonds of the same rating, find the ones that pay too much or too little, and build the trade.
      </Hero>
      <p className="move"><b>These 70 bonds and companies are made up.</b> Real corporate bond prices need a paid license, so the spreads were set by hand to look sensible for each rating. Treasury yields are real.</p>
      {error && <p className="problem" role="alert">{error}</p>}

      <div className="rv-filters">
        <div className="switch" role="group" aria-label="Rating">
          <span>Rating</span>
          {RATINGS.map((r) => <button key={r} aria-pressed={r === rating} onClick={() => show(r)}>{r === "All" ? "All 70" : r}</button>)}
        </div>
        <label className="check"><input type="checkbox" checked={useSector} disabled={!ready} onChange={(e) => setUseSector(e.target.checked)} /> Allow for sector differences</label>
        <Slider label="How unusual a gap must be to count (in typical misses)" value={threshold} min={0.5} max={4} step={0.1} disabled={!ready} onChange={setThreshold} />
      </div>

      <div className="rv-pool">
        <section className="panel rv-water">
          <div className="legend">
            <span><Mark flag="cheap" />Cheap, pays extra, pulls up</span><span><Mark flag="rich" />Rich, pays less, hangs down</span>
            <span><Mark flag="fair" />Close to fair</span><span><i className="then" />{rating === "All" ? "Fair value for each bond" : `Fitted ${rating} curve`}</span>
          </div>
          <BondScatter
            bonds={result.bonds} curve={rating === "All" ? null : result.curves[rating]} view={rating} picked={bond.id} onPick={choose}
            pair={{ buy: bond, sell: short, buyFace: face, sellFace }}
          />
          <div className="rv-pans" aria-live="polite">
            <p><span>Buy</span><b>{bond.issuer}</b>${face.toFixed(1)} million x {dollars(weight(bond, 1))} per $1 million<strong>{dollars(weight(bond, face))} per bp</strong></p>
            <p><span>Short</span><b>{short.issuer}</b>${sellFace.toFixed(1)} million x {dollars(weight(short, 1))} per $1 million<strong>{dollars(weight(short, sellFace))} per bp</strong></p>
          </div>
          <div className="rv-ratio">
            <div className="switch" role="group" aria-label="How to size the short">
              <button aria-pressed={!equalFace} onClick={() => setEqualFace(false)}>Match DV01</button>
              <button aria-pressed={equalFace} onClick={() => setEqualFace(true)}>Match face value</button>
            </div>
            <p aria-live="polite">{equalFace
              ? Math.abs(left) < 0.5 ? "Equal face values happen to balance here, because both bonds have the same DV01."
                : `Not balanced. You would still ${left > 0 ? "lose" : "gain"} about ${dollars(Math.abs(left))} for each 1 bp rise in yields.`
              : `Balanced. The hedge ratio is ${ratio.toFixed(2)}: short $${ratio.toFixed(2)} for each $1.00 you buy.`}</p>
          </div>
          <p className="lead">
            A bubble&apos;s area on the chart shows the size of the bond issue. {rating === "All"
              ? "Height is the gap to fair value in basis points, so bonds with different ratings can share one line. Years are spaced by ln(1 + years), as in the fit, which gives the crowded short end more room."
              : "Height is the spread. Each thread ends at that bond's own fair spread. This can sit off the curve, because it leaves that bond out of the fit and can allow for sector."}
            {" "}On the scale, area shows face value. With a keyboard, tab to a bond and use the arrow keys.
          </p>
        </section>
        <aside aria-live="polite">
          <h2>{bond.issuer}</h2>
          <p>A made-up bond. {bond.coupon}% coupon, {bond.years} years, {bond.rating}, {bond.sector.toLowerCase()}</p>
          <p className={`rv-verdict ${bond.flag}`}><Mark flag={bond.flag} /><b><Glide value={bond.gap} format={(v) => formatBp(Math.round(v))} /></b>{bond.flag === "fair" ? "close to fair value" : `${bond.flag} against fair value`}</p>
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

      <section>
        <h2>Build the pair trade</h2>
        <p className="lead">Buy one bond and short another with the same rating. Matching DV01 removes the bet on rates, so you are left with the gap between them. The scale above shows the match.</p>
        <div className="bl-pair">
          <div>
            <label className="field">Buy<select value={bond.id} onChange={(e) => choose(e.target.value)}>{ranked.map((b) => <option key={b.id} value={b.id}>{b.issuer}, {b.years}y ({formatBp(Math.round(b.gap))})</option>)}</select></label>
            <label className="field">Short<select value={short.id} onChange={(e) => setShortId(e.target.value)}>{ranked.filter((b) => b.id !== bond.id).map((b) => <option key={b.id} value={b.id}>{b.issuer}, {b.years}y ({formatBp(Math.round(b.gap))})</option>)}</select></label>
            <Slider label="Buy" unit="$ million" value={face} min={1} max={50} step={1} disabled={!ready} onChange={setFace} />
            <Slider label="Share of the gap that closes" unit="%" value={close} min={0} max={100} step={5} disabled={!ready} onChange={setClose} />
          </div>
          {traded ? (
            <dl>
              <dt>Buy {bond.issuer}</dt><dd>${face} million</dd>
              <dt>Short {short.issuer}, matching DV01</dt><dd><Glide value={trade.short_face} format={(v) => `$${v.toFixed(1)} million`} /></dd>
              <dt>{trade.gap_closing < 0 ? "Loss" : "Profit"} if {close}% of the gap closes</dt><dd><Glide value={trade.gap_closing} format={dollars} /></dd>
              <dt>{trade.carry < 0 ? "Carry paid" : "Carry earned"} over 3 months</dt><dd><Glide value={trade.carry} format={dollars} /></dd>
              <dt>Loss if the gap widens 10 bp instead</dt><dd><Glide value={trade.ten_bp_against} format={dollars} /></dd>
            </dl>
          ) : <p className="lead">The profit figures appear when Python has loaded.</p>}
        </div>
        <p className="lead">Before the cost of borrowing the short bond, funding the long one, and crossing the bid-offer spread. On a real desk those costs can use up a small gap.</p>
      </section>

      <section>
        <div className="title">
          <h2>{flagged.length} made-up bonds stand out</h2>
          <div className="switch" role="group" aria-label="Bonds in the table">
            <button aria-pressed={!everyBond} onClick={() => setEveryBond(false)}>Stand out</button>
            <button aria-pressed={everyBond} onClick={() => setEveryBond(true)}>All 70</button>
          </div>
        </div>
        <div className="scroll">
          <table className="picks soft">
            <thead><tr><th>Issuer</th><th>Rating</th><th>Years</th><th>Spread</th><th>Fair</th><th>Gap</th><th>Price</th><th>Verdict</th></tr></thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id} className={b.id === bond.id ? "on" : ""}>
                  <td><button aria-pressed={b.id === bond.id} onClick={() => choose(b.id)}>{b.issuer}</button></td><td>{b.rating}</td><td>{b.years}</td>
                  <td>{Math.round(b.spread)} bp</td><td>{Math.round(b.fair)} bp</td><td>{formatBp(Math.round(b.gap))}</td><td>{b.price.toFixed(2)}</td>
                  <td><Mark flag={b.flag} />{b.flag[0].toUpperCase() + b.flag.slice(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bl-notes">
        <div><h2>Cheap is a question</h2><p>The model only sees rating, maturity and sector. A bond can sit above the curve because the market expects a downgrade. Check the news before calling it a bargain.</p></div>
        <div><h2>How the curve is fitted</h2><p>Spread = a + b × ln(1 + years). Each bond is measured against a curve fitted without it, so an odd bond cannot hide by pulling the line towards itself.</p></div>
        <div><h2>What breakeven means</h2><p>Extra spread earned over three months, divided by remaining duration. If the spread widens by more than that, a matching Treasury would have done better.</p></div>
      </section>
    </>
  );
}
