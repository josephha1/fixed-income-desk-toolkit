"use client";

import { useEffect, useRef, useState } from "react";
import { animateWhileVisible, useMotion } from "@/lib/motion";

/* The small moving picture beside each tool on the home page.
   Every picture is a function of one clock. At time 0, and whenever motion is off, it shows the real latest values.
   All of them are decoration for the eye: the link beside them already says the name, the figure and the note. */

const W = 150, H = 104; // drawing size

/** Seconds this picture has been on screen. Stays at 0 when motion is off. */
function useClock() {
  const ref = useRef<SVGSVGElement>(null), [time, setTime] = useState(0), moving = useMotion();
  useEffect(() => {
    if (!moving) { setTime(0); return; }
    return animateWhileVisible(ref.current!, (_, total) => setTime(total));
  }, [moving]);
  return [ref, time] as const;
}
const smooth = (f: number) => f * f * (3 - 2 * f);
/** Goes round a list of states: rest on one, then glide to the next. mix is how far along the glide is, 0 to 1. */
function turn(time: number, count: number, rest = 2.4, glide = 1.2) {
  const n = Math.floor(time / (rest + glide)), part = time % (rest + glide);
  const mix = smooth(Math.max(0, (part - rest) / glide));
  return { from: n % count, to: (n + 1) % count, mix, near: (mix < 0.5 ? n : n + 1) % count };
}
const blend = (a: number, b: number, mix: number) => a + (b - a) * mix;
/** Turns values into an SVG path across the box, low values at the bottom. */
function line(values: number[], low: number, high: number, box = { x: 6, y: 26, w: 138, h: 72 }) {
  return "M" + values.map((v, i) =>
    `${(box.x + (i / (values.length - 1)) * box.w).toFixed(1)} ${(box.y + (1 - (v - low) / (high - low || 1)) * box.h).toFixed(1)}`).join("L");
}

function Picture({ clock, children }: { clock: React.RefObject<SVGSVGElement | null>; children: React.ReactNode }) {
  return <svg ref={clock} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">{children}</svg>;
}

/** Rates: today's curve flexes into the curve of a year ago and back. */
export function CurvePicture({ curves }: { curves: { date: string; values: number[] }[] }) {
  const [ref, time] = useClock(), { from, to, mix, near } = turn(time, curves.length);
  const all = curves.flatMap((c) => c.values), low = Math.min(...all), high = Math.max(...all);
  const values = curves[from].values.map((v, i) => blend(v, curves[to].values[i], mix));
  return (
    <Picture clock={ref}>
      <text x="75" y="12" textAnchor="middle">{curves[near].date}</text>
      <path className="thin" d={line(curves[0].values, low, high)} />
      <path className="thick" d={line(values, low, high)} />
    </Picture>
  );
}

/** News: the newest headlines drift past as slips, each with its source and date. */
export function NewsPicture({ slips }: { slips: { source: string; date: string }[] }) {
  const [ref, time] = useClock();
  return (
    <Picture clock={ref}>
      {slips.map((s, i) => (
        <g key={i} transform={`translate(${[4, 22, 10][i] + Math.sin(time * (0.5 + i * 0.13)) * 5} ${[0, 36, 71][i] + Math.sin(time * (0.7 - i * 0.12)) * 2})`}>
          <rect className="slip" width="122" height="32" rx="14" />
          <text x="12" y="14">{s.source}</text><text className="small" x="12" y="26">{s.date}</text>
        </g>
      ))}
    </Picture>
  );
}

/** Projections: the odds as a share of 100 dots. Which dots are filled changes, how many never does. */
export function OddsPicture({ odds }: { odds: number }) {
  const [ref, time] = useClock(), draw = Math.floor(time / 2.6);
  return (
    <Picture clock={ref}>
      {Array.from({ length: 100 }, (_, i) => {
        const spot = (i * 37 + draw * 29) % 100; // 37 shares no factor with 100, so each dot gets its own spot
        return <circle key={spot} className={i < odds ? "dot-on" : "dot-off"} cx={5 + (spot % 10) * 10} cy={7 + Math.floor(spot / 10) * 10} r="3.6" />;
      })}
      <text className="big" x="106" y="54">{odds}</text><text x="106" y="70">in 100</text>
    </Picture>
  );
}

