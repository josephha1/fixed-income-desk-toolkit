"use client";

import Glide from "./Glide";
import { Ring } from "./RingLink";
import Term from "./Term";
import Words from "./Words";
import YieldGap from "./YieldGap";
import { inWords, percent } from "@/lib/curveWords";
import { formatBp, formatDate } from "@/lib/format";
import type { Curve } from "@/lib/types";

/** A yield names its maturity. A gap names its two. */
type Figure = { desk: string; plain: string; about: React.ReactNode; tenor?: string; short?: string; long?: string };

const FIGURES: Figure[] = [
  {
    desk: "2Y yield", tenor: "2Y", plain: "a year, to lend for 2 years",
    about: <>The 2-year mostly reflects where investors expect the Fed to set rates over the next two years.</>,
  },
  {
    desk: "10Y yield", tenor: "10Y", plain: "a year, to lend for 10 years",
    about: <>The 10-year is the benchmark for most company bonds. A company&apos;s 10-year bond is quoted as this yield plus a <Term id="spread">spread</Term>.</>,
  },
  {
    desk: "2s10s", short: "2Y", long: "10Y", plain: "extra, for 10 years instead of 2",
    about: <>Desks call this gap a slope. Below zero, short loans pay more than long ones, and the curve is <Term id="inversion">inverted</Term>. That has often come before recessions.</>,
  },
  {
    desk: "5s30s", short: "5Y", long: "30Y", plain: "extra, for 30 years instead of 5",
    about: <>This is the slope of the long end. It tends to move with inflation worries and government borrowing more than with the next Fed meeting.</>,
  },
];

const read = (curve: Curve, f: Figure) => (f.tenor ? curve.yields[f.tenor] : curve.slopes[f.desk]) ?? null;

/** Four numbers, each as large as the screen allows. They open one at a time to show their math. */
export default function RatesNumbers({ latest, then, ago }: { latest: Curve; then: Curve; ago: string }) {
  return (
    <section className="rt-four" aria-labelledby="rates-four">
      <div className="rt-top">
        <Words id="rates-four" className="rt-title">Four numbers desks watch</Words>
        <p>
          Two yields and two gaps between yields, at the close of {formatDate(latest.date)}. Open one to see its math.
          Gaps are counted in <Term id="basis-point">basis points</Term>, or bp. One is 0.01%.
        </p>
      </div>
      {FIGURES.map((f) => {
        const now = read(latest, f), before = read(then, f);
        const move = now == null || before == null ? null : Math.round(f.tenor ? (now - before) * 100 : now - before);
        return (
          <details key={f.desk} name="rates-math">
            <summary>
              <span className="rt-desk-word">{f.desk}</span>
              <b>{now == null ? "–" : <Glide value={now} format={(v) => (f.tenor ? percent(v) : formatBp(Math.round(v)))} />}</b>
              <span className="rt-plain">
                {f.plain}
                {move != null && <small>{move ? `${move > 0 ? "Up" : "Down"} ${Math.abs(move)} bp` : "No change"} {ago}</small>}
              </span>
              <span className="rt-open">Show the math <Ring size={44} /></span>
            </summary>
            <div className="rt-math">
              {f.tenor ? <YieldMath latest={latest} then={then} tenor={f.tenor} /> : <GapMath latest={latest} short={f.short!} long={f.long!} />}
              <p className="rt-about">{f.about}</p>
            </div>
          </details>
        );
      })}
    </section>
  );
}

function YieldMath({ latest, then, tenor }: { latest: Curve; then: Curve; tenor: string }) {
  const now = latest.yields[tenor], before = then.yields[tenor];
  if (now == null || before == null) return <p>This yield was not published on one of the two days.</p>;
  return (
    <>
      <div>
        <p className="rt-sum">$100 pays <b>${now.toFixed(2)}</b> a year</p>
        <p>
          This is a <Term id="par">par</Term> yield. Treasury works it out and publishes it. A new {inWords(tenor)} bond that pays this
          much interest would be worth exactly its face value of $100. Half of the interest comes every six months.
        </p>
        <p>The ruler shows how far the yield moved since {formatDate(then.date)}.</p>
      </div>
      <YieldGap first={{ name: formatDate(then.date), value: before }} second={{ name: formatDate(latest.date), value: now }} />
    </>
  );
}

function GapMath({ latest, short, long }: { latest: Curve; short: string; long: string }) {
  const a = latest.yields[short], b = latest.yields[long];
  if (a == null || b == null) return <p>One of the two yields was not published that day.</p>;
  return (
    <>
      <div>
        <p className="rt-sum">({percent(b)} − {percent(a)}) × 100 = <b>{formatBp(Math.round((b - a) * 100))}</b></p>
        <p>Take the {inWords(long)} yield and subtract the {inWords(short)} yield. One basis point is 0.01%, so multiply by 100.</p>
      </div>
      <YieldGap first={{ name: `${short} yield`, value: a }} second={{ name: `${long} yield`, value: b }} />
    </>
  );
}
