"use client";

import { useMemo, useRef, useState } from "react";
import { useWidth } from "./BondGlide";
import { mixList, useGlide } from "@/lib/glide";
import { cash, kind, length, points, type Held } from "@/lib/savings";

const LEFT = 58, TOP = 16, BOTTOM = 34;

/** A part of a year in the unit that reads best. */
const asTime = (years: number) =>
  years < 1 / 6 ? `${Math.max(1, Math.round(years * 365))} days` : years < 1 ? `${Math.round(years * 12)} months` : `${years.toFixed(1)} years`;

type Props = { rows: Held[]; amount: number; tenor: string; shift: number; onPick: (tenor: string) => void };

/** Two floating bars for each maturity: the interest for waiting, and the price change if yields move the day you buy. */
export default function MoneyBars({ rows, amount, tenor, shift, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 1100), H = W < 560 ? 340 : 440;
  const [whole, setWhole] = useState(false);
  const gains = rows.map((row) => (whole ? row.interest : row.one_year));
  const moves = rows.map((row) => row.sale_now - amount);

  const top = Math.max(...gains, ...moves), low = Math.min(0, ...moves);
  const step = [1, 2, 2.5, 5, 10].map((n) => n * 10 ** Math.floor(Math.log10((top - low) / 5))).find((n) => n >= (top - low) / 5)!;
  const ceiling = Math.ceil(top / step) * step, floor = Math.floor(low / step) * step;
  const target = useMemo(() => [ceiling, floor, ...gains, ...moves], [ceiling, floor, gains.join(), moves.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useGlide<(number | null)[]>(target, mixList, box, { ms: 550 }) as number[];
  const n = rows.length, slot = (W - LEFT) / n, bar = Math.min(26, slot * 0.36);
  const y = (v: number) => TOP + ((shown[0] - v) / (shown[0] - shown[1] || 1)) * (H - TOP - BOTTOM);
  const lines = Array.from({ length: Math.round((ceiling - floor) / step) + 1 }, (_, i) => floor + i * step);
  const chosen = rows.findIndex((row) => row.tenor === tenor), row = rows[chosen];

  return (
    <div className="chart mo-bars" ref={box}>
      <div className="switch" role="group" aria-label="Interest to show">
        <span>Interest to show</span>
        <button aria-pressed={!whole} onClick={() => setWhole(false)}>For one year</button>
        <button aria-pressed={whole} onClick={() => setWhole(true)}>All of it, to the end</button>
      </div>
      <div className="legend">
        <span><i className="mo-key gain" />{whole ? "All the interest until the end" : "One year of interest at this yield"}</span>
        <span><i className="mo-key move" />{shift ? `Price change if yields ${shift > 0 ? "rise" : "fall"} ${points(shift)} the day you buy` : "Price change: none, because yields have not moved"}</span>
      </div>
      <svg width={W} height={H} role="group" aria-label="Interest and price change for each maturity">
        {lines.map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} className={Math.abs(v) < step / 100 ? "zero" : "gridline"} />
            <text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{v < -step / 100 ? "−" : ""}${Math.abs(v) >= 10_000 ? `${Math.round(Math.abs(v) / 1000)}k` : Math.abs(Math.round(v * 100) / 100).toLocaleString("en-US")}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const middle = LEFT + slot * (i + 0.5), gain = shown[2 + i], move = shown[2 + n + i];
          const capsule = (value: number, x: number, name: string) => {
            const from = y(Math.max(0, value)), tall = Math.max(1.5, Math.abs(y(value) - y(0)));
            return <rect className={name} x={x} y={from} width={bar} height={tall} rx={Math.min(bar / 2, tall / 2)} />;
          };
          return (
            <g
              key={r.tenor} className="mo-pick" role="button" tabIndex={0} aria-pressed={i === chosen}
              aria-label={`${r.tenor}, ${length(r.tenor)} ${kind(r.years)}: ${cash(gains[i])} of interest, price change ${cash(moves[i])}`}
              onClick={() => onPick(r.tenor)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(r.tenor); } }}
            >
              <rect className="mo-lane" x={middle - slot / 2 + 1} y={2} width={slot - 2} height={H - 4} rx={Math.min(18, slot / 2 - 1)} />
              {capsule(gain, middle - bar - 1.5, "gain")}
              {capsule(move, middle + 1.5, "move")}
              <text x={middle} y={H - 12} textAnchor="middle" className="mo-tenor">{r.tenor}</text>
            </g>
          );
        })}
      </svg>
      <p className="mo-read" aria-live="polite">
        The {length(row.tenor)} {kind(row.years)} pays {row.years < 1 && "at a rate of "}<b>{cash(row.one_year)}</b> a year.{" "}
        {shift === 0 ? "Move the yield above to see what its price would do." : <>
          If yields {shift > 0 ? "rise" : "fall"} {points(shift)} the day you buy, its price {moves[chosen] < 0 ? "drops" : "climbs"} by <b>{cash(Math.abs(moves[chosen]))}</b>.{" "}
          {moves[chosen] < 0 && <>That is as much as {asTime(-moves[chosen] / row.one_year)} of its interest.</>}
        </>}
      </p>
    </div>
  );
}
