"use client";

import { useEffect, useRef, useState } from "react";
import { formatBp, formatYield } from "@/lib/format";
import type { Curve, Tenor } from "@/lib/types";

type Props = {
  tenors: Tenor[];
  now: Curve;
  then: Curve;
  nowName: string;
  thenName: string;
  trueTime?: boolean;
  /** Keep the vertical scale fixed, so curves can be compared while time moves. */
  range?: [number, number];
};

const H = 380, LEFT = 48, RIGHT = 20, TOP = 16, BOTTOM = 34;
const LONG_LABELS = ["1Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y"];

export default function CurveChart({ tenors, now, then, nowName, thenName, trueTime = false, range }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setW(Math.max(280, entry.contentRect.width)));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const values = tenors.flatMap(({ label }) => [now.yields[label], then.yields[label]])
    .filter((v): v is number => v != null);
  const low = range ? range[0] : Math.floor((Math.min(...values) - 0.05) * 4) / 4;
  const high = range ? range[1] : Math.ceil((Math.max(...values) + 0.05) * 4) / 4;
  const step = high - low > 4 ? 1 : high - low > 2 ? 0.5 : 0.25;
  const ticks = Array.from({ length: Math.floor((high - low) / step) + 1 }, (_, i) => low + i * step);

  const x = (i: number) =>
    LEFT + (W - LEFT - RIGHT) * (trueTime ? tenors[i].years / 30 : i / (tenors.length - 1));
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low));
  const line = (curve: Curve) =>
    tenors.flatMap(({ label }, i) => {
      const v = curve.yields[label];
      return v == null ? [] : [`${x(i)},${y(v)}`];
    }).join(" ");

  function showLabel(i: number) {
    if (trueTime) return LONG_LABELS.includes(tenors[i].label) && !(W < 560 && ["3Y", "7Y"].includes(tenors[i].label));
    return W >= 560 || i % 2 === 0;
  }
  function pick(clientX: number, target: SVGSVGElement) {
    const px = clientX - target.getBoundingClientRect().left;
    let best = 0;
    tenors.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
    setActive(best);
  }

  const tenor = active == null ? null : tenors[active];
  const a = tenor && now.yields[tenor.label], b = tenor && then.yields[tenor.label];

  return (
    <div className="chart" ref={box}>
      <svg
        width={W} height={H} tabIndex={0} role="img"
        aria-label={`Treasury yields by maturity for ${nowName} and ${thenName}. Use the arrow keys to read values.`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const move = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!move) return;
          e.preventDefault();
          setActive((old) => Math.min(tenors.length - 1, Math.max(0, old == null ? 0 : old + move)));
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} className="gridline" />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{t.toFixed(2)}%</text>
          </g>
        ))}
        {tenors.map((t, i) => showLabel(i) && (
          <text key={t.label} x={x(i)} y={H - 10} textAnchor="middle">{t.label}</text>
        ))}
        {active != null && <line x1={x(active)} x2={x(active)} y1={TOP} y2={H - BOTTOM} className="crosshair" />}
        <polyline points={line(then)} className="line then" />
        <polyline points={line(now)} className="line now" />
        {active != null && b != null && <circle cx={x(active)} cy={y(b)} r="5" className="dot then" />}
        {active != null && a != null && <circle cx={x(active)} cy={y(a)} r="5" className="dot now" />}
      </svg>
      {active != null && tenor && (
        <div className="tooltip" style={{ left: Math.min(W - 176, Math.max(0, x(active) + (x(active) > W / 2 ? -188 : 14))) }}>
          <span>{tenor.label} maturity</span>
          <div><i className="now" /><b>{formatYield(a)}</b> {nowName}</div>
          <div><i className="then" /><b>{formatYield(b)}</b> {thenName}</div>
          {a != null && b != null && <div>Change <b>{formatBp((a - b) * 100)}</b></div>}
        </div>
      )}
    </div>
  );
}
