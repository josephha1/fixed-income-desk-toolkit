"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import DriftCurve, { type CurveHandle } from "./DriftCurve";
import Hero from "./Hero";
import { formatBp, formatDate } from "@/lib/format";
import { animateWhileVisible, useMotion } from "@/lib/motion";
import { MOVE_MEANING } from "@/lib/moves";
import type { Move, Tenor, Week } from "@/lib/types";

const ANSWERS = ["Bear steepener", "Bear flattener", "Bull steepener", "Bull flattener"];
const QUARTER = 13;
const CLEAR_MOVE_BP = 15; // skip moves too small to see
const MORPH = 1.5; // seconds for three months of change
const PETALS = 20;

const OPENING = (
  <Hero title="Name that move" image="hidden">
    Real three-month moves in the Treasury curve. Compare the 2-year with the 10-year:
    did yields rise or fall, and which moved more?
  </Hero>
);

/** The two facts that decide the name. Every question here has the 2-year and 10-year moving the same way. */
function reasons({ short_bp, long_bp, slope_bp }: Move) {
  const rose = short_bp + long_bp > 0, wider = slope_bp > 0;
  return {
    level: `Both yields ${rose ? "rose" : "fell"}: the 2Y moved ${formatBp(short_bp)} and the 10Y ${formatBp(long_bp)}. That makes it a ${rose ? "bear" : "bull"} move.`,
    slope: `The ${wider === rose ? "10Y" : "2Y"} moved more, so 2s10s changed by ${formatBp(slope_bp)}. The gap got ${wider ? "wider, which is a steepener" : "narrower, which is a flattener"}.`,
  };
}

/** What the picked name would have looked like, for a wrong answer. */
function needs(name: string) {
  return `You picked a ${name.toLowerCase()}. For that, both yields would have to ${name.startsWith("Bear") ? "rise" : "fall"} and the gap would have to get ${name.endsWith("steepener") ? "wider" : "narrower"}.`;
}

