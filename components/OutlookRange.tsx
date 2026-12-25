"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { niceStep, useWidth } from "@/lib/chart";
import { formatBp, formatDate } from "@/lib/format";
import { mixList, useFirstDraw, useGlide, useRun } from "@/lib/glide";
import { samplePaths } from "@/lib/paths";
import { long, monthYear, type Fan, type FedMark, type RealMonth } from "@/lib/projections";

type Props = {
  fan: Fan;
  /** The real months before today, oldest first. */
  past: RealMonth[];
  /** Every weekly yield, oldest first. The example futures are cut from it. */
  history: number[];
  start: string; now: number;
  /** The range that the slider points at. */
  months: number; onMonths: (months: number) => void;
  /** Extra marks. `examples` is the seed of the example futures. */
  implied: boolean; fed: FedMark[] | null; examples: number | null;
};

export const EXAMPLES = 24;
const LEFT = 52, RIGHT = 12, TOP = 58, BOTTOM = 32, WEEK = 7 * 86_400_000;
const time = (iso: string) => Date.parse(iso + "T00:00:00Z");
const pct = (v: number) => `${v.toFixed(2)}%`;
const part = (v: number) => Math.min(1, Math.max(0, v));

/** Everything that glides when another yield is chosen. A range is its 10%, 25%, 75% and 90% points, then the implied yield. */
type Shape = { low: number; high: number; real: number[][]; ranges: number[][] };
const mixShapes = (a: Shape, b: Shape, t: number): Shape => ({
  low: a.low + (b.low - a.low) * t, high: a.high + (b.high - a.high) * t,
  real: b.real.map((bar, i) => mixList(a.real[i] ?? bar, bar, t) as number[]),
  ranges: b.ranges.map((bar, i) => mixList(a.ranges[i] ?? bar, bar, t) as number[]),
});