/** Morning brief: a number, and the thread that ties it to its source. */
export function BriefPicture({ facts }: { facts: { name: string; value: string; source: string }[] }) {
  const [ref, time] = useClock(), { near, mix } = turn(time, facts.length, 2.6, 0.9), fact = facts[near];
  const shown = Math.abs(1 - 2 * mix); // fades out, swaps, fades in
  return (
    <Picture clock={ref}>
      <g opacity={shown}>
        <text x="75" y="12" textAnchor="middle">{fact.name}</text>
        <text className="big" x="75" y="38" textAnchor="middle">{fact.value}</text>
        <text x="75" y="99" textAnchor="middle">{fact.source}</text>
      </g>
      <path className="thread" pathLength="1" strokeDasharray={`${shown} 1`} d="M75 46C20 52 28 66 75 64S130 74 75 84" />
      <circle className="ink" cx="75" cy="46" r="3" /><circle className="ink" cx="75" cy="84" r="3" opacity={shown} />
    </Picture>
  );
}

/** Deal lab: who paid for the sample buyout, as a pile that sways but stands. Heights are true shares. */
export function TowerPicture({ parts }: { parts: number[] }) {
  const [ref, time] = useClock(), total = parts.reduce((a, b) => a + b, 0), equity = Math.round((parts[parts.length - 1] / total) * 100);
  let under = 0;
  return (
    <Picture clock={ref}>
      {parts.map((part, i) => {
        const height = (part / total) * 98, bottom = H - 2 - under;
        under += height;
        // Higher blocks swing further, like a real stack
        return <rect key={i} className={`part${i}`} x={8 + Math.sin(time * 1.5) * i * 3} y={bottom - height + 1} width="58" height={height - 2} rx={Math.min(7, height / 3)} />;
      })}
      <text x="84" y="22">equity</text><text className="big" x="84" y="42">{equity}%</text>
      <text x="84" y="76">debt</text><text className="big" x="84" y="96">{100 - equity}%</text>
    </Picture>
  );
}

/** Time machine: one curve for each year, with a year picked out in turn. */
export function YearsPicture({ years }: { years: { year: string; values: number[] }[] }) {
  const [ref, time] = useClock();
  const last = years.length - 1, picked = time < 1.5 ? last : (last + Math.floor((time - 1.5) / 0.55)) % years.length;
  const [paths] = useState(() => {
    const all = years.flatMap((y) => y.values), low = Math.min(...all), high = Math.max(...all);
    return years.map((y, i) => line(y.values, low, high, { x: 2 + i * 1.9, y: 68 - i * 2.5, w: 106, h: 34 })); // older years sit in front
  });
  // Back to front. Each year hides what is behind it, like hills. Made once, because only the picked year changes.
  const [hills] = useState(() => paths.map((d, i) => <g key={i}><path className="cover" d={`${d}V104H${2 + i * 1.9}Z`} /><path className="hill" d={d} /></g>).reverse());
  return (
    <Picture clock={ref}>
      {hills}
      <path className="thick" d={paths[picked]} />
      <text className="big" x="4" y="18">{years[picked].year}</text>
    </Picture>
  );
}

/** Credit: a year of SOFR inside the Federal Reserve's target range. A bead runs along it. */
export function SofrPicture({ weeks }: { weeks: { date: string; sofr: number; low: number; high: number }[] }) {
  const [ref, time] = useClock(), rest = 2, run = 7, part = time % (rest + run), last = weeks.length - 1;
  const at = part < rest ? last : smooth((part - rest) / run) * last, i = Math.min(last - 1, Math.floor(at)), near = weeks[Math.round(at)];
  const low = Math.min(...weeks.map((w) => Math.min(w.low, w.sofr))), high = Math.max(...weeks.map((w) => Math.max(w.high, w.sofr)));
  const x = (n: number) => 6 + (n / last) * 138, y = (v: number) => 36 + (1 - (v - low) / (high - low)) * 62;
  const edge = (key: "low" | "high") => weeks.map((w, n) => `${x(n).toFixed(1)} ${y(w[key]).toFixed(1)}`);
  return (
    <Picture clock={ref}>
      <text className="big" x="75" y="14" textAnchor="middle">{near.sofr.toFixed(2)}%</text>
      <text className="small" x="75" y="28" textAnchor="middle">{near.date}</text>
      <path className="band" d={`M${[...edge("high"), ...edge("low").reverse()].join("L")}Z`} />
      <path className="medium" d={`M${weeks.map((w, n) => `${x(n).toFixed(1)} ${y(w.sofr).toFixed(1)}`).join("L")}`} />
      <circle className="bead" cx={x(at)} cy={y(blend(weeks[i].sofr, weeks[i + 1].sofr, at - i))} r="6" />
    </Picture>
  );
}