export default function MoveTrainer({ tenors, weeks }: { tenors: Tenor[]; weeks: Week[] }) {
  // Only real three-month moves where both yields went the same way
  const questions = useMemo(() => ANSWERS.map((name) =>
    weeks.flatMap((w, i) => {
      const m = w.quarter_move;
      const clear = m && m.name === name && Math.abs(m.slope_bp) >= CLEAR_MOVE_BP && m.short_bp * m.long_bp > 0;
      return clear ? [i] : [];
    }),
  ), [weeks]);

  const [question, setQuestion] = useState(() => questions[1][questions[1].length - 1]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0, streak: 0, best: 0 });
  const [replay, setReplay] = useState(0);
  const chart = useRef<HTMLElement>(null), curve = useRef<CurveHandle>(null), onward = useRef<HTMLButtonElement>(null);
  const moving = useMotion();

  const after = weeks[question], before = weeks[question - QUARTER], move = after.quarter_move!;
  const correct = answer === move.name, why = reasons(move);

  // Let the curve travel from before to after, with a short trail. It always ends exactly on the real "after" curve.
  useLayoutEffect(() => {
    const read = (w: Week) => tenors.map((t) => w.yields[t.label] ?? null);
    const from = read(before), to = read(after);
    const at = (part: number) => to.map((v, i) => (v == null ? null : from[i] == null ? v : from[i] + (v - from[i]) * part));
    if (!moving) { curve.current!.draw(to); return; }
    curve.current!.draw(from);
    let time = -0.35, stop = () => {}; // a short pause on the starting curve
    const ease = (t: number) => { const p = Math.min(1, Math.max(0, t / MORPH)); return p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2; };
    stop = animateWhileVisible(chart.current!, (dt) => {
      time += dt;
      if (time > MORPH + 0.4) { curve.current!.draw(to); queueMicrotask(stop); return; }
      curve.current!.draw(at(ease(time)), [0.1, 0.2, 0.3, 0.4].map((late) => at(ease(time - late))));
    });
    return () => stop();
  }, [before, after, tenors, moving, replay]);

  function choose(name: string, keyboard: boolean) {
    if (answer) return;
    const right = name === move.name;
    setAnswer(name);
    setScore((s) => {
      const streak = right ? s.streak + 1 : 0;
      return { right: s.right + (right ? 1 : 0), total: s.total + 1, streak, best: Math.max(s.best, streak) };
    });
    if (!right) setReplay((n) => n + 1); // show the move once more, now with its measurements
    if (keyboard) requestAnimationFrame(() => onward.current?.focus({ preventScroll: true }));
  }
  function next() {
    const pool = questions[Math.floor(Math.random() * ANSWERS.length)].filter((i) => i !== question);
    setQuestion(pool[Math.floor(Math.random() * pool.length)]);
    setAnswer(null);
  }

  // Keys 1 to 4 answer from anywhere on the page
  const press = useRef(choose);
  useEffect(() => { press.current = choose; });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || (e.target as HTMLElement).closest?.("input, select, textarea")) return;
      const name = ANSWERS[Number(e.key) - 1];
      if (name) press.current(name, true);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  return (
    <>
      {OPENING}
      <div className="grid trainer">
        <section className="panel pool" ref={chart}>
          <div className="legend">
            <span><i className="then" />Before{answer && `: ${formatDate(before.date)}`}</span>
            <span><i className="now" />After{answer && `: ${formatDate(after.date)}`}</span>
            <button className="btn" onClick={() => setReplay((n) => n + 1)}>Show the move again</button>
          </div>
          <DriftCurve ref={curve} tenors={tenors} main={after} still={before} mainName="after" stillName="before" measure={answer ? ["2Y", "10Y"] : []} />
        </section>
        <aside className="panel">
          <h2>What would a trader call it?</h2>
          <p className="lead">Tap a stone, or press 1 to 4.</p>
          <div className="stones">
            {ANSWERS.map((name, i) => {
              const mark = !answer ? "" : name === move.name ? "right" : name === answer ? "wrong" : "left";
              return (
                <button key={name} className={mark} aria-disabled={!!answer} onClick={(e) => choose(name, e.detail === 0)}>
                  <span>
                    <small>{mark === "right" ? "✓ Answer" : mark === "wrong" ? "✗ Yours" : i + 1}</small>
                    <em>{name}</em>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      <div className="verdict">
        <Bloom streak={score.streak} />
        <p className="score"><b>{score.right}</b> right out of {score.total}. Streak {score.streak}, best {score.best}.</p>
        <div>
          {answer && <button className="btn primary" ref={onward} onClick={next}>Next move</button>}
          <div aria-live="polite">
            {answer ? (
              <>
                <h2>{correct ? "Correct." : `Not quite. This was a ${move.name.toLowerCase()}.`}</h2>
                <ol className="why"><li>{why.level}</li><li>{why.slope}</li>{!correct && <li>{needs(answer)}</li>}</ol>
                <p>{MOVE_MEANING[move.name]}</p>
              </>
            ) : <p className="lead">Each right answer in a row grows a petal, up to {PETALS}. A wrong one lets them go, and shows you why.</p>}
          </div>
        </div>
      </div>
    </>
  );
}

/** One petal for each right answer in a row, placed like seeds in a sunflower: each one turns 137.5 degrees from the last. */
function Bloom({ streak }: { streak: number }) {
  return (
    <svg className="bloom" viewBox="-120 -120 240 240" role="img" aria-label={`A flower with ${Math.min(streak, PETALS)} petals, one for each right answer in a row`}>
      <circle r="112" className="pond" /><circle r="96" className="ripple" /><circle r="78" className="ripple" />
      {Array.from({ length: PETALS }, (_, n) => PETALS - 1 - n).map((i) => {
        const size = (0.62 + (i / PETALS) * 0.42).toFixed(3); // later petals are longer and sit behind
        return (
          <g key={i} transform={`rotate(${(i * 137.5) % 360}) scale(${size})`}>
            <g className={`petal${i < streak ? " grown" : ""}`}><path d="M0 0C-30-34-22-78 0-100C22-78 30-34 0 0Z" /><path className="vein" d="M0-26V-82M-7-34Q-12-56-5-76M7-34Q12-56 5-76" /></g>
          </g>
        );
      })}
      <circle r="25" className="heart" /><text y="9" textAnchor="middle">{streak}</text>
    </svg>
  );
}
