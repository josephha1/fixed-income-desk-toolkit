"use client";

import { useEffect, useMemo, useRef, useState } from "react";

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
  areas?: { color: string; points: [number, number, number][] }[];
};

const LEFT = 58, RIGHT = 16, TOP = 12, BOTTOM = 28;

function niceStep(span: number) {
  const rough = span / 5, power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
}

export default function LineChart({ label, series, formatX, formatY, xTicks, tickX = formatX, bands = [], markers = [], zero = false, height: H = 280, areas = [] }: Props) {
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
  const { xs, step, low, high } = scale;

  const first = xs[0], last = xs[xs.length - 1];
  const x = (v: number) => LEFT + ((W - LEFT - RIGHT) * (v - first)) / (last - first || 1);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low || 1));

  const drawing = useMemo(() => {
    const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step);
    const every = Math.max(1, Math.ceil((xTicks.length * 52) / (W - LEFT)));
    return (
      <>
        {bands.map(([from, to]) => to > first && from < last && (
          <rect key={from} className="recession" x={x(Math.max(first, from))} width={x(Math.min(last, to)) - x(Math.max(first, from))} y={TOP} height={H - TOP - BOTTOM} />
        ))}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} className={Math.abs(t) < step / 100 ? "zero" : "gridline"} />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{formatY(Math.abs(t) < step / 100 ? 0 : t)}</text>
          </g>
        ))}
        {areas.map((a) => (
          <path key={a.color} className={a.color} d={`M${a.points.map(([px, , top]) => `${x(px)},${y(top)}`).join("L")}L${[...a.points].reverse().map(([px, low]) => `${x(px)},${y(low)}`).join("L")}Z`} />
        ))}
        {xTicks.filter((_, i) => (xTicks.length - 1 - i) % every === 0).map((t) => (
          <text key={t} x={x(t)} y={H - 8} textAnchor="middle">{tickX(t)}</text>
        ))}
        {series.map((s) => {
          let path = "", pen = "M", previous = 0;
          for (const [px, py] of s.points) {
            if (py == null) { pen = "M"; continue; }
            if (s.step && pen === "L") path += `L${x(px).toFixed(1)},${previous.toFixed(1)}`;
            previous = y(py);
            path += `${pen}${x(px).toFixed(1)},${previous.toFixed(1)}`;
            pen = "L";
          }
          return <path key={s.name} d={path} className={`line ${s.color}`} style={{ strokeWidth: s.points.length > 200 ? 1.5 : 2 }} />;
        })}
      </>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scale, series, W, H]);

  function pick(clientX: number, target: SVGSVGElement) {
    const value = first + ((clientX - target.getBoundingClientRect().left - LEFT) / (W - LEFT - RIGHT)) * (last - first);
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
        {drawing}
        {markers.map((m, i) => <line key={i} x1={x(m)} x2={x(m)} y1={TOP} y2={H - BOTTOM} className="marker" />)}
        {at != null && <line x1={x(at)} x2={x(at)} y1={TOP} y2={H - BOTTOM} className="crosshair" />}
        {at != null && series.map((s) => {
          const value = s.points.find((p) => p[0] === at)?.[1];
          return value != null && <circle key={s.name} cx={x(at)} cy={y(value)} r="4.5" className={`dot ${s.color}`} />;
        })}
      </svg>
      {at != null && (
        <div className="tooltip" style={{ left: Math.min(W - 176, Math.max(0, x(at) + (x(at) > W / 2 ? -188 : 14))) }}>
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
