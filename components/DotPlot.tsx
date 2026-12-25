"use client";

import { useEffect, useRef, useState } from "react";
import type { Sep } from "@/lib/projections";

const H = 450, LEFT = 52, TOP = 14, BOTTOM = 30, PER_ROW = 9;

/** One dot for each Fed official's rate, with the median and the market-implied rate on top. */
export default function DotPlot({ sep, market }: { sep: Sep; market: (number | null)[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setW(Math.max(260, entry.contentRect.width)));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const funds = sep.variables.find((v) => v.name === "Federal funds rate")!;
  const all = [...funds.range.flatMap((r) => r ?? []), ...market.filter((m) => m != null)];
  const low = Math.floor((Math.min(...all) - 0.1) * 2) / 2, high = Math.ceil((Math.max(...all) + 0.1) * 2) / 2;
  const wide = (W - LEFT) / sep.years.length;
  const x = (i: number) => LEFT + wide * (i + 0.5);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low));
  const ticks = Array.from({ length: Math.round((high - low) * 2) + 1 }, (_, i) => low + i / 2);
  const gap = Math.min(12, (wide * 0.84) / PER_ROW), radius = gap * 0.36;
  const summary = sep.years.map((year, i) =>
    `${year}: Fed median ${funds.median[i]}%${market[i] != null ? `, market ${market[i]!.toFixed(2)}%` : ""}`).join(". ");

  return (
    <div className="chart dots" ref={box}>
      <svg width={W} height={H} role="img" aria-label={`Federal funds rate at the end of each year. ${summary}.`}>
        {funds.central.map((pair, i) => pair && (
          <rect key={i} x={x(i) - wide * 0.46} width={wide * 0.92} y={y(pair[1]) - 5} height={y(pair[0]) - y(pair[1]) + 10} />
        ))}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={W} y1={y(t)} y2={y(t)} className="gridline" />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{t.toFixed(2)}%</text>
          </g>
        ))}
        {sep.years.map((year, i) => <text key={year} x={x(i)} y={H - 8} textAnchor="middle">{wide < 80 && year.startsWith("Longer") ? "Later" : year}</text>)}
        {funds.median.map((v, i) => v != null && (
          <line key={i} className="median" x1={x(i) - wide * 0.46} x2={x(i) + wide * 0.46} y1={y(v)} y2={y(v)} />
        ))}
        {sep.dots?.flatMap(([rate, counts]) => counts.flatMap((count, i) =>
          Array.from({ length: count }, (_, n) => {
            const row = Math.floor(n / PER_ROW), rows = Math.ceil(count / PER_ROW);
            const inRow = Math.min(PER_ROW, count - row * PER_ROW);
            return <circle key={`${rate} ${i} ${n}`} r={radius}
              cx={x(i) + ((n % PER_ROW) - (inRow - 1) / 2) * gap} cy={y(rate) + (row - (rows - 1) / 2) * gap} />;
          })))}
        {market.map((v, i) => v != null && (
          <path key={i} className="market" d={`M${x(i)},${y(v) - 8}l8,8l-8,8l-8,-8Z`} />
        ))}
      </svg>
    </div>
  );
}
