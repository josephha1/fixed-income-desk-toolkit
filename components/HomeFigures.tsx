"use client";

import { useEffect, useRef, useState } from "react";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import type { Headline } from "@/lib/home";
import { animateWhileVisible, useMotion } from "@/lib/motion";

const INTRO = 1.4; // seconds to run through the year

/** Four headline figures. Each runs through its last year of weekly readings and stops on the latest one. */
export default function HomeFigures({ figures }: { figures: Headline[] }) {
  return <div className="pods">{figures.map((f) => <Pod key={f.name} {...f} />)}</div>;
}

function Pod({ name, unit, readings }: Headline) {
  const last = readings.length - 1, [at, setAt] = useState(last), touched = useRef(false);
  const box = useRef<HTMLDivElement>(null), moving = useMotion();

  useEffect(() => {
    if (!moving) { setAt(last); return; }
    let start = 0; // read the real clock, so a slow device does not wait longer
    const stop = animateWhileVisible(box.current!, () => {
      if (touched.current) return stop(); // the visitor has taken over
      start ||= performance.now();
      const done = Math.min(1, (performance.now() - start) / 1000 / INTRO);
      setAt(Math.round((1 - (1 - done) ** 3) * last));
      if (done === 1) stop();
    });
    return stop;
  }, [moving, last]);

  const show = (value: number) => (unit === "bp" ? formatBp(value) : formatYield(value));
  const values = readings.map((r) => r.value), low = Math.min(...values), high = Math.max(...values);
  const x = (i: number) => (i / last) * 100, y = (v: number) => 36 - ((v - low) / (high - low || 1)) * 32;
  const path = (part: number[]) => "M" + part.map((v, i) => `${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join("L");
  const back = () => { touched.current = true; setAt(last); };
  const pick = (i: number) => { touched.current = true; setAt(Math.max(0, Math.min(last, i))); };

  return (
    <div className="pod" ref={box}>
      <h3>{name}</h3>
      <b>{show(readings[at].value)}</b>
      <span>{formatDate(readings[at].date)}</span>
      {/* The line is a slider: drag it, or use the arrow keys, to read any week */}
      <div className="spark">
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
          <path className="rest" d={path(values)} /><path d={path(values.slice(0, at + 1))} />
        </svg>
        <i style={{ left: `${x(at)}%`, top: `${(y(readings[at].value) / 40) * 100}%` }} />
        <input type="range" min={0} max={last} value={at} aria-label={`${name}, pick a week of the last year`}
          aria-valuetext={`${formatDate(readings[at].date)}, ${show(readings[at].value)}`}
          onChange={(e) => pick(Number(e.target.value))} onBlur={back} onPointerLeave={back}
          onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); pick(Math.round(((e.clientX - r.left) / r.width) * last)); }} />
      </div>
      <small>52-week range<br />{show(low)} to {show(high)}</small>
    </div>
  );
}
