"use client";

import CashFlows from "./CashFlows";
import Glide from "./BondGlide";
import Hero from "./Hero";
import LabBridge, { type Step } from "./LabBridge";
import LabCase, { LabNumber, LabSay } from "./LabCase";
import PriceCurve from "./PriceCurve";
import Slider from "./Slider";
import Term from "./Term";
import Words from "./Words";
import { yearAhead, type Flow } from "@/lib/bondYear";
import { points } from "@/lib/deal";
import { usePython } from "@/lib/engine";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { dollars } from "@/lib/money";
import { saveCsv, useCase, type Rules } from "@/lib/share";
import type { Curve } from "@/lib/types";

type Scenario = { shift: number; exact: number; duration: number; convexity: number };
export type BondLabResult = {
  yield: number; clean: number; accrued: number; dirty: number; macaulay: number; modified: number;
  convexity: number; dv01: number; position_dv01: number; market_value: number; treasury: number;
  g_spread: number; z_spread: number; chosen: Scenario; scenarios: Scenario[];
  hedges: { label: string; dv01: number; face_millions: number }[];
  flows: Flow[]; curve: [number, number, number][];
};
/** `value` is a yield or a clean price, whichever the bond is quoted by. */
type Inputs = { coupon: number; years: number; quote: string; value: number; face: number; shift: number };

const LIMIT = 400; // the largest yield change to test, in basis points. It is the width of the chart.
const OPENING: Inputs = { coupon: 6.5, years: 8, quote: "yield", value: 7.5, face: 10, shift: 100 };
const RULES: Rules<Inputs> = {
  coupon: { name: "c", min: 0, max: 15, step: 0.05 }, years: { name: "y", min: 0.25, max: 30, step: 0.25 },
  quote: { name: "q", options: ["yield", "price"] }, value: { name: "v", min: 0, max: 200, step: 0.01 },
  face: { name: "f", min: 1, max: 100, step: 1 }, shift: { name: "s", min: -LIMIT, max: LIMIT, step: 5 },
};
const cash = (v: number) => `${v <= -0.005 ? "−" : ""}$${Math.abs(v).toFixed(2)}`;
const share = (v: number) => `${Math.abs(v).toFixed(1)}%`;
const span = (years: number) => (years < 1 ? `${Math.round(years * 12)} months` : `${Number(years.toFixed(2))} ${years === 1 ? "year" : "years"}`);

