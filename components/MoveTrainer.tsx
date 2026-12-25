"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import DriftCurve, { type CurveHandle } from "./DriftCurve";
import { useWidth } from "@/lib/chart";
import { formatDate } from "@/lib/format";
import { animateWhileVisible, useMotion } from "@/lib/motion";
import { QUARTER, type MoveQuestion } from "@/lib/moves";
import type { Tenor, Week } from "@/lib/types";

const MORPH = 1.5; // seconds for three months of change

type Props = { tenors: Tenor[]; weeks: Week[]; question: MoveQuestion; answered: boolean; missed: boolean };

/** The picture of "Name the move": the curve travels from three months before to the week of the question. */
export default function MoveTrainer({ tenors, weeks, question, answered, missed }: Props) {
  const box = useRef<HTMLDivElement>(null), curve = useRef<CurveHandle>(null);
  const [replay, setReplay] = useState(0);
  const phone = useWidth(box, 700) < 560, moving = useMotion();
  const after = weeks[question.week], before = weeks[question.week - QUARTER];
  useEffect(() => { if (missed) setReplay((n) => n + 1); }, [missed]); // show the move once more, now with its measurements

  // Let the curve travel from before to after, with a short trail. It always ends exactly on the real "after" curve.
  useLayoutEffect(() => {
    const read = (w: Week) => tenors.map((t) => w.yields[t.label] ?? null);
    const from = read(before), to = read(after);
    const at = (part: number) => to.map((v, i) => (v == null ? null : from[i] == null ? v : from[i] + (v - from[i]) * part));
    if (!moving) { curve.current!.draw(to); return; }
    curve.current!.draw(from);
    let time = -0.35, stop = () => {}; // a short pause on the starting curve
    const ease = (t: number) => { const p = Math.min(1, Math.max(0, t / MORPH)); return p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2; };
    stop = animateWhileVisible(box.current!, (dt) => {
      time += dt;
      if (time > MORPH + 0.4) { curve.current!.draw(to); queueMicrotask(stop); return; }
      curve.current!.draw(at(ease(time)), [0.1, 0.2, 0.3, 0.4].map((late) => at(ease(time - late))));
    });
    return () => stop();
  }, [before, after, tenors, moving, replay]);

  return (
    <div ref={box}>
      <div className="legend">
        <span><i className="then" />{formatDate(before.date)}</span>
        <span><i className="now" />{formatDate(after.date)}</span>
        <button type="button" className="btn" onClick={() => setReplay((n) => n + 1)}>Show the move again</button>
      </div>
      <DriftCurve ref={curve} tenors={tenors} main={after} still={before} mainName={formatDate(after.date)} stillName={formatDate(before.date)} height={phone ? 230 : 380} measure={answered ? ["2Y", "10Y"] : []} />
    </div>
  );
}
