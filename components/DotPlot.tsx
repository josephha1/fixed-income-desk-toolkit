"use client";

import { useRef, useState, type CSSProperties } from "react";
import { useSeen, useWidth } from "@/lib/chart";
import { formatBp } from "@/lib/format";
import { useMotion } from "@/lib/motion";
import type { Sep } from "@/lib/projections";

const H = 430, LEFT = 52, TOP = 22, BOTTOM = 14;

/** One dot for each Fed official's rate, with the median and the market-implied rate on top. */
export default function DotPlot({ sep, market }: { sep: Sep; market: (number | null)[] }) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box), seen = useSeen(box), motion = useMotion();
  const [picked, setPicked] = useState(Math.min(1, sep.years.length - 1));
  const [drop, setDrop] = useState(0);

  const funds = sep.variables.find((v) => v.name === "Federal funds rate")!;
  const all = [...funds.range.flatMap((r) => r ?? []), ...market.filter((m) => m != null)];
  const low = Math.floor((Math.min(...all) - 0.1) * 2) / 2, high = Math.ceil((Math.max(...all) + 0.1) * 2) / 2;
  const wide = (W - LEFT) / sep.years.length;
  const x = (i: number) => LEFT + wide * (i + 0.5);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low));
  const ticks = Array.from({ length: Math.round((high - low) * 2) + 1 }, (_, i) => low + i / 2);
  const PER_ROW = wide < 80 ? 6 : 9;
  const gap = Math.min(12, (wide * 0.84) / PER_ROW), radius = gap * 0.4;
  const summary = sep.years.map((year, i) =>
    `${year}: Fed median ${funds.median[i]}%${market[i] != null ? `, market ${market[i]!.toFixed(2)}%` : ""}`).join(". ");
  const wait = (seconds: number) => ({ "--wait": `${seconds}s` }) as CSSProperties;

  function pick(clientX: number, svg: SVGSVGElement) {
    const i = Math.floor((clientX - svg.getBoundingClientRect().left - LEFT) / wide);
    if (i >= 0 && i < sep.years.length) setPicked(i);
  }

  return (
    <div className="chart dots" ref={box}>
      <svg
        key={drop} width={W} height={H} role="img" aria-label={`Federal funds rate at the end of each year. ${summary}.`}
        className={motion ? (seen ? "falling" : "waiting") : ""}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
      >
        <rect className="column" x={x(picked) - wide * 0.49} width={wide * 0.98} y={2} height={H - 4} rx={Math.min(36, wide * 0.4)} />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={W} y1={y(t)} y2={y(t)} className="gridline" />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{t.toFixed(2)}%</text>
          </g>
        ))}
        {funds.central.map((pair, i) => pair && (
          <rect key={i} className="central" x={x(i) - wide * 0.46} width={wide * 0.92} y={y(pair[1]) - 7} height={y(pair[0]) - y(pair[1]) + 14} rx={Math.min(18, wide * 0.3)} />
        ))}
        {funds.median.map((v, i) => v != null && (
          <line key={i} className="median" x1={x(i) - wide * 0.42} x2={x(i) + wide * 0.42} y1={y(v)} y2={y(v)} />
        ))}
        {sep.dots?.flatMap(([rate, counts]) => counts.flatMap((count, i) =>
          Array.from({ length: count }, (_, n) => {
            const row = Math.floor(n / PER_ROW), rows = Math.ceil(count / PER_ROW);
            const inRow = Math.min(PER_ROW, count - row * PER_ROW);
            return <circle key={`${rate} ${i} ${n}`} r={radius} style={wait(i * 0.16 + (n % PER_ROW) * 0.035 + (rate - low) * 0.12)}
              cx={x(i) + ((n % PER_ROW) - (inRow - 1) / 2) * gap} cy={y(rate) + (row - (rows - 1) / 2) * gap} />;
          })))}
        {market.map((v, i) => v != null && (
          <path key={i} className="market" style={wait(1.1 + i * 0.16)} d={`M${x(i)},${y(v) - 10}l10,10l-10,10l-10,-10Z`} />
        ))}
      </svg>
      <div className="years" role="group" aria-label="Compare the Fed and the market for" style={{ marginLeft: LEFT }}>
        {sep.years.map((year, i) => {
          const short = wide < 100 && year.startsWith("Longer"); // no room for "Longer run" on a phone
          return (
            <button key={year} aria-pressed={i === picked} aria-label={short ? `Later: ${year.toLowerCase()}` : undefined} onClick={() => setPicked(i)}>
              {short ? "Later" : year}
            </button>
          );
        })}
      </div>
      <p className="compare" aria-live="polite">{compare(sep, market, picked)}</p>
      {motion && <button className="btn again" onClick={() => setDrop((n) => n + 1)}>Drop the dots again</button>}
    </div>
  );
}

/** The gap between the Fed median and the market, in words. */
function compare(sep: Sep, market: (number | null)[], i: number) {
  const median = sep.variables.find((v) => v.name === "Federal funds rate")!.median[i], rate = market[i], year = sep.years[i];
  const when = year.startsWith("Longer") ? "In the longer run" : `At the end of ${year}`;
  if (median == null) return `${when}, there is no Fed median.`;
  const fed = `${when}, the median Fed projection is ${median.toFixed(1)}%.`;
  if (rate == null) return `${fed} There is no market rate to compare it with.`;
  const gap = Math.round((rate - median) * 100);
  const officials = sep.dots?.reduce((sum, [, counts]) => sum + counts[i], 0);
  const above = sep.dots?.reduce((sum, [dot, counts]) => sum + (dot > rate ? counts[i] : 0), 0);
  return `${fed} The market-implied rate is ${rate.toFixed(2)}%, ${gap === 0 ? "about the same" : `${formatBp(Math.abs(gap)).replace("+", "")} ${gap > 0 ? "higher" : "lower"}`}.`
    + (officials ? ` ${above || "None"} of the ${officials} officials ${above === 1 ? "is" : "are"} above the market.` : "");
}
