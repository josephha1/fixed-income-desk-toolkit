"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useFirstDraw, useGlide, useRun } from "@/lib/glide";

export type Series = {
  name: string;
  /** A color class from globals.css: now, then, s1 or s2. */
  color: string;
  points: [number, number | null][];
  /** Draw as steps, for rates that stay put and then jump. */
  step?: boolean;
};
type Props = {
  label: string;
  series: Series[];
  formatX: (x: number) => string;
  formatY: (y: number) => string;
  xTicks: number[];
  tickX?: (x: number) => string;
  /** Shaded spans, such as recessions. */
  bands?: [number, number][];
  /** Vertical marker lines. */
  markers?: number[];
  zero?: boolean;
  height?: number;
  /** Filled ranges: a CSS class, then [x, low, high] points. The edges must also be series. */
  areas?: Area[];
  /** Extra SVG marks on top of the lines. It gets the chart's own scales, so marks land on true values. */
  overlay?: (scales: Scales) => React.ReactNode;
};
type Area = { color: string; points: [number, number, number][] };
export type Scales = { x: (v: number) => number; y: (v: number) => number; xAt: (clientX: number, svg: SVGSVGElement) => number; bottom: number; hideReading: () => void };

/** Everything that moves when the data changes: the edges of the plot, the lines and the filled ranges. */
type Point = [number, number | null];
type Shape = { first: number; last: number; low: number; high: number; lines: Pick<Series, "name" | "color" | "step" | "points">[]; areas: Area[] };

const LEFT = 58, RIGHT = 16, TOP = 12, BOTTOM = 28;

const NO_AREAS: Area[] = [], NO_SPANS: [number, number][] = [], NO_MARKERS: number[] = [];
const blend = (a: number, b: number, t: number) => a + (b - a) * t;

/** Reads a line at new x positions. Past either end it holds the end value. */
function readAt(line: Point[], xs: number[], step = false): (number | null)[] {
  const known = line.filter((p): p is [number, number] => p[1] != null);
  let i = 0;
  return xs.map((x) => {
    if (!known.length) return null;
    while (i < known.length - 2 && known[i + 1][0] <= x) i++;
    const [ax, ay] = known[i], next = known[i + 1];
    if (!next || x <= ax) return ay;
    if (x >= next[0]) return next[1];
    return step ? ay : blend(ay, next[1], (x - ax) / (next[0] - ax));
  });
}

/** A shape part of the way from a to b. It uses b's points, so the number of points may change freely. */
function mixShapes(a: Shape, b: Shape, t: number): Shape {
  return {
    first: blend(a.first, b.first, t), last: blend(a.last, b.last, t), low: blend(a.low, b.low, t), high: blend(a.high, b.high, t),
    lines: b.lines.map((line, n) => {
      const old = a.lines.find((l) => l.name === line.name) ?? (a.lines[n]?.color === line.color ? a.lines[n] : null);
      if (!old) return line;
      const from = readAt(old.points, line.points.map((p) => p[0]), old.step);
      return { ...line, points: line.points.map(([x, y], i): Point => [x, y == null || from[i] == null ? y : blend(from[i]!, y, t)]) };
    }),
    areas: b.areas.map((area) => {
      const old = a.areas.find((o) => o.color === area.color);
      if (!old) return area;
      const xs = area.points.map((p) => p[0]);
      const low = readAt(old.points.map((p): Point => [p[0], p[1]]), xs), high = readAt(old.points.map((p): Point => [p[0], p[2]]), xs);
      return { ...area, points: area.points.map(([x, l, h], i): [number, number, number] => [x, blend(low[i] ?? l, l, t), blend(high[i] ?? h, h, t)]) };
    }),
  };
}

function niceStep(span: number) {
  const rough = span / 5, power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
}

