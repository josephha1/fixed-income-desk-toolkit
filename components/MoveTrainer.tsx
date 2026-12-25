"use client";

import { useMemo, useState } from "react";
import CurveChart from "./CurveChart";
import { formatBp, formatDate } from "@/lib/format";
import { MOVE_MEANING } from "@/lib/moves";
import type { Tenor, Week } from "@/lib/types";

const ANSWERS = ["Bear steepener", "Bear flattener", "Bull steepener", "Bull flattener"];
const QUARTER = 13;
const CLEAR_MOVE_BP = 15; // skip moves too small to see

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
  const [score, setScore] = useState({ right: 0, total: 0 });

  const after = weeks[question], before = weeks[question - QUARTER], move = after.quarter_move!;

  function choose(name: string) {
    setAnswer(name);
    setScore((s) => ({ right: s.right + (name === move.name ? 1 : 0), total: s.total + 1 }));
  }
  function next() {
    const pool = questions[Math.floor(Math.random() * ANSWERS.length)].filter((i) => i !== question);
    setQuestion(pool[Math.floor(Math.random() * pool.length)]);
    setAnswer(null);
  }

  return (
    <>
      <div className="title">
        <h1>Name that move</h1>
        <span className="score">{score.right} right out of {score.total}</span>
      </div>
      <p className="move">
        These are real three-month moves in the Treasury curve. Compare the 2-year with the 10-year:
        did yields rise or fall, and which moved more?
      </p>
      <div className="grid">
        <section className="panel">
          <div className="legend">
            <span><i className="then" />Before{answer && `: ${formatDate(before.date)}`}</span>
            <span><i className="now" />After{answer && `: ${formatDate(after.date)}`}</span>
          </div>
          <CurveChart tenors={tenors} now={after} then={before} nowName="after" thenName="before" />
        </section>
        <aside className="panel">
          <h2>What would a trader call it?</h2>
          <div className="answers">
            {ANSWERS.map((name) => {
              const mark = !answer ? "" : name === move.name ? "right" : name === answer ? "wrong" : "";
              return (
                <button key={name} className={`btn ${mark}`} disabled={!!answer} onClick={() => choose(name)}>
                  {name}{mark === "right" ? " ✓" : mark === "wrong" ? " ✗" : ""}
                </button>
              );
            })}
          </div>
          <div aria-live="polite">
            {answer && (
              <>
                <p>
                  {answer === move.name ? "Correct." : `Not quite. This was a ${move.name.toLowerCase()}.`}{" "}
                  The 2Y moved {formatBp(move.short_bp)} and the 10Y {formatBp(move.long_bp)}, so 2s10s
                  changed by {formatBp(move.slope_bp)}.
                </p>
                <p>{MOVE_MEANING[move.name]}</p>
              </>
            )}
          </div>
          {answer && <p><button className="btn primary" onClick={next}>Next move</button></p>}
        </aside>
      </div>
    </>
  );
}
