"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { formatBp, formatYield } from "@/lib/format";
import type { Curve, Tenor } from "@/lib/types";

/** One yield per maturity, in the order of tenors. */
export type Drawn = (number | null)[];
export type CurveHandle = { draw: (main: Drawn, ghosts?: Drawn[]) => void };
type Props = {
  tenors: Tenor[];
  /** The curve that moves, at the place where it comes to rest. */
  main: Curve;
  /** The curve that stays put. */
  still: Curve;
  mainName: string;
  stillName: string;
  range?: [number, number];
  height?: number;
  /** Maturities to point at, with the size of their move. */
  measure?: string[];
  ref?: Ref<CurveHandle>;
};

const LEFT = 52, RIGHT = 20, TOP = 26, BOTTOM = 34;
const GHOSTS = [0.5, 0.34, 0.22, 0.13]; // how strong each trailing curve is, nearest first

/** A curve chart whose main line can be moved many times a second without redrawing the page. */
export default function DriftCurve({ tenors, main, still, mainName, stillName, range, height: H = 380, measure = [], ref }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null), trail = useRef<SVGGElement>(null), beads = useRef<SVGGElement>(null);
  const drawn = useRef<{ main: Drawn; ghosts: Drawn[] } | null>(null);
  const [W, setW] = useState(760);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setW(Math.max(260, entry.contentRect.width)));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const read = (curve: Curve): Drawn => tenors.map((t) => curve.yields[t.label] ?? null);
  const values = [...read(main), ...read(still)].filter((v): v is number => v != null);
  const low = range ? range[0] : Math.floor((Math.min(...values) - 0.05) * 4) / 4;
  const high = range ? range[1] : Math.ceil((Math.max(...values) + 0.05) * 4) / 4;
  const step = high - low > 4 ? 1 : high - low > 2 ? 0.5 : 0.25;
  const ticks = Array.from({ length: Math.floor((high - low) / step) + 1 }, (_, i) => low + i * step);
  const x = (i: number) => LEFT + ((W - LEFT - RIGHT) * i) / (tenors.length - 1);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low));
  const path = (curve: Drawn) => {
    const points = curve.flatMap((v, i) => (v == null ? [] : [`${x(i).toFixed(1)},${y(v).toFixed(1)}`]));
    return points.length ? `M${points.join("L")}` : "";
  };

  function paint() {
    const now = drawn.current ?? { main: read(main), ghosts: [] };
    line.current!.setAttribute("d", path(now.main));
    [...trail.current!.children].forEach((ghost, i) => ghost.setAttribute("d", now.ghosts[i] ? path(now.ghosts[i]) : ""));
    [...beads.current!.children].forEach((bead, i) => {
      const v = now.main[i];
      bead.setAttribute("visibility", v == null ? "hidden" : "visible");
      if (v != null) { bead.setAttribute("cx", x(i).toFixed(1)); bead.setAttribute("cy", y(v).toFixed(1)); }
    });
  }
  useLayoutEffect(paint); // also after a resize or a new scale
  useImperativeHandle(ref, () => ({ draw(next, ghosts = []) { drawn.current = { main: next, ghosts }; paint(); } }));

  function pick(clientX: number, target: SVGSVGElement) {
    const share = (clientX - target.getBoundingClientRect().left - LEFT) / (W - LEFT - RIGHT);
    setActive(Math.min(tenors.length - 1, Math.max(0, Math.round(share * (tenors.length - 1)))));
  }

  const tenor = active == null ? null : tenors[active];
  const a = tenor && main.yields[tenor.label], b = tenor && still.yields[tenor.label];
  const forward = main.date >= still.date ? 1 : -1; // the change is always the later date minus the earlier one
  return (
    <div className="chart drift" ref={box}>
      <svg
        width={W} height={H} tabIndex={0} role="img"
        aria-label={`Treasury yields by maturity for ${mainName} and ${stillName}. Use the arrow keys to read values.`}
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
        {tenors.map((t, i) => (W >= 560 || i % 2 === 0) && (
          <text key={t.label} x={x(i)} y={H - 10} textAnchor="middle">{t.label}</text>
        ))}
        {active != null && <line x1={x(active)} x2={x(active)} y1={TOP} y2={H - BOTTOM} className="crosshair" />}
        <g ref={trail}>{GHOSTS.map((opacity) => <path key={opacity} className="line now ghost" style={{ opacity }} />)}</g>
        <path className="line then" d={path(read(still))} />
        <path className="line now lead-line" ref={line} />
        <g ref={beads}>{tenors.map((t) => <circle key={t.label} r="3.5" className="bead" />)}</g>
        {measure.map((label) => {
          const i = tenors.findIndex((t) => t.label === label), from = still.yields[label], to = main.yields[label];
          if (from == null || to == null) return null;
          // The label goes to the side where the curve is lower
          const next = main.yields[tenors[i + 1]?.label] ?? to, side = next > to ? -1 : 1;
          return (
            <g key={label} className="stem">
              <line x1={x(i)} x2={x(i)} y1={y(from)} y2={y(to)} />
              <circle cx={x(i)} cy={y(from)} r="5" className="from" /><circle cx={x(i)} cy={y(to)} r="7" className="to" />
              <text x={x(i) - side * 10} y={Math.max(14, Math.min(y(from), y(to)) - 16)} textAnchor={side > 0 ? "start" : "end"}>{label} {formatBp((to - from) * 100)}</text>
            </g>
          );
        })}
        {active != null && b != null && <circle cx={x(active)} cy={y(b)} r="5" className="dot then" />}
        {active != null && a != null && <circle cx={x(active)} cy={y(a)} r="6" className="dot now" />}
      </svg>
      {active != null && tenor && (
        <div className="tooltip" style={{ left: Math.min(W - 176, Math.max(0, x(active) + (x(active) > W / 2 ? -188 : 14))) }}>
          <span>{tenor.label} maturity</span>
          <div><i className="now" /><b>{formatYield(a)}</b> {mainName}</div>
          <div><i className="then" /><b>{formatYield(b)}</b> {stillName}</div>
          {a != null && b != null && <div>Change <b>{formatBp((a - b) * 100 * forward)}</b></div>}
        </div>
      )}
    </div>
  );
}
