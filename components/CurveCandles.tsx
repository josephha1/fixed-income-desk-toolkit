"use client";

import { useMemo, useRef } from "react";
import { niceStep, useWidth } from "@/lib/chart";
import { inWords } from "@/lib/curveWords";
import { mixList, useFirstDraw, useGlide } from "@/lib/glide";
import { signed } from "@/lib/money";
import type { Tenor, YieldRange } from "@/lib/types";

type Props = {
  tenors: Tenor[];
  candles: Record<string, YieldRange | null>;
  /** Says what the chart shows, for people who cannot see it. */
  label: string;
  picked: string;
  /** The maturity under the mouse, or the picked one. */
  active: string;
  onPick: (tenor: string) => void;
  onPoint: (tenor: string | null) => void;
};

const TOP = 34, BOTTOM = 14;
const between0and1 = (v: number) => Math.min(1, Math.max(0, v));

/** One candle for each maturity, and today's curve as a line through every close. */
export default function CurveCandles({ tenors, candles, label, picked, active, onPick, onPoint }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 1178), phone = W < 620, H = phone ? 330 : 390;
  const LEFT = phone ? 42 : 60, RIGHT = phone ? 0 : 8, n = tenors.length;

  // Everything that moves, in one list: the scale, then open, high, low and close for each maturity
  const { target, step } = useMemo(() => {
    const ranges = tenors.map((t) => candles[t.label]);
    const known = ranges.filter((r): r is YieldRange => r != null);
    const lowest = Math.min(...known.map((r) => r.low)), highest = Math.max(...known.map((r) => r.high));
    const step = niceStep(highest - lowest || 1);
    const scale = [Math.floor((lowest - step * 0.1) / step) * step, Math.ceil((highest + step * 0.1) / step) * step];
    return { step, target: [...scale, ...ranges.flatMap((r) => (r ? [r.open, r.high, r.low, r.close] : [null, null, null, null]))] };
  }, [tenors, candles]);
  const shown = useGlide<(number | null)[]>(target, mixList, box, { ms: 750 });
  const drawn = useFirstDraw(box, 1.9) ?? 1;

  const low = shown[0]!, high = shown[1]!, slot = (W - LEFT - RIGHT) / n, body = Math.min(46, slot * 0.54);
  const x = (i: number) => LEFT + slot * (i + 0.5);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low));
  // At first sight the candles stretch away from their opens, one after the other. Then the line runs through the closes.
  const grown = (i: number) => between0and1(((drawn / 0.7) * (n + 4) - i) / 4);
  const run = between0and1((drawn - 0.6) / 0.4);

  const marks = tenors.map((t, i) => {
    const [open, top, bottom, close] = shown.slice(2 + i * 4, 6 + i * 4), truth = candles[t.label];
    if (open == null || top == null || bottom == null || close == null || !truth) return null;
    const at = (v: number) => y(open + (v - open) * grown(i));
    const kind = close > open ? "up" : close < open ? "down" : "flat";
    const tall = Math.max(3, Math.abs(at(open) - at(close)));
    return { t, i, kind, truth, top: at(top), bottom: at(bottom), upper: Math.min(at(open), at(close)) - (kind === "flat" ? 1.5 : 0), tall, close: y(close) };
  }).filter((m) => m != null);
  const line = `M${marks.map((m) => `${x(m.i).toFixed(1)} ${m.close.toFixed(1)}`).join("L")}`;
  const ticks = Array.from({ length: Math.round((target[1]! - target[0]!) / step) + 1 }, (_, i) => target[0]! + i * step);
  const lane = slot - (phone ? 2 : 10), spot = tenors.findIndex((t) => t.label === active);

  const under = (e: React.PointerEvent<SVGSVGElement>) => {
    const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT) / slot);
    return tenors[Math.min(n - 1, Math.max(0, i))].label;
  };

  return (
    <div className="chart candles curve-candles" ref={box}>
      <svg
        width={W} height={H} role="img" aria-label={label}
        onPointerMove={(e) => { if (e.pointerType === "mouse") onPoint(under(e)); }}
        onPointerLeave={() => onPoint(null)}
        onPointerDown={(e) => onPick(under(e))}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} className="gridline" />
            <text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{v.toFixed(2)}%</text>
          </g>
        ))}
        {spot >= 0 && <rect className="lane follows" width={lane} height={H} rx={Math.min(26, lane / 2)} style={{ transform: `translateX(${x(spot) - lane / 2}px)` }} />}
        {marks.map((m) => (
          <g key={m.t.label}>
            <line className={`wick ${m.kind}`} x1={x(m.i)} x2={x(m.i)} y1={m.top} y2={m.bottom} />
            <rect className={`body ${m.kind}`} x={x(m.i) - body / 2} y={m.upper} width={body} height={m.tall} rx={Math.min(body / 2, m.tall / 2, 11)} />
          </g>
        ))}
        <path className="through under" d={line} pathLength={1} style={{ strokeDasharray: `${run} 1` }} />
        <path className="through" d={line} pathLength={1} style={{ strokeDasharray: `${run} 1` }} />
        {marks.map((m) => m.i / (n - 1) <= run && <circle key={m.t.label} className="close" cx={x(m.i)} cy={m.close} r={phone ? 3 : 4.5} />)}
        {marks.map((m) => (!phone || m.t.label === active) && (
          <text key={m.t.label} className="change" x={x(m.i)} y={m.top - 13} textAnchor="middle" opacity={grown(m.i)}>
            {signed(Math.round((m.truth.close - m.truth.open) * 100))}
          </text>
        ))}
      </svg>
      {/* The names under the candles are real buttons, so the keyboard and touch can pick a candle too */}
      <fieldset className="tenors" style={{ marginLeft: LEFT, marginRight: RIGHT }}>
        <legend className="unseen">Pick a maturity to read its candle</legend>
        {tenors.map((t) => (
          <label key={t.label}>
            <input className="unseen" type="radio" name="maturity" checked={t.label === picked} onChange={() => onPick(t.label)} aria-label={inWords(t.label)} />
            {t.label}
          </label>
        ))}
      </fieldset>
    </div>
  );
}