/** Curve lab: one ten-year hop, or two five-year hops, must land in the same place at the same time. */
export function HopsPicture({ first, next, whole }: { first: string; next: string; whole: string }) {
  const [ref, time] = useClock(), rest = 1.6, run = 3.4, part = time % (rest + run);
  const done = part < rest ? 1 : (part - rest) / run, x = 8 + done * 134, hop = (done * 2) % 1;
  return (
    <Picture clock={ref}>
      <path className="medium" d="M8 58A67 50 0 0 1 142 58" /><path className="medium dash" d="M8 58A33.5 24 0 0 0 75 58A33.5 24 0 0 0 142 58" />
      <text x="75" y="32" textAnchor="middle">10y zero</text><text x="75" y="48" textAnchor="middle">{whole}</text>
      <text className="small" x="38" y="99" textAnchor="middle">5y {first}</text><text className="small" x="113" y="99" textAnchor="middle">+5y {next}</text>
      <circle className="bead" cx={x} cy={58 - 50 * Math.sqrt(Math.max(0, 1 - (2 * done - 1) ** 2))} r="6" />
      <circle className="ink" cx={x} cy={58 + 24 * Math.sqrt(Math.max(0, 1 - (2 * hop - 1) ** 2))} r="5" />
    </Picture>
  );
}

/** Bond lab: a seesaw. When the yield goes up the price goes down, by the sample bond's own amounts. */
export function SeesawPicture({ tilts }: { tilts: { shift: number; price: number }[] }) {
  const [ref, time] = useClock(), { from, to, mix, near } = turn(time, tilts.length, 1.8, 1.1), now = tilts[near];
  const angle = blend(tilts[from].price, tilts[to].price, mix) * -3; // three degrees for each 1% of price
  const lift = Math.tan((angle * Math.PI) / 180) * 52;
  const signed = (v: number, digits: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}%`;
  return (
    <Picture clock={ref}>
      <path className="medium" d={`M23 ${66 - lift}L127 ${66 + lift}`} />
      <path className="pivot" d="M75 68L88 100Q75 106 62 100Z" />
      <circle className="bead" cx="23" cy={66 - lift} r="21" /><circle className="bead" cx="127" cy={66 + lift} r="21" />
      <text className="small" x="23" y={64 - lift} textAnchor="middle">yield</text><text className="small" x="23" y={76 - lift} textAnchor="middle">{signed(now.shift / 100, 0)}</text>
      <text className="small" x="127" y={64 + lift} textAnchor="middle">price</text><text className="small" x="127" y={76 + lift} textAnchor="middle">{signed(now.price, 1)}</text>
    </Picture>
  );
}

/** Relative value: every bond leaves the fair line and goes to its true gap. Filled is cheap, a ring is rich. */
export function GapsPicture({ bonds }: { bonds: { years: number; gap: number; flag: string }[] }) {
  const [ref, time] = useClock(), { from, mix } = turn(time, 2, 2.6, 1.3), out = from === 0 ? 1 - mix : mix;
  const reach = Math.max(...bonds.map((b) => Math.abs(b.gap))), longest = Math.max(...bonds.map((b) => b.years));
  return (
    <Picture clock={ref}>
      <path className="medium dash" d="M4 54H146" />
      {bonds.map((b, i) => (
        <circle key={i} className={b.flag} cx={8 + (b.years / longest) * 134} cy={54 - (b.gap / reach) * 48 * out} r={b.flag === "fair" ? 2.4 : 5} />
      ))}
      <text className="small" x="138" y="16" textAnchor="end">cheap</text><text className="small" x="132" y="97" textAnchor="end">rich</text>
    </Picture>
  );
}

/** Trainer: the latest real example of each move. The 2-year and 10-year go from three months before to the date shown. */
export function MovesPicture({ moves }: { moves: { name: string; date: string; before: number[]; after: number[] }[] }) {
  const [ref, time] = useClock(), wait = 1.6, run = 1.2, end = 1.8, round = wait + run + end;
  // The clock starts late in the first round, so time 0 shows a finished move.
  const from = time + wait + run, n = Math.floor(from / round);
  const mix = smooth(Math.min(1, Math.max(0, ((from % round) - wait) / run + 1e-9)));
  const move = moves[n % moves.length], all = [...move.before, ...move.after];
  const low = Math.min(...all), high = Math.max(...all), y = (v: number) => 80 - ((v - low) / (high - low)) * 42;
  const now = move.before.map((v, i) => y(blend(v, move.after[i], mix)));
  return (
    <Picture clock={ref}>
      <text className="small" x="75" y="11" textAnchor="middle">{move.name}</text><text className="small" x="75" y="24" textAnchor="middle">{move.date}</text>
      <path className="medium dash" d={`M24 ${y(move.before[0])}L126 ${y(move.before[1])}`} />
      <path className="thick" d={`M24 ${now[0]}L126 ${now[1]}`} />
      <circle className="bead" cx="24" cy={now[0]} r="8" /><circle className="bead" cx="126" cy={now[1]} r="8" />
      <text className="small" x="24" y="101" textAnchor="middle">2Y</text><text className="small" x="122" y="101" textAnchor="middle">10Y</text>
    </Picture>
  );
}
