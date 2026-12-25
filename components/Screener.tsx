"use client";

import { useMemo, useState } from "react";
import Glide from "./BondGlide";
import BondScatter, { SHAPES } from "./BondScatter";
import { weight } from "./PairScale";
import Hero from "./Hero";
import LabCase, { LabNumber, LabSay } from "./LabCase";
import Slider from "./Slider";
import Term from "./Term";
import Words from "./Words";
import { usePython } from "@/lib/engine";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { dollars } from "@/lib/money";
import { saveCsv, useCase, type Rules } from "@/lib/share";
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
/** `rating` is what the chart shows, `sector` allows for industries, `threshold` is how unusual a gap must be to count. */
type Inputs = { rating: string; sector: boolean; threshold: number; picked: string; short: string; face: number; close: number; equal: boolean };
const OPENING: Inputs = { rating: "All", sector: true, threshold: 1.5, picked: "BB8", short: "", face: 10, close: 50, equal: false };
const NO_TRADE: Trade = { short_face: 0, dv01: 0, gap_closing: 0, carry: 0, ten_bp_against: 0 };

function Mark({ flag }: { flag: ScoredBond["flag"] }) {
  return <svg className={`key bub ${flag}`} width="20" height="20" viewBox="-12 -12 24 24" aria-hidden="true"><circle className="body" r={flag === "fair" ? 7 : 10} /><path d={SHAPES[flag]} /></svg>;
}