export default function LineChart({ label, series, formatX, formatY, xTicks, tickX = formatX, bands = NO_SPANS, markers = NO_MARKERS, zero = false, height: H = 280, areas = NO_AREAS, overlay }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setW(Math.max(260, entry.contentRect.width)));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const scale = useMemo(() => {
    const xs = [...new Set(series.flatMap((s) => s.points.map((p) => p[0])))].sort((a, b) => a - b);
    const ys = series.flatMap((s) => s.points.map((p) => p[1])).filter((v): v is number => v != null);
    if (zero) ys.push(0);
    const low = Math.min(...ys), high = Math.max(...ys), step = niceStep(high - low || 1);
    return { xs, step, low: Math.floor(low / step) * step, high: Math.ceil(high / step) * step || step };
  }, [series, zero]);
  const { xs, step } = scale;

  // `target` is the true picture. `shown` is what is drawn now, and equals `target` whenever nothing moves.
  const target = useMemo<Shape>(() => ({
    first: scale.xs[0], last: scale.xs[scale.xs.length - 1], low: scale.low, high: scale.high,
    lines: series.map(({ name, color, step, points }) => ({ name, color, step, points })), areas,
  }), [scale, series, areas]);
  const clip = useId();
  const [wave, ripple] = useRun(box, 0.9);
  const shown = useGlide(target, mixShapes, box, { ms: 650, done: () => { if (active == null) ripple(); } });
  const drawn = useFirstDraw(box, 1.3, ripple);
  const moving = shown !== target;

  const { first, last, low, high } = shown;
  const x = (v: number) => LEFT + ((W - LEFT - RIGHT) * (v - first)) / (last - first || 1);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low || 1));

  // A low hump that travels once from left to right, then is gone. It never touches the data itself.
  const lift = (px: number) => {
    if (wave == null || active != null) return 0;
    const from = (px - LEFT) / (W - LEFT - RIGHT) - (1.4 * wave - 0.2);
    return -6 * Math.exp(-((from / 0.07) ** 2));
  };
  function trace({ points, step: stairs }: Shape["lines"][number]) {
    let path = "", pen = "M", lastX = 0, lastY = 0;
    const rippling = wave != null && active == null && !stairs;
    for (const [vx, vy] of points) {
      if (vy == null) { pen = "M"; continue; }
      const px = x(vx), py = y(vy);
      if (stairs && pen === "L") path += `L${px.toFixed(1)},${lastY.toFixed(1)}`;
      // Long straight pieces need points in between for the wave to bend them.
      const pieces = rippling && pen === "L" ? Math.ceil((px - lastX) / 8) : 1;
      for (let i = 1; i < pieces; i++) {
        const mx = blend(lastX, px, i / pieces);
        path += `L${mx.toFixed(1)},${(blend(lastY, py, i / pieces) + lift(mx)).toFixed(1)}`;
      }
      path += `${pen}${px.toFixed(1)},${(py + (rippling ? lift(px) : 0)).toFixed(1)}`;
      lastX = px; lastY = py; pen = "L";
    }
    return path;
  }

  const edge = W - RIGHT, floor = H - BOTTOM;
  const inside = (value: number, from: number, to: number) => value >= from - 1 && value <= to + 1;
  const grid = useMemo(() => {
    const ticks = Array.from({ length: Math.round((scale.high - scale.low) / step) + 1 }, (_, i) => scale.low + i * step);
    const every = Math.max(1, Math.ceil((xTicks.length * 52) / (W - LEFT)));
    return (
      <>
        {bands.map(([from, to]) => to > first && from < last && (
          <rect key={from} className="recession" x={x(Math.max(first, from))} width={x(Math.min(last, to)) - x(Math.max(first, from))} y={TOP} height={floor - TOP} />
        ))}
        {ticks.filter((t) => !moving || inside(y(t), TOP, floor)).map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={edge} y1={y(t)} y2={y(t)} className={Math.abs(t) < step / 100 ? "zero" : "gridline"} />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{formatY(Math.abs(t) < step / 100 ? 0 : t)}</text>
          </g>
        ))}
        {xTicks.filter((t, i) => (xTicks.length - 1 - i) % every === 0 && (!moving || inside(x(t), LEFT, edge))).map((t) => (
          <text key={t} x={x(t)} y={H - 8} textAnchor="middle">{tickX(t)}</text>
        ))}
      </>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scale, series, first, last, low, high, moving, W, H]);

  const reveal = LEFT + (edge - LEFT) * (drawn ?? 1);
  const clipped = drawn != null || moving;
  const lines = useMemo(() => (
    <g clipPath={clipped ? `url(#${clip})` : undefined}>
      {shown.areas.map((a) => (
        <path key={a.color} className={a.color} d={`M${a.points.map(([px, , top]) => `${x(px)},${y(top)}`).join("L")}L${[...a.points].reverse().map(([px, low]) => `${x(px)},${y(low)}`).join("L")}Z`} />
      ))}
      {shown.lines.map((s) => <path key={s.name} d={trace(s)} className={`line ${s.color}`} style={{ strokeWidth: s.points.length > 200 ? 1.5 : 2 }} />)}
    </g>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [shown, clipped, wave, active == null, W, H]);

  const xAt = (clientX: number, svg: SVGSVGElement) =>
    first + ((clientX - svg.getBoundingClientRect().left - LEFT) / (W - LEFT - RIGHT)) * (last - first);
  function pick(clientX: number, svg: SVGSVGElement) {
    const value = xAt(clientX, svg);
    let a = 0, b = xs.length - 1;
    while (b - a > 1) { const mid = (a + b) >> 1; if (xs[mid] > value) b = mid; else a = mid; }
    setActive(value - xs[a] < xs[b] - value ? a : b);
  }

  const at = active == null ? null : xs[Math.min(active, xs.length - 1)];
  return (
    <div className="chart" ref={box}>
      <svg
        width={W} height={H} tabIndex={0} role="img" aria-label={`${label}. Use the arrow keys to read values.`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const move = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!move) return;
          e.preventDefault();
          setActive((old) => Math.min(xs.length - 1, Math.max(0, (old ?? xs.length - 1) + move)));
        }}
      >
        {clipped && (
          <clipPath id={clip}>
            <rect x={LEFT - 4} y={0} width={Math.max(0, (drawn == null ? edge + 4 : reveal) - LEFT + 4)} height={H} />
          </clipPath>
        )}
        {grid}
        {lines}
        {drawn != null && drawn > 0 && shown.lines.map((s) => {
          // A pen tip leads each line while it is drawn
          const at = first + (last - first) * drawn, ends = s.points.filter((p) => p[1] != null);
          if (!ends.length || at < ends[0][0] || at > ends[ends.length - 1][0]) return null;
          return <circle key={s.name} cx={reveal} cy={y(readAt(s.points, [at], s.step)[0]!)} r="4" className={`dot ${s.color}`} />;
        })}
        {markers.map((m, i) => <line key={i} x1={x(m)} x2={x(m)} y1={TOP} y2={H - BOTTOM} className="marker" />)}
        {at != null && <line y1={TOP} y2={H - BOTTOM} className="crosshair follows" style={{ transform: `translateX(${x(at)}px)` }} />}
        {at != null && shown.lines.map((s) => {
          const value = s.points.find((p) => p[0] === at)?.[1];
          return value != null && <circle key={s.name} r="4.5" className={`dot ${s.color} follows`} style={{ transform: `translate(${x(at)}px, ${y(value)}px)` }} />;
        })}
        {overlay?.({ x, y, xAt, bottom: H - BOTTOM, hideReading: () => setActive(null) })}
      </svg>
      {at != null && (
        <div className="tooltip follows" style={{ left: 0, transform: `translateX(${Math.min(W - 176, Math.max(0, x(at) + (x(at) > W / 2 ? -188 : 14)))}px)` }}>
          <span>{formatX(at)}</span>
          {series.map((s) => {
            const value = s.points.find((p) => p[0] === at)?.[1];
            return value != null && <div key={s.name}><i className={s.color} /><b>{formatY(value)}</b> {s.name}</div>;
          })}
        </div>
      )}
    </div>
  );
}

export function Legend({ series, bands }: { series: Pick<Series, "name" | "color">[]; bands?: React.ReactNode }) {
  return (
    <div className="legend">
      {series.map((s) => <span key={s.name}><i className={s.color} />{s.name}</span>)}
      {bands && <span><i className="box" />{bands}</span>}
    </div>
  );
}
