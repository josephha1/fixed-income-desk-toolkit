"use client";

import { useEffect, useRef, useState } from "react";
import { useSeen } from "@/lib/chart";
import { useMotion } from "@/lib/motion";
import { monthYear } from "@/lib/projections";
import { RECESSIONS } from "@/lib/recessions";

type Props = {
  series: [string, number][];
  through: string;
  /** The highest reading since 2022, marked on the rim. */
  peak: [string, number];
  /** Which month the needle shows. The same month is marked on the chart below. */
  index: number; onChange: (index: number) => void;
};

const R = 118, CX = 150, CY = 148;
const MONTHS_A_SECOND = 45;
const point = (p: number, r: number) => {
  const angle = Math.PI * (1 - p / 100);
  return [CX + r * Math.cos(angle), CY - r * Math.sin(angle)].map((v) => v.toFixed(2));
};
const arc = (r: number) => `M${CX - r},${CY}A${r},${r} 0 0 1 ${CX + r},${CY}`;

/** A barometer from 0% to 100% for the New York Fed's recession model. */
export default function RecessionDial({ series, through, peak, index, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box), motion = useMotion();
  const [playing, setPlaying] = useState(false);
  const [month, value] = series[index], last = series.length - 1;
  const shown = motion && !seen ? 0 : value; // the needle swings up from zero when you reach it

  useEffect(() => {
    if (!playing) return;
    if (!motion) { setPlaying(false); return; }
    let frame = 0, at = index;
    const began = performance.now(), from = index;
    const tick = (now: number) => { // the first frame can carry a time from just before `began`
      const next = Math.min(last, from + Math.floor((Math.max(0, now - began) / 1000) * MONTHS_A_SECOND));
      if (next !== at) onChange(at = next);
      if (next === last) setPlaying(false); else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // The month moves on every frame, so it must not restart this effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, motion]);

  const choose = (i: number) => { setPlaying(false); onChange(i); };
  const recession = RECESSIONS.some(([from, to]) => month >= from && month.slice(0, 7) <= to.slice(0, 7));
  const outcome = month.slice(0, 7) > through.slice(0, 7) ? "This month was still ahead when the model was last updated."
    : recession ? "The US was in recession that month, by the NBER's dates." : "The NBER has dated no recession for that month.";

  return (
    <div className="dial" ref={box}>
      <svg viewBox="0 0 300 172" role="img" aria-label={`Dial from 0% to 100%, pointing at ${value.toFixed(1)}%`} className={playing ? "playing" : ""}>
        {[64, 72, 80, 88].map((r) => <path key={r} className="engraved" d={arc(r)} />)}
        <path className="rim" d={arc(R)} pathLength="100" />
        <path className="level" d={arc(R)} pathLength="100" style={{ strokeDashoffset: 100 - shown }} />
        {Array.from({ length: 11 }, (_, i) => {
          const [x1, y1] = point(i * 10, R - 12), [x2, y2] = point(i * 10, i % 5 ? R - 18 : R - 25);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
        {[0, 50, 100].map((p) => {
          const [x, y] = point(p, R + 17);
          return <text key={p} x={x} y={p === 50 ? Number(y) + 6 : CY + 20} textAnchor="middle">{p}%</text>;
        })}
        <path className="peak" d="M0,0l-6,-11h12Z" transform={`translate(${point(peak[1], R + 9).join(" ")}) rotate(${peak[1] * 1.8 - 90})`} />
        <g className="needle" style={{ transform: `rotate(${shown * 1.8 - 90}deg)` }}>
          <path d={`M${CX - 5},${CY}Q${CX - 3},${CY - 60} ${CX},${CY - R + 10}Q${CX + 3},${CY - 60} ${CX + 5},${CY}Z`} />
        </g>
        <circle className="hub" cx={CX} cy={CY} r="9" />
      </svg>
      <div>
        <p className="formula"><b>{value.toFixed(1)}%</b><br />chance of recession in {monthYear(month)}{index === last ? ", the latest reading" : ""}</p>
        <p className="outcome">{outcome}</p>
        <input type="range" aria-label="Month being predicted" aria-valuetext={`${monthYear(month)}, ${value.toFixed(1)}%`}
          min={0} max={last} value={index} onChange={(e) => choose(Number(e.target.value))} />
        <div className="presets">
          {motion && (
            <button className="btn" onClick={() => {
              if (!playing && index === last) onChange(0);
              setPlaying(!playing);
            }}>{playing ? "Pause" : "Play since 1960"}</button>
          )}
          <button className="btn" onClick={() => choose(series.findIndex(([d]) => d === peak[0]))}>{monthYear(peak[0])}</button>
          <button className="btn" onClick={() => choose(last)}>Latest</button>
        </div>
        <p className="outcome">The small triangle on the rim marks {peak[1].toFixed(0)}%, the highest reading since 2022.</p>
      </div>
    </div>
  );
}
