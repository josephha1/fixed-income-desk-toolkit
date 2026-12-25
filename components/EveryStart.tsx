"use client";

// The same trade, put on in every week since 2006, as one skyline. Lime land is money made. The white outline under the
// water line is money lost. The whole picture is a slider: it moves the first day of the trade.
import { useMemo, useRef, useState } from "react";
import Glide, { useWidth } from "./BondGlide";
import { formatDate } from "@/lib/format";
import { mixList, useGlide } from "@/lib/glide";
import { dollars } from "@/lib/money";
import { about, addMonths, recordOf, shortDollars } from "@/lib/paper";

type Props = {
  starts: string[];
  /** Dollars for each start. null while that trade is not over. */
  results: (number | null)[];
  from: string; months: number; disabled: boolean; onStart: (day: string) => void;
};
type Sky = { low: number; high: number; values: (number | null)[] };

const H = 200, TOP = 10, FLOOR = H - 26, LEFT = 58, RIGHT = 14; // the same edges as the candles above it
const mix = (a: Sky, b: Sky, t: number): Sky => ({ low: a.low + (b.low - a.low) * t, high: a.high + (b.high - a.high) * t, values: mixList(a.values, b.values, t) });
const LENGTH: Record<number, string> = { 1: "a month", 3: "three months", 6: "six months", 12: "a year" };

export default function EveryStart({ starts, results, from, months, disabled, onStart }: Props) {
  const box = useRef<HTMLDivElement>(null), W = useWidth(box, 760), [pointed, setPointed] = useState<number | null>(null);
  const record = useMemo(() => recordOf(results), [results]);
  const target = useMemo<Sky>(() => ({ low: Math.min(0, results[record.worst] ?? 0), high: Math.max(0, results[record.best] ?? 0), values: results }), [results, record]);
  const sky = useGlide(target, mix, box, { ms: 700 });

  const last = starts.length - 1, slot = (W - LEFT - RIGHT) / last, x = (i: number) => LEFT + i * slot;
  const y = (value: number) => TOP + (FLOOR - TOP) * (1 - (value - sky.low) / (sky.high - sky.low || 1));
  const near = (day: string) => { let i = last; while (i > 0 && starts[i] > day) i--; return i; };
  const chosen = near(from), end = near(addMonths(from, months));

  const count = sky.values.filter((v) => v != null).length; // the newest starts have no result yet
  const shape = (side: (v: number) => number) => `M${x(0)} ${y(0)}${sky.values.slice(0, count).map((v, i) => `L${x(i).toFixed(1)} ${y(side(v!)).toFixed(1)}`).join("")}L${x(count - 1).toFixed(1)} ${y(0)}Z`;
  const years = starts.flatMap((day, i) => (i && day.slice(0, 4) !== starts[i - 1].slice(0, 4) ? [{ i, year: day.slice(0, 4) }] : []));
  const every = Math.ceil(years.length / Math.max(2, Math.floor((W - LEFT) / 62)));

  const say = (i: number) => {
    const value = results[i];
    if (value == null) return `Put on ${formatDate(starts[i])}: not over yet.`;
    const beaten = Math.round((results.filter((v) => v != null && v < value).length / record.count) * 100), all = record.count.toLocaleString("en-US");
    const rank = i === record.best ? `the best of all ${all} starts` : i === record.worst ? `the worst of all ${all} starts`
      : beaten === 100 ? "one of the best starts" : beaten === 0 ? "one of the worst starts" : `better than ${beaten}% of the starts`;
    return `Put on ${formatDate(starts[i])}: ${value < 0 ? "lost" : "made"} about ${dollars(Math.abs(about(value)))} in ${LENGTH[months]}, ${rank}.`;
  };
  const to = (i: number) => { if (!disabled) onStart(starts[Math.min(last, Math.max(0, i))]); };
  const under = (e: React.PointerEvent) => Math.min(last, Math.max(0, Math.round((e.clientX - box.current!.getBoundingClientRect().left - LEFT) / slot)));
  const value = sky.values[chosen];

  return (
    <div className="pd-sky">
      <h3>The same trade, put on in every week since 2006</h3>
      <p className="lab-look">Drag along the skyline to start in another week. The candles above follow you.</p>
      <div
        ref={box} className="chart pd-land" role="slider" tabIndex={disabled ? -1 : 0} aria-disabled={disabled} aria-label="The week the trade starts"
        aria-valuemin={0} aria-valuemax={last} aria-valuenow={chosen} aria-valuetext={say(chosen)}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); to(under(e)); }}
        onPointerMove={(e) => { const i = under(e); setPointed(i); if (e.currentTarget.hasPointerCapture(e.pointerId) && i !== chosen) to(i); }}
        onPointerLeave={() => setPointed(null)}
        onKeyDown={(e) => {
          const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 13, PageDown: -13 }[e.key];
          const goal = e.key === "Home" ? 0 : e.key === "End" ? last : step ? chosen + step : null;
          if (goal == null) return;
          e.preventDefault();
          to(goal);
        }}
      >
        <svg width={W} height={H} aria-hidden="true">
          <rect className="pd-held" x={x(chosen)} width={Math.max(2, x(end) - x(chosen))} y={TOP - 8} height={FLOOR - TOP + 14} rx={Math.min(12, (x(end) - x(chosen)) / 2)} />
          {[sky.high, sky.low].map((v, i) => v !== 0 && <text key={i} x={LEFT - 8} y={y(v) + (i ? 0 : 8)} textAnchor="end">{shortDollars(about(v))}</text>)}
          <text x={LEFT - 8} y={y(0) + 4} textAnchor="end">$0</text>
          <path className="pd-lost" d={shape((v) => Math.min(0, v))} />
          <path className="pd-made" d={shape((v) => Math.max(0, v))} />
          <line className="zero" x1={LEFT} x2={W - RIGHT} y1={y(0)} y2={y(0)} />
          {years.map(({ i, year }, n) => n % every === 0 && <text key={year} x={x(i)} y={H - 6} textAnchor="middle">{year}</text>)}
          {pointed != null && pointed !== chosen && <line className="crosshair" x1={x(pointed)} x2={x(pointed)} y1={TOP - 4} y2={FLOOR} />}
          <line className="pd-pole" x1={x(chosen)} x2={x(chosen)} y1={TOP - 6} y2={FLOOR + 4} />
          <circle className="pd-bead" cx={x(chosen)} cy={y(value ?? 0)} r="9" />
        </svg>
      </div>
      <p className="pd-read">{say(pointed ?? chosen)}</p>

      <dl className="pd-odds">
        <div><dt>Made money</dt><dd><Glide value={record.won * 100} format={(v) => `${Math.round(v)}%`} /></dd><dd>of {record.count.toLocaleString("en-US")} starts</dd></div>
        <div><dt>The middle result</dt><dd><Glide value={about(record.middle)} format={shortDollars} /></dd><dd>half did better, half did worse</dd></div>
        {([["The best start", record.best], ["The worst start", record.worst]] as const).map(([name, i]) => (
          <div key={name}><dt>{name}</dt><dd><Glide value={about(results[i]!)} format={shortDollars} /></dd><dd><button disabled={disabled} onClick={() => to(i)}>{formatDate(starts[i])}</button></dd></div>
        ))}
      </dl>
      <p className="lead">
        Two starts a week apart share most of their time. So these {record.count.toLocaleString("en-US")} results are worth only about {Math.round((record.count * 7) / (months * 30.4))} separate trades, all from one stretch of history.
      </p>
    </div>
  );
}
