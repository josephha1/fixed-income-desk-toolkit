"use client";

import { useRef } from "react";
import { levelOf, nameOf, type CandleQuestion } from "@/lib/candleQuiz";
import { useWidth } from "@/lib/chart";
import { mixList, useGlide } from "@/lib/glide";

/** One real candle, large. The scale on the left has its four numbers. What each of them is appears after the answer. */
export default function GameCandle({ question: { bar, measure }, answered }: { question: CandleQuestion; answered: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 700), phone = W < 560, H = phone ? 250 : 400;
  const { line, open, high, low, close } = bar, up = close >= open, top = 34, bottom = H - 26;
  // Heights from 0 (the lowest number) to 1 (the highest), so that one candle can glide into the next
  const place = (n: number) => (n - low) / (high - low);
  const [from, to] = useGlide<number[]>([place(open), place(close)], (a, b, t) => mixList(a, b, t) as number[], box, { ms: 500 });
  const y = (part: number) => bottom - (bottom - top) * part;
  const middle = W * 0.5, body = phone ? 78 : 124, tall = Math.max(3, Math.abs(y(from) - y(to)));

  // Two parts can have the same number, so each number gets one label. Labels that are too close move apart, the lines stay true.
  const parts = [["high", high], ["open", open], ["close", close], ["low", low]] as const;
  const levels = [...new Set(parts.map(([, n]) => n))].sort((a, b) => b - a);
  const spots = levels.map((n) => y(place(n)) + 5);
  for (let i = 1; i < spots.length; i++) spots[i] = Math.max(spots[i], spots[i - 1] + 18);
  for (let i = spots.length - 1; i >= 0; i--) spots[i] = Math.min(spots[i], bottom + 12 - (spots.length - 1 - i) * 18);
  const names = { high: "Highest", open: "Began", close: "Ended", low: "Lowest" };
  const side = middle + body / 2 + (phone ? 12 : 30);

  return (
    <div className="chart one" ref={box}>
      <svg width={W} height={H} role="img" aria-label={`A ${up ? "filled" : "hollow"} candle for ${nameOf(bar)}. Its body runs from ${levelOf(line, Math.min(open, close))} to ${levelOf(line, Math.max(open, close))}, and its thin lines from ${levelOf(line, low)} to ${levelOf(line, high)}.`}>
        {levels.map((n, i) => (
          <g key={i}>
            <line className="gridline" x1={phone ? 66 : 84} x2={answered ? W - (phone ? 66 : 84) : W} y1={y(place(n))} y2={y(place(n))} />
            <text x={0} y={spots[i]}>{levelOf(line, n)}</text>
            {answered && <text className="told-name" x={W} y={spots[i]} textAnchor="end">{parts.filter(([, v]) => v === n).map(([part]) => names[part]).join(", ").replace(/, (.)/g, (_, c: string) => `, ${c.toLowerCase()}`)}</text>}
          </g>
        ))}
        <g className={up ? "big up" : "big down"}>
          <line x1={middle} x2={middle} y1={y(1)} y2={y(0)} />
          <rect x={middle - body / 2} width={body} y={Math.min(y(from), y(to))} height={tall} rx={Math.min(tall / 2, phone ? 12 : 20)} />
        </g>
        {answered && measure && <path className="measure" d={`M${side} ${y(place(measure[0]))}h12V${y(place(measure[1]))}h-12`} />}
      </svg>
    </div>
  );
}
