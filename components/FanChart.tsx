"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { niceStep, useSeen, useWidth } from "@/lib/chart";
import { formatDate } from "@/lib/format";
import { animateWhileVisible, useMotion } from "@/lib/motion";
import { samplePaths } from "@/lib/paths";
import type { Fan } from "@/lib/projections";

type Props = {
  label: string; centreName: string; fan: Fan;
  /** Every weekly yield, oldest first. The example paths are cut from it. */
  history: number[];
  /** Dates of the last weeks in `history`, for the line of past yields. */
  dates: string[];
  start: string;
};

const EXAMPLES = 36, SECONDS = 3.2;
const H = 470, LEFT = 58, RIGHT = 16, TOP = 14, BOTTOM = 28;
const WEEK = 7 * 86_400_000;
const time = (iso: string) => Date.parse(iso + "T00:00:00Z");
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const pct = (v: number) => `${v.toFixed(2)}%`;

export default function FanChart({ label, centreName, fan, history, dates, start }: Props) {
  const box = useRef<HTMLDivElement>(null), art = useRef<SVGSVGElement>(null);
  const W = useWidth(box), seen = useSeen(box), motion = useMotion();
  const [seed, setSeed] = useState(1);
  const [release, setRelease] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  // The bands open behind the paths on the first view and on a replay. After a change of input they show at once.
  const openBands = useRef(true), shown = useRef("");
  // Rounded, so the saved figures and the same figures from Python count as one answer
  const key = JSON.stringify(fan.rows.map((row) => row.map((v) => +v.toFixed(6))));

  const plot = useMemo(() => {
    const rows = JSON.parse(key) as Fan["rows"];
    const today = time(start), weeks = rows[rows.length - 1][0];
    const past = history.slice(-dates.length).map((v, i) => [time(dates[i]), v] as const);
    // Python gives the centre every four weeks. Between those, follow a straight line.
    const centre = Array.from({ length: weeks + 1 }, (_, week) => {
      const b = Math.max(1, rows.findIndex((row) => row[0] >= week)), before = rows[b - 1], after = rows[b];
      return before[1] + ((after[1] - before[1]) * (week - before[0])) / (after[0] - before[0]);
    });
    const paths = samplePaths(history, weeks, EXAMPLES, seed).map((path) => path.map((change, week) => centre[week] + change));

    const all = [...past.map((p) => p[1]), ...rows.flatMap((row) => row.slice(1)), ...paths.flat()];
    const step = niceStep(Math.max(...all) - Math.min(...all));
    const low = Math.floor(Math.min(...all) / step) * step, high = Math.ceil(Math.max(...all) / step) * step;
    const first = past[0][0], last = today + weeks * WEEK;
    const x = (ms: number) => LEFT + ((W - LEFT - RIGHT) * (ms - first)) / (last - first);
    const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low));
    const at = (week: number) => x(today + week * WEEK);

    const ticks: number[] = [];
    for (let year = new Date(first).getUTCFullYear(); year <= new Date(last).getUTCFullYear(); year++) {
      for (const month of [0, 6]) ticks.push(Date.UTC(year, month, 1));
    }
    const line = (points: (readonly [number, number])[]) => "M" + points.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join("L");
    const area = (bottom: number, top: number) => line([
      ...rows.map((r) => [at(r[0]), y(r[top])] as const), ...[...rows].reverse().map((r) => [at(r[0]), y(r[bottom])] as const),
    ]) + "Z";
    const end = rows[rows.length - 1];
    return {
      rows, past, paths, weeks, x, y, at, today,
      xs: [...past.map((p) => p[0]), ...rows.map((r) => today + r[0] * WEEK)].filter((v, i, list) => !i || v > list[i - 1]),
      levels: Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step),
      ticks: ticks.filter((t) => t >= first && t <= last && (W > 560 || !new Date(t).getUTCMonth())),
      pastLine: line(past.map(([ms, v]) => [x(ms), y(v)])),
      centreLine: line(rows.map((r) => [at(r[0]), y(r[1])])),
      wide: area(2, 5), narrow: area(3, 4),
      pathLines: paths.map((path) => line(path.map((v, week) => [at(week), y(v)]))),
      inside: paths.map((path) => path[weeks] >= end[2] && path[weeks] <= end[5]),
    };
  }, [key, history, dates, start, seed, W]);

  // The front moves from today to the last week. Each path is uncovered behind it, with a light at its tip.
  useEffect(() => {
    const svg = art.current;
    if (!svg) return;
    const covers = svg.querySelectorAll("clipPath rect"), tips = svg.querySelectorAll<SVGElement>(".tip");
    const draw = (front: number) => {
      const week = Math.min(plot.weeks - 1, Math.floor(front)), part = front - week;
      const width = String(Math.max(0, plot.at(front) - plot.at(0)));
      covers[0].setAttribute("width", width);
      covers[1].setAttribute("width", openBands.current ? width : String(W));
      tips.forEach((tip, i) => {
        const path = plot.paths[i], value = path[week] + (path[week + 1] - path[week]) * part;
        tip.setAttribute("transform", `translate(${plot.at(front).toFixed(1)} ${plot.y(value).toFixed(1)})`);
      });
      svg.classList.toggle("flying", front < plot.weeks);
    };
    if (shown.current && shown.current !== key) openBands.current = false;
    shown.current = key;
    if (!motion) return draw(plot.weeks);
    draw(0);
    if (!seen) return;
    const stop = animateWhileVisible(svg, (_, seconds) => {
      const share = Math.min(1, seconds / SECONDS);
      draw(plot.weeks * (1 - (1 - share) ** 1.7));
      if (share === 1) { openBands.current = false; stop(); }
    });
    return stop;
  }, [plot, motion, seen, release, key, W]);

  function pick(clientX: number, svg: SVGSVGElement) {
    const px = clientX - svg.getBoundingClientRect().left;
    let best = 0;
    plot.xs.forEach((ms, i) => { if (Math.abs(plot.x(ms) - px) < Math.abs(plot.x(plot.xs[best]) - px)) best = i; });
    setActive(best);
  }
  function play(nextSeed: number) {
    openBands.current = true;
    setSeed(nextSeed);
    setRelease((n) => n + 1);
  }

  const ms = active == null ? null : plot.xs[Math.min(active, plot.xs.length - 1)];
  const row = ms == null ? undefined : plot.rows.find((r) => plot.today + r[0] * WEEK === ms);
  const actual = ms == null ? undefined : plot.past.find((p) => p[0] === ms)?.[1];
  const readings: [string, string, number][] = [
    ...(actual == null ? [] : [["then", "Actual", actual] as [string, string, number]]),
    ...(!row || !row[0] ? [] : [
      ["edge", "90% are below", row[5]], ["edge", "75% are below", row[4]], ["now", centreName, row[1]],
      ["edge", "25% are below", row[3]], ["edge", "10% are below", row[2]],
    ] as [string, string, number][]),
  ];
  const held = plot.inside.filter(Boolean).length;

  return (
    <>
      <div className="chart fan" ref={box}>
        <svg
          ref={art} width={W} height={H} tabIndex={0} role="img" aria-label={`${label}. Use the arrow keys to read values.`}
          onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
          onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            const move = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!move) return;
            e.preventDefault();
            setActive((old) => Math.min(plot.xs.length - 1, Math.max(0, (old ?? plot.past.length - 1) + move)));
          }}
        >
          <clipPath id="fan-paths"><rect x={plot.at(0)} width={W} height={H} /></clipPath>
          <clipPath id="fan-bands"><rect x={plot.at(0)} width={W} height={H} /></clipPath>
          <g clipPath="url(#fan-bands)"><path className="fan80" d={plot.wide} /><path className="fan50" d={plot.narrow} /></g>
          {plot.levels.map((v) => (
            <g key={v}>
              <line className="gridline" x1={LEFT} x2={W - RIGHT} y1={plot.y(v)} y2={plot.y(v)} />
              <text x={LEFT - 8} y={plot.y(v) + 4} textAnchor="end">{pct(v)}</text>
            </g>
          ))}
          {plot.ticks.map((t) => <text key={t} x={plot.x(t)} y={H - 8} textAnchor="middle">{new Date(t).getUTCMonth() ? "Jul" : day(t).slice(0, 4)}</text>)}
          <g clipPath="url(#fan-paths)">{plot.pathLines.map((d, i) => <path key={i} className="example" d={d} />)}</g>
          <path className="line now" d={plot.centreLine} />
          <path className="line then" d={plot.pastLine} />
          {plot.paths.map((path, i) => (
            <circle key={i} r="3.5" className={plot.inside[i] ? "tip" : "tip out"} transform={`translate(${plot.at(plot.weeks)} ${plot.y(path[plot.weeks])})`} />
          ))}
          {ms != null && <line className="crosshair" x1={plot.x(ms)} x2={plot.x(ms)} y1={TOP} y2={H - BOTTOM} />}
          {ms != null && readings.map(([color, name, v]) => <circle key={name} className={`dot ${color}`} r="4.5" cx={plot.x(ms)} cy={plot.y(v)} />)}
        </svg>
        {ms != null && (
          <div className="tooltip" style={{ left: Math.min(W - 176, Math.max(0, plot.x(ms) + (plot.x(ms) > W / 2 ? -188 : 14))) }}>
            <span>{formatDate(day(ms))}</span>
            {readings.map(([color, name, v]) => <div key={name}><i className={color} /><b>{pct(v)}</b> {name}</div>)}
          </div>
        )}
      </div>
      <div className="release">
        <p>
          <b>The thin lines are {EXAMPLES} examples, not forecasts.</b> Your browser builds them the same way: random 13-week pieces
          of past changes, with the average change removed. {held} of these {EXAMPLES} end inside the 80% band (filled dots) and {EXAMPLES - held} end
          outside (open dots). The bands come from Python&apos;s own 1,000 paths, so they do not change when you draw other examples.
        </p>
        <div className="presets">
          {motion && <button className="btn" onClick={() => play(seed)}>Replay</button>}
          <button className="btn" onClick={() => play(seed + 1)}>Draw {EXAMPLES} others</button>
        </div>
      </div>
    </>
  );
}
