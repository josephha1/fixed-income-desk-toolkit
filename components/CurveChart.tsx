"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { usePluck } from "@/lib/pluck";
import { mixList, useFirstDraw, useGlide } from "@/lib/glide";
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
  /** Show a dotted ghost of the current curve that can be plucked like a string. The real line never bends. */
  pluck?: boolean;
};

const H = 380, LEFT = 48, RIGHT = 20, TOP = 16, BOTTOM = 34;
const LONG_LABELS = ["1Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y"];

export default function CurveChart({ tenors, now, then, nowName, thenName, trueTime = false, range, pluck = false }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setW(Math.max(280, entry.contentRect.width)));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const count = tenors.length;
  const { low, high, step, target } = useMemo(() => {
    const values = tenors.flatMap(({ label }) => [now.yields[label], then.yields[label]])
      .filter((v): v is number => v != null);
    const low = range ? range[0] : Math.floor((Math.min(...values) - 0.05) * 4) / 4;
    const high = range ? range[1] : Math.ceil((Math.max(...values) + 0.05) * 4) / 4;
    // Everything that glides, in one list: the scale, then positions, then today's yields, then the older yields
    const target = [
      low, high,
      ...tenors.map((t, i) => (trueTime ? t.years / 30 : i / (tenors.length - 1))),
      ...tenors.map((t) => now.yields[t.label] ?? null),
      ...tenors.map((t) => then.yields[t.label] ?? null),
    ];
    return { low, high, step: high - low > 4 ? 1 : high - low > 2 ? 0.5 : 0.25, target };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenors, now, then, trueTime, range?.[0], range?.[1]]);
  const ticks = Array.from({ length: Math.floor((high - low) / step) + 1 }, (_, i) => low + i * step);

  // `shown` equals `target` whenever nothing moves.
  const shown = useGlide<(number | null)[]>(target, mixList, box, { ms: 700 });
  const drawn = useFirstDraw(box, 1.3);
  const clip = useId();
  const bottom = shown[0]!, top = shown[1]!;
  const nowAt = shown.slice(2 + count, 2 + 2 * count), thenAt = shown.slice(2 + 2 * count);

  const x = (i: number) => LEFT + (W - LEFT - RIGHT) * shown[2 + i]!;
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - bottom) / (top - bottom));
  const spots = (yields: (number | null)[]) => yields.flatMap((v, i): [number, number][] => (v == null ? [] : [[x(i), y(v)]]));
  const string = spots(nowAt);
  const ghost = usePluck(string, box, pluck);

  function showLabel(i: number) {
    if (trueTime) return LONG_LABELS.includes(tenors[i].label) && !(W < 560 && ["3Y", "7Y"].includes(tenors[i].label));
    return W >= 560 || i % 2 === 0;
  }
  function pick(e: React.PointerEvent<SVGSVGElement>) {
    const corner = e.currentTarget.getBoundingClientRect(), px = e.clientX - corner.left;
    ghost.point(px, e.clientY - corner.top);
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
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => { setActive(null); ghost.release(); }}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const move = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!move) return;
          e.preventDefault();
          const next = Math.min(count - 1, Math.max(0, active == null ? 0 : active + move));
          setActive(next);
          ghost.flick(x(next));
        }}
      >
        <clipPath id={clip}>
          <rect x={0} y={0} width={drawn == null ? W : LEFT - 4 + (W - LEFT - RIGHT + 8) * drawn} height={H} />
        </clipPath>
        {ticks.filter((t) => y(t) > TOP - 1 && y(t) < H - BOTTOM + 1).map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} className="gridline" />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{t.toFixed(2)}%</text>
          </g>
        ))}
        {tenors.map((t, i) => showLabel(i) && (
          <text key={t.label} x={x(i)} y={H - 10} textAnchor="middle">{t.label}</text>
        ))}
        {active != null && <line y1={TOP} y2={H - BOTTOM} className="crosshair follows" style={{ transform: `translateX(${x(active)}px)` }} />}
        <g clipPath={`url(#${clip})`}>
          <polyline points={spots(thenAt).join(" ")} className="line then" />
          <polyline points={string.join(" ")} className="line now" />
        </g>
        {pluck && <path ref={ghost.path} className="ghost-string" />}
        {active != null && thenAt[active] != null && <circle r="5" className="dot then follows" style={{ transform: `translate(${x(active)}px, ${y(thenAt[active])}px)` }} />}
        {active != null && nowAt[active] != null && <circle r="5" className="dot now follows" style={{ transform: `translate(${x(active)}px, ${y(nowAt[active])}px)` }} />}
      </svg>
      {active != null && tenor && (
        <div className="tooltip follows" style={{ left: 0, transform: `translateX(${Math.min(W - 176, Math.max(0, x(active) + (x(active) > W / 2 ? -188 : 14)))}px)` }}>
          <span>{tenor.label} maturity</span>
          <div><i className="now" /><b>{formatYield(a)}</b> {nowName}</div>
          <div><i className="then" /><b>{formatYield(b)}</b> {thenName}</div>
          {a != null && b != null && <div>Change <b>{formatBp((a - b) * 100)}</b></div>}
        </div>
      )}
    </div>
  );
}
