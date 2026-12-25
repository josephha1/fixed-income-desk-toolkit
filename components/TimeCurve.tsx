"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Chapter } from "@/lib/chapters";
import { formatYield } from "@/lib/format";
import { mixList, useFirstDraw, useGlide } from "@/lib/glide";
import type { Tenor, Week } from "@/lib/types";

const TOP = 34, BOTTOM = 62; // pixels kept free above and below the curve
const NAMED = ["3M", "2Y", "10Y", "30Y"]; // the yields that are written beside the curve
const PHONE_TICKS = ["1M", "3M", "6M", "2Y", "5Y", "10Y", "30Y"];

/** A smooth line through every point. Between two points it never goes higher or lower than both of them, so it invents no bump. */
function smooth(points: [x: number, y: number][]): string {
  const steep = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const lean = points.map((_, i) => {
    const a = steep[i - 1] ?? steep[i], b = steep[i] ?? steep[i - 1];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return points.map(([x, y], i) => {
    if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const [px, py] = points[i - 1], third = (x - px) / 3;
    return `C${[px + third, py + lean[i - 1] * third, x - third, y - lean[i] * third, x, y].map((n) => n.toFixed(1)).join(" ")}`;
  }).join("");
}

/** A maturity that was not published yet gets a value on the straight line between its neighbours. It has no dot. */
function fill(values: (number | null)[]): number[] {
  return values.map((v, i) => {
    if (v != null) return v;
    let a = i, b = i;
    while (a >= 0 && values[a] == null) a--;
    while (b < values.length && values[b] == null) b++;
    if (a < 0 || b >= values.length) return values[a] ?? values[b] ?? 0;
    return values[a]! + ((values[b]! - values[a]!) * (i - a)) / (b - a);
  });
}

type Props = { chapter: Chapter; week: Week; tenors: Tenor[]; /** The highest yield on the scale. The same for every chapter, so heights compare. */ top: number };

/** The curve of the chapter on show. It lies over all chapters and glides from one week to the next. */
export default function TimeCurve({ chapter, week, tenors, top }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [{ W, H }, setSize] = useState({ W: 1180, H: 320 });
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setSize({ W: Math.max(260, entry.contentRect.width), H: Math.max(180, entry.contentRect.height) }));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const real = useMemo(() => tenors.map((t) => week.yields[t.label] ?? null), [tenors, week]);
  const target = useMemo(() => fill(real), [real]);
  const shown = useGlide(target, (a, b, t) => mixList(a, b, t) as number[], box, { ms: 900 });
  const drawn = useFirstDraw(box, 1.3);

  const phone = W < 640, side = phone ? 6 : 24;
  const x = (i: number) => side + ((W - 2 * side) * i) / (tenors.length - 1);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - v / top);
  const line = smooth(shown.map((v, i) => [x(i), y(v)]));
  const seen = (i: number) => drawn == null || drawn >= i / (tenors.length - 1); // dots appear as the line reaches them
  const { earlier } = chapter, spot = earlier ? tenors.findIndex((t) => t.label === earlier.tenor) : -1;
  // An older yield just above the new one would lie under its number. Then the number moves to the right of its dot.
  const fallen = earlier ? y(target[spot]) - y(earlier.value) : 0, tight = fallen > 0 && fallen < 80;

  return (
    <div className="tale-curve" ref={box}>
      <svg width={W} height={H} role="img" aria-label={`Treasury yields on ${chapter.date}, from one month to thirty years: ${NAMED.filter((n) => week.yields[n] != null).map((n) => `${n} ${formatYield(week.yields[n])}`).join(", ")}.`}>
        {Array.from({ length: top / 2 + 1 }, (_, n) => n * 2).map((v) => (
          <g key={v}><line className="level" x1={0} x2={W} y1={y(v)} y2={y(v)} />{v > 0 && <text className="tick" x={0} y={y(v) - 6}>{v}%</text>}</g>
        ))}
        {tenors.map((t, i) => (!phone || PHONE_TICKS.includes(t.label)) && <text key={t.label} className="tick" x={x(i)} y={H - BOTTOM + 20} textAnchor={i === 0 ? "start" : i === tenors.length - 1 ? "end" : "middle"}>{t.label}</text>)}
        <path className="under" d={`${line}V${y(0)}H${x(0)}Z`} style={{ opacity: drawn ?? 1 }} />
        <path className="over" d={line} pathLength={1} strokeDasharray={drawn == null ? undefined : "1 1"} strokeDashoffset={drawn == null ? undefined : 1 - drawn} />
        {tenors.map((t, i) => real[i] != null && seen(i) && !NAMED.includes(t.label) && <circle key={t.label} className="point" cx={x(i)} cy={y(shown[i])} r={phone ? 2.5 : 4} />)}
        {/* An older yield at its true height, joined to the one of this week */}
        {earlier && drawn == null && (
          <g key={chapter.date} className="earlier">
            <line x1={x(spot)} x2={x(spot)} y1={y(earlier.value)} y2={y(target[spot])} />
            <circle cx={x(spot)} cy={y(earlier.value)} r={phone ? 5 : 7} />
            <text x={x(spot) + (phone ? (tight ? 3 : 10) : 16)} y={y(earlier.value) + (tight ? (phone ? -10 : -2) : fallen < 0 ? -5 : 5)}>{earlier.label}</text>
          </g>
        )}
        {NAMED.map((name) => {
          const i = tenors.findIndex((t) => t.label === name);
          if (real[i] == null || !seen(i) || (phone && name === "30Y")) return null;
          const aside = tight && i === spot;
          return (
            <g key={name} className="named">
              <circle cx={x(i)} cy={y(shown[i])} r={phone ? 6 : 9} />
              <text x={x(i) + (aside ? (phone ? 10 : 16) : 0)} y={y(shown[i]) - (aside ? (phone ? 9 : 14) : phone ? 14 : 20)} textAnchor={aside ? "start" : i === tenors.length - 1 ? "end" : "middle"}>{formatYield(real[i])}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