export default function Screener({ latest, universe, opening }: Props) {
  const rules = useMemo<Rules<Inputs>>(() => {
    const ids = universe.map((b) => b.id);
    return {
      rating: { name: "r", options: RATINGS }, sector: { name: "i", onOff: true }, threshold: { name: "u", min: 0.5, max: 4, step: 0.1 },
      picked: { name: "b", options: ids }, short: { name: "s", options: ids }, face: { name: "f", min: 1, max: 50, step: 1 },
      close: { name: "g", min: 0, max: 100, step: 5 }, equal: { name: "e", onOff: true },
    };
  }, [universe]);
  const { inputs, aim, set, go, link } = useCase(rules, OPENING);
  const { rating, sector, threshold, face, close, equal } = inputs;
  const { result, error, ready } = usePython<Screen>("screen", {
    bonds: universe, par_yields: latest.yields, use_sector: sector, threshold,
  }, opening);

  const bond = result.bonds.find((b) => b.id === inputs.picked)!;
  const ranked = useMemo(() => result.bonds.filter((b) => b.rating === bond.rating).sort((a, b) => b.score - a.score), [result, bond.rating]);
  const flagged = useMemo(() => result.bonds.filter((b) => b.flag !== "fair").sort((a, b) => b.score - a.score), [result]);

  // Pair trade: the picked bond against a chosen short in the same rating
  const short = ranked.find((b) => b.id === inputs.short && b.id !== bond.id)
    ?? [...ranked].reverse().filter((b) => b.id !== bond.id).sort((a, b) => a.score - b.score + (Math.abs(a.years - bond.years) - Math.abs(b.years - bond.years)) * 0.3)[0];
  const { result: trade, ready: traded } = usePython<Trade>("pair_trade", { buy: bond, sell: short, face_millions: face, close_share: close / 100 }, NO_TRADE);

  const ratio = bond.dv01 / short.dv01; // dollars of the short bond for each dollar bought
  const sellFace = equal ? face : face * ratio;
  const left = weight(bond, face) - weight(short, sellFace);
  const [everyBond, setEveryBond] = useState(false);
  const rows = everyBond ? [...result.bonds].sort((a, b) => b.score - a.score) : flagged;

  function choose(id: string) {
    const next = result.bonds.find((b) => b.id === id)!;
    set({ picked: id, short: "", ...(rating !== "All" && { rating: next.rating }) });
  }
  function show(r: string) {
    // Keep the picked bond on the chart: if it is filtered out, pick the cheapest one that is left
    const stays = r === "All" || bond.rating === r;
    set({ rating: r, ...(!stays && { short: "", picked: result.bonds.filter((b) => b.rating === r).sort((a, b) => b.score - a.score)[0].id }) });
  }

  // The large sentence counts the bonds on the chart
  const shown = result.bonds.filter((b) => rating === "All" || b.rating === rating), cheap = shown.filter((b) => b.flag === "cheap").length;
  const odd = shown.reduce((a, b) => (Math.abs(b.score) > Math.abs(a.score) ? b : a)), waiting = !ready && !error && (sector !== OPENING.sector || threshold !== OPENING.threshold);
  const same = (goal: Inputs) => (Object.keys(goal) as (keyof Inputs)[]).every((key) => goal[key] === aim[key]);
  const cases: { name: string; hint: string; change: Partial<Inputs>; says: string }[] = [
    { name: "All 70 bonds", hint: "The usual test", change: {}, says: `A bond counts as cheap or rich when its gap is at least ${OPENING.threshold} times the usual one for its rating.` },
    { name: "A stricter test", hint: "Only very odd gaps count", change: { threshold: 2.5, picked: "AA5" }, says: `A gap must now be 2.5 times the usual one to count, not ${OPENING.threshold}. What looked cheap may only have been noise.` },
    { name: "Ignore the industry", hint: "Compare by rating alone", change: { sector: false, picked: "A4" }, says: "The model no longer compares a bond with its own industry. If a whole industry pays more, its bonds now look cheap for that reason alone." },
    { name: "Only the safest", hint: "The 14 bonds rated AA", change: { rating: "AA", picked: "AA5" }, says: "Only the bonds with the best rating are left. They sit close to their line, so even a small gap is unusual here." },
    { name: "Cheap for a reason", hint: "A bond with a problem", change: { rating: "B", picked: "B5" }, says: "Vantry Networks pays far more than bonds like it, and the note on file says why: its loan is due in 14 months and has not been refinanced." },
  ];
  const say = waiting
    ? <LabSay shape="wait">Python is loading. It works out the case in your link next.</LabSay>
    : <LabSay shape="count">
        <LabNumber value={cheap} format={(v) => String(Math.round(v))} /> of these {shown.length} made-up {rating === "All" ? "" : `${rating} `}bonds {cheap === 1 ? "looks" : "look"} cheap. The most unusual one is <span className="lab-n words">{odd.issuer}</span>. Its gap is <LabNumber value={Math.abs(odd.score)} format={(v) => `${v.toFixed(1)} times`} /> the usual one.
      </LabSay>;

  const save = () => saveCsv("relative-value", [
    ["These 70 bonds and companies are made up. The Treasury yields are real."], [`Treasury curve of ${formatDate(latest.date)}, 10-year yield, %`, latest.yields["10Y"] ?? null],
    ["A gap counts from this many times the usual one", threshold], ["Allows for industries", sector ? "yes" : "no"], [],
    ["Issuer", "Rating", "Industry", "Coupon, %", "Years", "Spread, bp", "Fair spread, bp", "Gap, bp", "Gap in usual gaps", "Verdict", "Price", "Yield, %", "Duration", "DV01 per $1 million", "3-month breakeven, bp", "Issue size, $ million", "Note on file"],
    ...[...result.bonds].sort((a, b) => b.score - a.score).map((b) => [b.issuer, b.rating, b.sector, b.coupon, b.years, b.spread, b.fair, b.gap, b.score, b.flag, b.price, b.yield, b.duration, weight(b, 1), b.breakeven, b.size_millions, b.story]), [],
    ["Pair trade", ""], ["Buy", bond.issuer], ["Buy, $ million", face], ["Sell short", short.issuer], ["Sell short, $ million", sellFace],
    ...(traded ? [[`Result if ${close}% of the gap closes, $`, trade.gap_closing], ["Carry over 3 months, $", trade.carry], ["Result if the gap widens 10 bp, $", trade.ten_bp_against]] : []),
  ]);

  return (
    <>
      <Hero title={"Cheap or rich?"} image="floorToday">
        Two companies can look equally safe and still pay different interest. Find the bonds that pay too much or too little for their risk.
      </Hero>
      <div className="lab-made"><p><b>These 70 bonds and companies are made up.</b> Real corporate bond prices need a paid license, so the spreads were set by hand to look sensible for each rating. The Treasury yields are real, from {formatDate(latest.date)}.</p></div>
      {error && <p className="problem" role="alert">{error}</p>}

      <LabCase
        say={say} now={aim} disabled={!ready} link={link} save={save} restart={() => go(OPENING)} own="This is your own search. Tap a case to compare it with something else."
        choices={cases.map((c) => { const goal = { ...OPENING, ...c.change }; return { name: c.name, hint: c.hint, says: c.says, on: same(goal), pick: () => go(goal) }; })}
      >
        {!waiting && <p>
          {odd.issuer} pays {Math.abs(Math.round(odd.gap))} <Term id="basis-point">basis points</Term> a year {odd.gap < 0 ? "less" : "more"} than bonds like it, so it looks {odd.gap < 0 ? "expensive" : "cheap"}{odd.flag === "fair" ? ", but not by enough to count here" : ""}.
          {" "}&quot;Like it&quot; means the same rating and about the same length{sector ? ", with an allowance for its industry" : ""}. The usual gap is worked out for each rating. The desk calls this <Term id="relative-value">relative value</Term>.
        </p>}
      </LabCase>

      <section className="lab-band deep rv-band">
        <Words>Above the line pays extra</Words>
        <p className="lab-look">Look for the lime circles that float highest. Each circle is a bond, and the line is what a bond like it should pay. Tap one to see what the desk knows about it.</p>
        <div className="rv-filters">
          <div className="switch" role="group" aria-label="Rating">
            <span>Rating</span>
            {RATINGS.map((r) => <button key={r} aria-pressed={r === rating} onClick={() => show(r)}>{r === "All" ? "All 70" : r}</button>)}
          </div>
          <label className="check"><input type="checkbox" checked={sector} disabled={!ready} onChange={(e) => set({ sector: e.target.checked })} /> Allow for industries</label>
          <Slider label="How unusual a gap must be to count" unit="x the usual gap" value={threshold} min={0.5} max={4} step={0.1} disabled={!ready} onChange={(v) => set({ threshold: v })} />
        </div>
        <div className="rv-pool">
        <div className="rv-water">
          <div className="legend">
            <span><Mark flag="cheap" />Cheap, pays extra</span><span><Mark flag="rich" />Rich, pays less</span>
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
              <button aria-pressed={!equal} onClick={() => set({ equal: false })}>Match DV01</button>
              <button aria-pressed={equal} onClick={() => set({ equal: true })}>Match face value</button>
            </div>
            <p aria-live="polite">{equal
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
        </div>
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
      </section>

      <section className="lab-part">
        <Words>Bet on the gap and nothing else</Words>
        <p className="lab-look">Look at the profit if the gap closes, then at the loss if it widens. You buy one bond and sell another with the same rating short, which means you borrow it and sell it. Matching <Term id="dv01">DV01</Term> removes the bet on interest rates. The scale above shows the match.</p>
        <div className="bl-pair">
          <div>
            <label className="field">Buy<select value={bond.id} onChange={(e) => choose(e.target.value)}>{ranked.map((b) => <option key={b.id} value={b.id}>{b.issuer}, {b.years}y ({formatBp(Math.round(b.gap))})</option>)}</select></label>
            <label className="field">Short<select value={short.id} onChange={(e) => set({ short: e.target.value })}>{ranked.filter((b) => b.id !== bond.id).map((b) => <option key={b.id} value={b.id}>{b.issuer}, {b.years}y ({formatBp(Math.round(b.gap))})</option>)}</select></label>
            <Slider label="How much you buy" unit="$ million" value={face} min={1} max={50} step={1} disabled={!ready} onChange={(v) => set({ face: v })} />
            <Slider label="Share of the gap that closes" unit="%" value={close} min={0} max={100} step={5} disabled={!ready} onChange={(v) => set({ close: v })} />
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

      <section className="lab-part">
        <div className="title">
          <Words>{`${flagged.length} made-up bonds stand out`}</Words>
          <div className="switch" role="group" aria-label="Bonds in the table">
            <button aria-pressed={!everyBond} onClick={() => setEveryBond(false)}>Stand out</button>
            <button aria-pressed={everyBond} onClick={() => setEveryBond(true)}>All 70</button>
          </div>
        </div>
        <p className="lab-look">Look at the gap, then ask why it is there. Tap a name to load the bond on the chart.</p>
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

      <section className="lab-notes">
        <div><h2>Cheap is a question</h2><p>The model only sees rating, maturity and sector. A bond can sit above the curve because the market expects a downgrade. Read the news before you call it cheap.</p></div>
        <div><h2>How the curve is fitted</h2><p>Spread = a + b × ln(1 + years). Each bond is measured against a curve fitted without it, so an odd bond cannot hide by pulling the line towards itself.</p></div>
        <div><h2>What breakeven means</h2><p>Extra spread earned over three months, divided by remaining duration. If the spread widens by more than that, a matching Treasury would have done better.</p></div>
      </section>
    </>
  );
}
