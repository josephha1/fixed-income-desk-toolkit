"use client";

// A bridge drawn like a row of candles: every bar opens where the one before it closed.
// Lime and filled is a gain, white and hollow is a loss. On a phone the bars lie on their side.
import { useState } from "react";
import { useGlide, useWidth } from "@/lib/dealMotion";

export type Step = {
  name: string; desk?: string; value: number; about: string;
  /** The first and the last figure are amounts. The ones between are changes. */
  whole?: boolean;
  /** Left out while it is zero. */
  rare?: boolean;
};
type Props = {
  steps: Step[]; write: (value: number) => string; tick: (value: number) => string;
  /** With a scale that does not begin at zero, the first and last amounts are drawn as levels, because a bar would mislead. */
  fromZero?: boolean;
};

const H = 380, TOP = 34, FLOOR = H - 12, LEFT = 58, LABEL = 76, ROW = 90;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export default function LabBridge({ steps, write, tick, fromZero = true }: Props) {
  const [frame, W] = useWidth(1100);
  const [box, shown] = useGlide<SVGSVGElement>(steps.map((s) => s.value));
  const [opening, [poured]] = useGlide<HTMLDivElement>([1], { from: [0], opening: 1.3 }); // the bars open in turn, the first time only
  const [chosen, setChosen] = useState<string | null>(null);

  let level = 0;
  const bars = steps.map((step, i) => {
    const from = step.whole ? (fromZero ? 0 : shown[i]) : level;
    level = step.whole ? shown[i] : level + shown[i];
    return { ...step, from, to: level };
  }).filter((b) => !b.rare || Math.abs(b.value) > 1e-6);

  const ends = bars.flatMap((b) => [b.from, b.to]), high = Math.max(...ends), low = fromZero ? Math.min(0, ...ends) : Math.min(...ends);
  const span = Math.max(high - low, 1e-6), top = high + (fromZero ? 0 : span * 0.08), bottom = low - (fromZero ? 0 : span * 0.12);
  const n = bars.length, wide = W >= 560 && (W - LEFT) / n >= 76, slot = wide ? (W - LEFT) / n : ROW, thick = wide ? Math.min(slot * 0.62, 128) : 24;
  const place = (v: number) => (wide ? FLOOR - ((FLOOR - TOP) * (v - bottom)) / (top - bottom) : 3 + ((W - 6) * (v - bottom)) / (top - bottom));
  const near = [1, 2, 2.5, 5, 10].map((m) => m * 10 ** Math.floor(Math.log10(span / 5))).find((s) => span / s <= 5.5) ?? span / 5;
  const levels = Array.from({ length: Math.floor(top / near + 1e-9) - Math.ceil(bottom / near - 1e-9) + 1 }, (_, i) => (Math.ceil(bottom / near - 1e-9) + i) * near);

  const amount = (b: { value: number; whole?: boolean }) => (!b.whole && b.value > 0 && write(b.value) !== write(0) ? `+${write(b.value)}` : write(b.value));
  // Until you pick a bar, the note below explains the largest change
  const reading = bars.find((b) => b.name === chosen) ?? bars.filter((b) => !b.whole).reduce((a, b) => (Math.abs(b.value) > Math.abs(a.value) ? b : a));

  return (
    <div className="chart lab-bridge" data-wide={wide || undefined} ref={frame}>
      <div ref={opening} style={{ height: wide ? H + LABEL : n * ROW }}>
        <svg ref={box} viewBox={`0 0 ${W} ${wide ? H : n * ROW}`} aria-hidden="true">
          {wide && levels.map((v) => <g key={v}><line className="gridline" x1={LEFT} x2={W} y1={place(v)} y2={place(v)} /><text x={LEFT - 10} y={place(v) + 4} textAnchor="end">{tick(v)}</text></g>)}
          {bars.map((b, i) => {
            const open = clamp(poured * n - i), a = place(b.from), z = place(b.from + (b.to - b.from) * open);
            const at = wide ? LEFT + slot * i + (slot - thick) / 2 : ROW * i + 56;
            const flat = b.whole && !fromZero ? 9 : 3, long = Math.max(Math.abs(z - a), flat), start = Math.abs(z - a) < flat ? a - flat / 2 : Math.min(a, z);
            const kind = b.whole ? "whole" : b.value < 0 ? "loss" : "gain", round = Math.min(12, long / 2);
            const close = place(b.to), next = at + slot, past = at + thick, under = kind === "loss" && Math.max(a, z) + 22 < FLOOR; // a loss is labelled at its lower end, if there is room
            return open > 0 && (
              <g key={b.name}>
                {open === 1 && i < n - 1 && <path className="lab-join" d={wide ? `M${past + 3} ${close}H${next - 3}` : `M${close} ${past + 3}v7M${close} ${next - 7}v5`} />} {/* on a phone the text sits between the bars, so the line stops short of it */}
                {wide ? <rect className={kind} x={at} y={start} width={thick} height={long} rx={round} /> : <rect className={kind} x={start} y={at} width={long} height={thick} rx={round} />}
                {wide && <text className="lab-amount" x={at + thick / 2} y={under ? Math.max(a, z) + 22 : Math.min(a, z) - 11} textAnchor="middle">{amount(b)}</text>}
              </g>
            );
          })}
        </svg>
        <div className="lab-steps" style={wide ? { marginLeft: LEFT } : undefined}>
          {bars.map((b) => (
            <button key={b.name} aria-pressed={b === reading} onClick={() => setChosen(b.name)} style={wide ? { height: H + LABEL, paddingTop: H + 10 } : { height: ROW }}>
              <span>{b.name}{b.desk && <small>{b.desk}</small>}</span><b>{amount(b)}</b>
            </button>
          ))}
        </div>
      </div>
      <p className="lab-read" aria-live="polite"><b>{reading.name}, {amount(reading)}.</b> {reading.about}</p>
    </div>
  );
}
