"use client";

import { useMemo, useRef, useState } from "react";
import Slider from "./Slider";
import Term from "./Term";
import Words from "./Words";
import { useWidth } from "@/lib/chart";
import { percent, yearsOf } from "@/lib/curveWords";
import { formatDate } from "@/lib/format";
import { mixList, useGlide } from "@/lib/glide";
import type { Curve } from "@/lib/types";

const MOST = 5;    // the highest guess, in percent a year
const TIE = 0.05;  // percentage points. A smaller gap than this counts as the same
const START = 2;   // the pace the Fed aims for

const short = (value: number) => percent(Number(value.toFixed(2)), Number.isInteger(value) ? 0 : 2); // "2%", "2.17%"

/** Two bonds of the same length, one ordinary and one protected from inflation. The visitor's own guess decides between them. */
export default function RatesInflation({ latest }: { latest: Curve }) {
  const { real = {}, breakeven = {}, yields } = latest;
  const tenors = Object.keys(real).filter((t) => yields[t] != null && breakeven[t] != null);
  const [picked, setPicked] = useState("10Y");
  const [guess, setGuess] = useState(START);
  const tenor = tenors.includes(picked) ? picked : tenors[0];
  if (!tenor) return null; // no real yields that day

  // Like a desk, the page adds the real yield and inflation. Compounding both properly changes the
  // answer by less than 0.1 points, which tests/test_breakeven.py checks.
  const ordinary = yields[tenor]!, base = real[tenor]!, even = breakeven[tenor]!, years = parseInt(tenor);
  const total = base + guess, gap = total - ordinary;
  const winner = Math.abs(gap) < TIE ? null : gap > 0 ? "protected" : "ordinary";

  return (
    <section className="rt-real" aria-labelledby="rates-real">
      <div className="rt-top">
        <Words id="rates-real" className="rt-title">After inflation</Words>
        <p>
          Interest is worth less if prices rise while you wait. So the US government also sells bonds that pay a <Term id="real-yield">real yield</Term> plus
          whatever inflation turns out to be. They are called <Term id="tips">TIPS</Term>. Guess the inflation, and see which bond comes out ahead.
        </p>
      </div>

      <div className="rt-guess">
        <div>
          <div className="switch" role="group" aria-label="Length of both bonds">
            <span>Length of both bonds</span>
            {tenors.map((t) => <button key={t} aria-pressed={t === tenor} onClick={() => setPicked(t)}>{parseInt(t)} years</button>)}
          </div>
          <Slider label="Your guess: prices rise each year by" unit="%" value={guess} min={0} max={MOST} step={0.01} onChange={setGuess} />
          <div className="rt-marks">
            <button className="btn" onClick={() => setGuess(START)}>The Fed&apos;s goal, {START}%</button>
            <button className="btn" onClick={() => setGuess(even)}>The even point, {percent(even)}</button>
          </div>
          <p className="rt-verdict" aria-live="polite">
            If prices rise {short(guess)} a year for {yearsOf(years)},{" "}
            {winner == null
              ? <><b>both bonds</b> would have paid about the same.</>
              : <><b>the {winner === "protected" ? "inflation-protected" : "ordinary"} Treasury</b> would have paid more.</>}
          </p>
        </div>
        <Towers ordinary={ordinary} base={base} guess={guess} winner={winner} years={years} onGuess={setGuess} />
      </div>

      <div className="rt-small">
        <p>
          <b>The even point.</b> The ordinary bond pays {percent(ordinary)} and the protected one {percent(base)} plus inflation. They tie when prices
          rise {percent(even)} a year. Desks call that number <Term id="breakeven">breakeven</Term> inflation.
        </p>
        <p>
          <b>This is arithmetic, not advice.</b> It uses the yields of {formatDate(latest.date)} and counts both bonds held to the end, before tax, with prices
          rising at one steady pace. It adds real yield and inflation, as desks do. The Fed&apos;s goal of 2% is
          its <a href="https://www.federalreserve.gov/faqs/economy_14400.htm" target="_blank" rel="noreferrer">own statement</a>, for a slightly different price index.
        </p>
        <details>
          <summary>All five lengths as a table</summary>
          <div className="scroll">
            <table>
              <thead><tr><th>Length</th><th>Ordinary</th><th>Real yield</th><th>Even point</th></tr></thead>
              <tbody>{tenors.map((t) => <tr key={t}><th>{parseInt(t)} years</th><td>{percent(yields[t]!)}</td><td>{percent(real[t]!)}</td><td>{percent(breakeven[t]!)}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      </div>
    </section>
  );
}

type TowerProps = { ordinary: number; base: number; guess: number; winner: "protected" | "ordinary" | null; years: number; onGuess: (value: number) => void };

const TOP = 78, BOTTOM = 62, GRIP = 24;

/** What each bond pays in a year, as two towers on one scale. The top of the right one can be dragged. */
function Towers({ ordinary, base, guess, winner, years, onGuess }: TowerProps) {
  const box = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState(false);
  const grabbed = useRef(0); // where on the pebble the finger is, so that it never jumps
  const W = useWidth(box, 560), H = W < 420 ? 420 : 480;
  const target = useMemo(() => [ordinary, base, base + guess, Math.max(ordinary, base + MOST)], [ordinary, base, guess]);
  const [a, b, top, most] = useGlide<(number | null)[]>(target, mixList, box, { ms: held ? 60 : 450 }) as number[];

  const floor = H - BOTTOM, y = (v: number) => floor - (floor - TOP) * (v / most);
  const wide = Math.min(190, W * 0.4), left = W * 0.26, right = W * 0.74, round = Math.min(34, wide / 4);
  const added = Math.max(0, y(b) - y(top));

  function drag(e: React.PointerEvent<SVGGElement>) {
    if (!held) return;
    const value = ((floor - (e.clientY - grabbed.current)) / (floor - TOP)) * target[3] - base;
    onGuess(Math.round(Math.min(MOST, Math.max(0, value)) * 20) / 20);
  }

  return (
    <div className="rt-towers" ref={box}>
      <svg width={W} height={H} role="img" aria-label={`The ordinary ${years}-year Treasury pays ${percent(ordinary)} a year. The protected one pays ${percent(base)} plus your guess of ${percent(guess)}, so ${percent(base + guess)}.`}>
        <line className="base-line" x1={0} x2={W} y1={floor} y2={floor} />
        <rect className="plain" x={left - wide / 2} width={wide} y={y(a)} height={floor - y(a)} rx={round} />
        <rect className="plain" x={right - wide / 2} width={wide} y={y(b)} height={floor - y(b)} rx={round} />
        <rect className="hope" x={right - wide / 2} width={wide} y={y(top)} height={Math.max(0, added - 3)} rx={Math.min(round, added / 2)} />
        <line className="level" x1={0} x2={W} y1={y(a)} y2={y(a)} />
        <text className="figure" x={left} y={y(a) - 14}>{percent(ordinary)}</text>
        <text className="inside" x={left} y={floor - 38}>fixed</text>
        <text className="inside" x={left} y={floor - 18}>each year</text>
        <text className="inside figure" x={right} y={floor - 38}>{percent(base)}</text>
        <text className="inside" x={right} y={floor - 16}>real yield</text>
        {added > 62 && <text x={right} y={y(b) - 14}>+ your guess</text>}
        <text className={winner === "ordinary" ? "won" : undefined} x={left} y={H - 34}>Ordinary</text>
        <text className={winner === "protected" ? "won" : undefined} x={right} y={H - 34}>Protected</text>
        {winner && <text className="won" x={winner === "ordinary" ? left : right} y={H - 12}>pays more</text>}
        <g
          className={`grip${held ? " held" : ""}`} style={{ transform: `translate(${right}px, ${y(top) - GRIP}px)` }} aria-hidden="true"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); grabbed.current = e.clientY - y(top); setHeld(true); }}
          onPointerMove={drag} onPointerUp={() => setHeld(false)} onPointerCancel={() => setHeld(false)} onLostPointerCapture={() => setHeld(false)}
        >
          <rect x={-wide / 2} width={wide} y={-GRIP - 12} height={GRIP * 2 + 16} className="reach" />
          <rect x={-58} width={116} y={-21} height={42} rx={21} className="knob" />
          <text y={6}>{percent(base + guess)}</text>
          <path d="M-40 -3L-34 -9L-28 -3M-40 3L-34 9L-28 3" transform="translate(-10 0)" />
        </g>
      </svg>
      <p>Drag the pebble on the right, or use the slider. The towers are drawn to scale.</p>
    </div>
  );
}
