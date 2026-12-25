"use client";

import { useMemo, useRef } from "react";
import { percent } from "@/lib/curveWords";
import { mixList, useGlide } from "@/lib/glide";
import type { YieldRange } from "@/lib/types";

const W = 320, H = 250, EDGE = 20, MIDDLE = 52, HALF = 34, TEXT = 128, GAP = 40;
const height = (value: number, { high, low }: YieldRange) =>
  high > low ? EDGE + (H - 2 * EDGE) * ((high - value) / (high - low)) : H / 2;

/** Where the words beside the candle go. Equal numbers share one line, and lines that would touch are pushed apart. */
function placeLabels(range: YieldRange) {
  const lines = new Map<number, string[]>();
  for (const [name, value] of [["Latest", range.close], ["Start", range.open], ["Highest", range.high], ["Lowest", range.low]] as const) {
    lines.set(value, [...(lines.get(value) ?? []), name]);
  }
  const rows = [...lines].sort((a, b) => b[0] - a[0]).map(([value, names]) => ({ value, names, y: height(value, range) }));
  for (let i = 1; i < rows.length; i++) rows[i].y = Math.max(rows[i].y, rows[i - 1].y + GAP);
  let floor = H - EDGE;
  for (const row of rows.toReversed()) { row.y = Math.min(row.y, floor); floor = row.y - GAP; }
  return rows;
}

/** One candle drawn large, to its own scale, with its numbers written beside it. */
export default function BigCandle({ range }: { range: YieldRange }) {
  const box = useRef<SVGSVGElement>(null);
  const rows = useMemo(() => placeLabels(range), [range]);
  const target = useMemo(() => {
    const beside = (value: number) => rows.find((r) => r.value === value)!.y;
    const values = [range.close, range.open, range.high, range.low];
    return [...values.map((v) => height(v, range)), ...values.map(beside)];
  }, [range, rows]);
  const at = useGlide<(number | null)[]>(target, mixList, box, { ms: 500 }) as number[];
  const [close, open, high, low] = at;
  const kind = close < open ? "up" : close > open ? "down" : "flat"; // a smaller number is higher on the screen
  const tall = Math.max(4, Math.abs(open - close));

  return (
    <svg ref={box} className="candles big-candle" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {["Latest", "Start", "Highest", "Lowest"].map((name, i) => {
        const row = rows.find((r) => r.names[0] === name);
        if (!row) return null;
        const from = i < 2 ? MIDDLE + HALF + 6 : MIDDLE + 8, words = row.names.length === 4 ? "No change" : row.names.join(", ");
        return (
          <g key={name}>
            <path className="leader" d={`M${from} ${at[i]}L${TEXT - 26} ${at[i + 4]}H${TEXT - 8}`} />
            <text x={TEXT} y={at[i + 4] - 3} className="name">{words}</text>
            <text x={TEXT} y={at[i + 4] + 17}>{percent(row.value)}</text>
          </g>
        );
      })}
      <line className={`wick ${kind}`} x1={MIDDLE} x2={MIDDLE} y1={high} y2={low} />
      <rect className={`body ${kind}`} x={MIDDLE - HALF} width={HALF * 2} y={kind === "flat" ? open - 2 : Math.min(open, close)} height={tall} rx={Math.min(15, tall / 2)} />
    </svg>
  );
}