/** Real months as solid candles, then the ranges for the months ahead as hatched ones, on one scale and one time line. */
export default function OutlookRange({ fan, past, history, start, now, months, onMonths, implied, fed, examples }: Props) {
  const box = useRef<HTMLDivElement>(null), hatch = useId(), curtain = useId();
  const W = useWidth(box, 1100), phone = W < 620, H = phone ? 430 : 540;
  const [active, setActive] = useState<number | null>(null); // real months first, then the ranges
  const [run, play] = useRun(box, 2.6);
  const rows = useMemo(() => fan.rows.filter((row) => row.months % 3 === 0), [fan]);

  // Each example is the center of the ranges plus a change that is glued together from pieces of the past
  const paths = useMemo(() => {
    if (examples == null) return [];
    const known = [[0, now], ...fan.rows.map((row) => [row.weeks, row.center])];
    const center = (week: number) => {
      const i = Math.max(1, known.findIndex(([at]) => at >= week)), [w0, v0] = known[i - 1], [w1, v1] = known[i];
      return v0 + ((v1 - v0) * (week - w0)) / (w1 - w0);
    };
    return samplePaths(history, known[known.length - 1][0], EXAMPLES, examples).map((path) => path.map((change, week) => center(week) + change));
  }, [examples, fan, history, now]);
  useEffect(() => { if (examples != null) play(); }, [examples, play]);

  const target = useMemo<Shape & { step: number }>(() => {
    const all = [
      ...past.flatMap((m) => [m.high, m.low]), ...rows.flatMap((r) => [r.p10, r.p90, r.implied]),
      ...(fed ?? []).flatMap((f) => [f.low, f.high]), ...paths.flat(),
    ];
    const step = niceStep(Math.max(...all) - Math.min(...all));
    return {
      step, low: Math.floor(Math.min(...all) / step - 0.15) * step, high: Math.ceil(Math.max(...all) / step + 0.15) * step,
      real: past.map((m) => [m.open, m.high, m.low, m.close]), ranges: rows.map((r) => [r.p10, r.p25, r.p75, r.p90, r.implied]),
    };
  }, [past, rows, fed, paths]);
  const shown = useGlide<Shape>(target, mixShapes, box, { ms: 700 });
  const drawn = useFirstDraw(box, 2.2) ?? 1;

  // One time line: the first real month on the left, a little space after the last range on the right
  const today = time(start), first = time(past[0].from), last = today + (rows[rows.length - 1].weeks + 7) * WEEK;
  const x = (ms: number) => LEFT + ((W - LEFT - RIGHT) * (ms - first)) / (last - first);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - shown.low) / (shown.high - shown.low));
  const month = x(first + 30.4 * 86_400_000) - LEFT;
  const wide = Math.min(16, month * 0.62), wideRange = Math.min(54, month * 1.9), cap = wideRange * 0.3;
  const places = [...past.map((m) => x((time(m.from) + time(m.to)) / 2)), ...rows.map((r) => x(today + r.weeks * WEEK))];
  const n = past.length;

  const nearest = (clientX: number, svg: SVGSVGElement) => {
    const at = clientX - svg.getBoundingClientRect().left;
    return places.reduce((best, place, i) => (Math.abs(place - at) < Math.abs(places[best] - at) ? i : best), 0);
  };
  const levels = Array.from({ length: Math.round((target.high - target.low) / target.step) + 1 }, (_, i) => target.low + i * target.step);
  const line = (path: number[]) => "M" + path.map((v, week) => `${x(today + week * WEEK).toFixed(1)},${y(v).toFixed(1)}`).join("L");
  const reading = active == null ? null : active < n ? past[active] : rows[active - n];
  const nowX = x(today), front = run == null ? W : nowX + (W - nowX) * (1 - (1 - run) ** 1.6);

  return (
    <div className="chart candles ol-range" ref={box}>
      <svg
        width={W} height={H} tabIndex={0} role="img"
        aria-label={`${long(fan.tenor)} Treasury yield. ${n} real months, then ranges for 3 to 24 months ahead that are built from past moves. Use the arrow keys to read each one.`}
        onPointerMove={(e) => setActive(nearest(e.clientX, e.currentTarget))} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}
        onClick={(e) => { const i = nearest(e.clientX, e.currentTarget); setActive(i); if (i >= n) onMonths(rows[i - n].months); }}
        onKeyDown={(e) => {
          const move = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!move) return;
          e.preventDefault();
          const i = Math.min(places.length - 1, Math.max(0, (active ?? n - 1) + move));
          setActive(i);
          if (i >= n) onMonths(rows[i - n].months);
        }}
      >
        <defs>
          <pattern id={hatch} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line className="ol-hatch" x1="1" x2="1" y1="0" y2="7" /></pattern>
          <clipPath id={curtain}><rect x={nowX} y={TOP - 10} width={Math.max(0, front - nowX)} height={H - TOP - BOTTOM + 20} /></clipPath>
        </defs>
        <rect className="ol-ahead" x={nowX} y={0} width={W - nowX} height={H - BOTTOM + 6} rx={phone ? 18 : 34} />
        {levels.map((v) => (
          <g key={v}>
            <line className="gridline" x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} />
            <text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{pct(v)}</text>
          </g>
        ))}
        <text className="ol-zone" x={LEFT} y={26}>{phone ? "Real" : "Real months"}</text>
        <text className="ol-zone" x={nowX + (phone ? 10 : 22)} y={26}>{phone ? "Ranges, not real" : "Ranges built from past moves. None of this has happened"}</text>
        <line className="ol-now" x1={nowX} x2={W - RIGHT} y1={y(now)} y2={y(now)} />

        {shown.real.map(([open, high, low, close], i) => {
          const grown = part((drawn * 2.2 * (n + 3) - i) / 3), at = (v: number) => y(open + (v - open) * grown), kind = past[i].close >= past[i].open ? "up" : "down";
          return grown > 0 && (
            <g key={i}>
              <path className={`wick ${kind}`} d={`M${places[i]} ${at(high)}V${at(low)}`} />
              <rect className={`body ${kind}`} x={places[i] - wide / 2} width={wide} y={at(Math.max(open, close))} height={Math.max(1.5, at(Math.min(open, close)) - at(Math.max(open, close)))} rx={Math.min(4, wide / 3)} />
            </g>
          );
        })}

        {shown.ranges.map(([p10, p25, p75, p90], i) => {
          const grown = part(((drawn * 2.2 - 1) / 1.2) * 5 - i / 2), at = (v: number) => y(now + (v - now) * grown), cx = places[n + i], on = rows[i].months === months;
          return grown > 0 && (
            <g key={i} className={on ? "ol-could on" : "ol-could"}>
              <path d={`M${cx} ${at(p90)}V${at(p75)}M${cx} ${at(p25)}V${at(p10)}M${cx - cap} ${at(p90)}h${2 * cap}M${cx - cap} ${at(p10)}h${2 * cap}`} />
              <rect x={cx - wideRange / 2} width={wideRange} y={at(p75)} height={at(p25) - at(p75)} rx={Math.min(12, wideRange / 3)} fill={`url(#${hatch})`} />
            </g>
          );
        })}

        {examples != null && <g clipPath={`url(#${curtain})`}>{paths.map((path, i) => <path key={i} className="ol-example" d={line(path)} />)}</g>}
        {implied && (
          <g className="ol-implied">
            <path d={`M${nowX} ${y(now)}${shown.ranges.map((r, i) => `L${places[n + i]} ${y(r[4])}`).join("")}`} />
            {shown.ranges.map((r, i) => <path key={i} className="mark" style={{ "--i": i } as React.CSSProperties} d={`M${places[n + i]} ${y(r[4]) - 8}l8,8l-8,8l-8,-8Z`} />)}
          </g>
        )}
        {fed?.map((f, i) => (
          <g key={f.date} className="ol-fed" style={{ "--i": i } as React.CSSProperties}>
            <path d={`M${x(time(f.date))} ${y(f.high)}V${y(f.low)}`} /><circle cx={x(time(f.date))} cy={y(f.median)} r={phone ? 5 : 7} />
            {!phone && <text x={x(time(f.date)) + (i === fed.length - 1 ? -14 : 14)} y={y(f.median) + 5} textAnchor={i === fed.length - 1 ? "end" : "start"}>Fed {f.median.toFixed(1)}%</text>}
          </g>
        ))}

        {/* The four numbers of the chosen range, on top of every other mark */}
        {drawn === 1 && shown.ranges.map(([p10, p25, p75, p90], i) => rows[i].months === months && (
          <g key={i} className="ol-labels">
            <text x={places[n + i]} y={y(p90) - 10} textAnchor="middle">{pct(rows[i].p90)}</text><text x={places[n + i]} y={y(p10) + 20} textAnchor="middle">{pct(rows[i].p10)}</text>
            {!phone && <><text x={places[n + i] - wideRange / 2 - 8} y={y(p75) + 5} textAnchor="end">{pct(rows[i].p75)}</text><text x={places[n + i] - wideRange / 2 - 8} y={y(p25) + 5} textAnchor="end">{pct(rows[i].p25)}</text></>}
          </g>
        ))}

        {past.map((m, i) => i % (phone ? 6 : 3) === 0 && <text key={m.from} x={places[i]} y={H - 8} textAnchor="middle">{phone ? monthYear(m.from).slice(0, 3) : monthYear(m.from)}</text>)}
        {rows.map((r, i) => (!phone || r.months % 12 === 0) && <text key={r.months} x={phone && i === rows.length - 1 ? W : places[n + i]} y={H - 8} textAnchor={phone && i === rows.length - 1 ? "end" : "middle"}>{monthYear(new Date(today + r.weeks * WEEK).toISOString().slice(0, 10))}</text>)}
        {active != null && <line className="crosshair" x1={places[active]} x2={places[active]} y1={TOP - 14} y2={H - BOTTOM} />}
      </svg>
      {reading && (
        <div className="tooltip follows" style={{ transform: `translateX(${Math.min(W - 196, Math.max(0, places[active!] + (places[active!] > W / 2 ? -206 : 16)))}px)` }}>
          {"p10" in reading ? (
            <>
              <span>{reading.months} months ahead. A range, not a price</span>
              <div>Half: <b>{reading.p25.toFixed(2)} to {pct(reading.p75)}</b></div><div>8 in 10: <b>{reading.p10.toFixed(2)} to {pct(reading.p90)}</b></div><div>Market implies: {pct(reading.implied)}</div>
            </>
          ) : (
            <>
              <span>Real. {formatDate(reading.from)} to {formatDate(reading.to)}</span>
              <div><b>{formatBp((reading.close - reading.open) * 100)}</b></div><div>Open {pct(reading.open)}, close {pct(reading.close)}</div><div>Low {pct(reading.low)}, high {pct(reading.high)}</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