export default function BondLab({ latest, opening }: { latest: Curve; opening: BondLabResult }) {
  const { inputs, aim, set, go, link } = useCase(RULES, OPENING);
  const { coupon, years, quote, face, shift } = inputs;
  const value = quote === "yield" ? Math.min(30, inputs.value) : Math.max(10, inputs.value); // a link can hold any number
  const { result: r, error, ready } = usePython<BondLabResult>("bond_lab", {
    coupon, years, quote, value, face_millions: face, shift_bp: shift, par_yields: latest.yields,
  }, opening);

  const same = (goal: Inputs) => (Object.keys(goal) as (keyof Inputs)[]).every((key) => goal[key] === aim[key]);
  const ten = latest.yields["10Y"]!, thirty = latest.yields["30Y"]!, waiting = !ready && !error && !same(OPENING);
  const cases: { name: string; hint: string; change: Partial<Inputs>; says: string }[] = [
    { name: "A company bond", hint: "8 years, at 7.5%", change: {}, says: "A loan to a company that is not among the safest. It costs less than $100, because lenders now want 7.5% a year and its coupon is only 6.5%." },
    { name: "Yields jump 2 points", hint: "The same bond on a bad day", change: { shift: 200 }, says: "The bond is the same, but new bonds now pay 2 points more. Nobody gives you the old price for an old bond." },
    { name: "A US Treasury", hint: "10 years to the government", change: { coupon: ten, years: 10, value: ten }, says: `You lend to the US government for 10 years at ${formatYield(ten)}, the Treasury yield of ${formatDate(latest.date)}. A new one costs $100.` },
    { name: "A company in trouble", hint: "Lenders want 18%", change: { coupon: 6, years: 4, value: 18 }, says: "Lenders doubt that this company can pay, so they want 18% a year. That pushes the price far below the $100 it has promised." },
    { name: "One payment in 30 years", hint: "No interest on the way", change: { coupon: 0, years: 30, value: thirty }, says: "There are no coupons. You pay a little today and get $100 in 30 years, so a change in yields moves the price a lot." },
  ];

  function switchQuote(next: "yield" | "price") {
    if (next !== quote) set({ quote: next, value: Number((next === "price" ? r.clean : r.yield).toFixed(3)) });
  }

  const c = r.chosen, move = (c.exact / r.market_value) * 100, extra = r.g_spread / 100, ends = r.flows[r.flows.length - 1][0], pays = coupon > 0;
  const year = yearAhead(r.flows, r.yield, c.shift), yearGain = (year.end / year.today - 1) * 100;
  const moved = c.shift === 0 ? ["If yields stay where they are, so does its price."] : [`If yields ${c.shift > 0 ? "rise" : "fall"} ${points(c.shift)}, its price ${c.shift > 0 ? "falls " : "rises "}`, <LabNumber key="move" value={move} format={share} />, "."];
  const say = waiting
    ? <LabSay shape="wait">Python is loading. It works out the bond in your link next.</LabSay>
    : <LabSay shape={pays ? "coupons" : "zero"}>
        This bond costs <LabNumber value={r.dirty} format={cash} /> for each $100 it pays back. It pays {pays ? [<LabNumber key="pay" value={coupon} format={cash} />, " a year for "] : "nothing at all for "}<LabNumber value={ends} format={span} />. {moved}
      </LabSay>;

  const steps: Step[] = [
    { name: "Price today", desk: "Dirty price", value: year.today, whole: true, about: "This is what the bond costs now, with any interest it already owes the seller." },
    { name: "Time passes", desk: "Pull to par", value: year.time, about: year.repaid ? "The bond is paid back within the year, so its price ends at exactly $100."
      : Math.abs(year.time) < 0.005 ? "The bond already costs what it pays back, so time alone changes nothing."
        : `A year goes by and the yield stays at ${formatYield(r.yield)}. The price moves ${year.time > 0 ? "up" : "down"} towards the $100 that is paid at the end.` },
    { name: "Coupons", desk: "Interest received", value: year.coupons, about: year.coupons < 0.005 ? "This bond pays no interest on the way."
      : `${year.payments === 1 ? "One payment arrives" : `${year.payments} payments arrive`} during the year. Here you keep the money as cash and do not invest it again.` },
    { name: c.shift < 0 ? "Yields fall" : "Yields rise", desk: `${formatBp(c.shift)} by then`, value: year.shift, about: year.repaid ? "The bond has been paid back by then, so yields no longer matter to it."
      : c.shift === 0 ? "Yields are the same in a year, so this step is flat. Move the slider to change that."
        : `The yield is ${formatYield(r.yield + c.shift / 100)} by then. New bonds pay ${c.shift > 0 ? "more, so this one is worth less" : "less, so this one is worth more"}.` },
    { name: "In a year", desk: "Bond plus cash", value: year.end, whole: true, about: `You hold a bond worth ${cash(year.price)} and ${cash(year.coupons)} in cash. That is ${share(yearGain)} ${yearGain < 0 ? "less" : "more"} than the bond cost.` },
  ];

  const save = () => saveCsv("bond-lab", [
    ["A made-up bond. The Treasury yields are real."], [`Treasury curve of ${formatDate(latest.date)}, 10-year yield, %`, ten], [],
    ["Input", "Value", "Unit"], ["Coupon", coupon, "% a year"], ["Maturity", years, "years"], [quote === "yield" ? "Yield" : "Clean price", value, quote === "yield" ? "%" : "for each $100"], ["Position size", face, "$ million of face value"], ["Yield change", shift, "bp"], [],
    ["Result", "Value", "Unit"], ["Clean price", r.clean, "for each $100"], ["Accrued interest", r.accrued, "for each $100"], ["Dirty price", r.dirty, "for each $100"], ["Yield", r.yield, "%"], ["Treasury yield, same maturity", r.treasury, "%"],
    ["G-spread", r.g_spread, "bp"], ["Z-spread", r.z_spread, "bp"], ["Macaulay duration", r.macaulay, "years"], ["Modified duration", r.modified, ""], ["Convexity", r.convexity, ""], ["Position DV01", r.position_dv01, "$"], [],
    ["One year from now", "For each $100"], ...steps.map((s) => [`${s.name} (${s.desk})`, s.value]), [],
    ["Yields change by, bp", "Gain or loss, $", "Duration says, $", "Duration and convexity say, $"], ...r.scenarios.map((s) => [s.shift, s.exact, s.duration, s.convexity]), [],
    ["Years from now", "Payment", "Worth today"], ...r.flows,
  ]);

  return (
    <>
      <Hero title={"Buy a bond.\nMove its yield."} image="certificate">
        A bond is a loan you can sell. Build one, and see what happens to its price, its risk and your money.
      </Hero>
      <div className="lab-made"><p><b>The bonds on this page are made up.</b> You build them yourself. The Treasury yields they are compared with are real, from {formatDate(latest.date)}.</p></div>
      {error && <p className="problem" role="alert">{error}</p>}

      <LabCase
        say={say} now={aim} disabled={!ready} link={link} save={save} restart={() => go(OPENING)} own="This is your own bond. Tap a case to compare it with something else."
        choices={cases.map((one) => { const goal = { ...OPENING, ...one.change }; return { name: one.name, hint: one.hint, says: one.says, on: same(goal), pick: () => go(goal) }; })}
      >
        {!waiting && <p>
          If you hold it to the end and every payment arrives, it earns {formatYield(r.yield)} a year. That is its <Term id="yield">yield</Term>. A <Term id="treasury">Treasury</Term> of the same length earns {formatYield(r.treasury)}.{" "}
          {Math.abs(extra) < 0.05 ? "The two are about the same, because the US government is the borrower everyone else is compared with." : extra > 0 ? `The other ${extra.toFixed(2)} points are pay for the risk that the borrower cannot pay.` : `This bond earns ${(-extra).toFixed(2)} points less than that.`}
        </p>}
      </LabCase>

      <div className="lab-bench bl-bench">
        <section>
          <h2>Your bond</h2>
          <Slider label="Coupon" unit="% a year" value={coupon} min={0} max={15} step={0.05} disabled={!ready} onChange={(v) => set({ coupon: v })} />
          <Slider label="Maturity" unit="years" value={years} min={0.25} max={30} step={0.25} disabled={!ready} onChange={(v) => set({ years: v })} />
          <div className="switch" role="group" aria-label="Quote by">
            <span>Quote by</span>
            <button aria-pressed={quote === "yield"} disabled={!ready} onClick={() => switchQuote("yield")}>Yield</button>
            <button aria-pressed={quote === "price"} disabled={!ready} onClick={() => switchQuote("price")}>Price</button>
          </div>
          {quote === "yield"
            ? <Slider label="Yield" unit="%" value={value} min={0} max={30} step={0.01} disabled={!ready} onChange={(v) => set({ value: v })} />
            : <Slider label="Clean price" value={value} min={10} max={200} step={0.125} disabled={!ready} onChange={(v) => set({ value: v })} />}
          <Slider label="Position size" unit="$ million" value={face} min={1} max={100} step={1} disabled={!ready} onChange={(v) => set({ face: v })} />
          <h2>What if?</h2>
          <Slider label="Yields change by" unit="bp" value={shift} min={-LIMIT} max={LIMIT} step={5} disabled={!ready} onChange={(v) => set({ shift: v })} />
          <p className="lead">100 <Term id="basis-point">basis points</Term> are 1 point. This slider and the bead on the chart are the same control.</p>
        </section>
        <section className="lab-part deep">
          <Words>Drag the bead to move the yield</Words>
          <p className="lab-look">Look at which way the lime line slopes. When a yield goes up, the price goes down.</p>
          <PriceCurve r={r} shift={c.shift} limit={LIMIT} disabled={!ready} onShift={(v) => set({ shift: v })} />
          <p className="lead">
            The straight line is what <Term id="duration">duration</Term> alone would say. The real price bends above it. That gap is <Term id="convexity">convexity</Term>, and it helps whoever owns the bond. The round lens magnifies the gap under the bead.
          </p>
        </section>
      </div>

      <section className="lab-band lime">
        <Words>What a trader reads first</Words>
        <p className="lab-look">Look for the last number. It says how much money a tiny change in yields costs.</p>
        <dl className="bl-desk">
          <div><dt>The price without interest owed</dt><dd><Glide value={r.clean} format={(v) => v.toFixed(3)} /></dd><dd><Term id="clean-price">Clean price</Term>. Add {r.accrued.toFixed(3)} owed to get {r.dirty.toFixed(3)}, the dirty price.</dd></div>
          <div><dt>What it earns a year</dt><dd><Glide value={r.yield} format={formatYield} /></dd><dd>Yield. A Treasury earns {formatYield(r.treasury)}.</dd></div>
          <div><dt>The extra pay over a Treasury</dt><dd><Glide value={r.g_spread} format={(v) => formatBp(Math.round(v))} /></dd><dd><Term id="g-spread">G-spread</Term>. The <Term id="z-spread">Z-spread</Term> is {formatBp(Math.round(r.z_spread))}.</dd></div>
          <div><dt>Lost if yields rise 0.01 points</dt><dd><Glide value={r.position_dv01} format={dollars} /></dd><dd>Position <Term id="dv01">DV01</Term>, on ${face} million.</dd></div>
        </dl>
      </section>

      <section className="lab-band deep">
        <Words>One year from now</Words>
        <p className="lab-look">Look at whether the lime bars are longer than the hollow ones. If they are, you end the year with more than you paid. Each bar opens where the one before it closed. Tap one for the reason.</p>
        <LabBridge steps={steps} write={cash} tick={(v) => `$${Number(v.toFixed(2))}`} fromZero={false} />
        <div className="bl-year">
          <Slider label="Yields in a year, compared with today" unit="bp" value={shift} min={-LIMIT} max={LIMIT} step={5} disabled={!ready} onChange={(v) => set({ shift: v })} />
          <p className="lead">For each $100 of face value. The scale does not start at zero, so the first and last marks are levels and not bars.</p>
        </div>
      </section>

      <div className="bl-pair">
        <section className="lab-part">
          <Words>The same move on your position</Words>
          <p className="lab-look">Look at how close the quick estimates come to the full sum.</p>
          <p className="bl-result">{c.exact < 0 ? "You lose" : "You gain"}<b><Glide value={Math.abs(c.exact)} format={dollars} /></b>on ${face} million of face value, if yields move {formatBp(c.shift)} today</p>
          <dl>
            <dt>Duration alone says</dt><dd><Glide value={c.duration} format={dollars} /></dd>
            <dt>Duration plus convexity says</dt><dd><Glide value={c.convexity} format={dollars} /></dd>
            <dt>Full repricing says</dt><dd><Glide value={c.exact} format={dollars} /></dd>
          </dl>
        </section>
        <section className="lab-part">
          <Words>Take out the rate risk</Words>
          <p className="lab-look">Look at the last column. Shorter Treasuries move less, so you need more of them.</p>
          <div className="scroll"><table className="soft">
            <thead><tr><th>Treasury</th><th>DV01 per $1 million</th><th>Sell short</th></tr></thead>
            <tbody>
              {r.hedges.map((h) => (
                <tr key={h.label}><td>{h.label}</td><td>{dollars(h.dv01)}</td><td><b><Glide value={h.face_millions} format={(v) => `$${v.toFixed(1)} million`} /></b></td></tr>
              ))}
            </tbody>
          </table></div>
          <p className="lead">This is a <Term id="hedge">hedge</Term>. Short this much of one new Treasury, and a move of 1 bp in all yields nets to about zero. You still carry the credit risk: if this bond&apos;s spread widens, you lose.</p>
        </section>
      </div>

      <section className="lab-band deep bl-beam">
        <Words>When do you get your money back?</Words>
        <p className="lab-look">Look for the point where the beam is level. On average, that is how long you wait for your money. Drag the pivot to feel the balance, then let go.</p>
        <CashFlows flows={r.flows} duration={r.macaulay} />
        <p className="lead">Each coin is a payment, placed at the time it arrives. The filled part is what it is worth today and the dashed ring is what it pays. The large coin holds the face value and the last coupon. A coin&apos;s area shows its value.</p>
      </section>

      <section className="lab-notes">
        <div><h2>Modified duration</h2><b><Glide value={r.modified} format={(v) => v.toFixed(2)} /></b><p>If the yield rises by 1 percentage point, the price falls by roughly {r.modified.toFixed(1)}%.</p></div>
        <div><h2>Convexity</h2><b><Glide value={r.convexity} format={(v) => v.toFixed(1)} /></b><p>The bend in the price line. For a 1 point move it adds about {(r.convexity / 200).toFixed(2)}% back, whichever way yields go.</p></div>
        <div><h2>What this leaves out</h2><p>Many high yield bonds can be repaid early by the company. That caps the upside, so real ones have less convexity than shown here.</p></div>
      </section>
    </>
  );
}
