"use client";

import { useRef } from "react";
import { useWidth } from "@/lib/chart";
import { useFirstDraw } from "@/lib/glide";

const LANES = [["a", "Ended above the range"], ["i", "Ended inside it"], ["b", "Ended below it"]] as const;
const LANE = 46, H = LANES.length * LANE + 26;

/** One bar for every past start date, in the lane that says where the yield ended up. Misses come in runs, and this shows it. */
export default function OutlookRecord({ starts, record, label }: { starts: string[]; record: string; label: string }) {
  const box = useRef<HTMLDivElement>(null), W = useWidth(box, 700), drawn = useFirstDraw(box, 1.4) ?? 1;
  const slot = W / starts.length, bar = Math.max(1, slot * 0.62), years = starts.map((date) => date.slice(0, 4));
  const every = W < 560 ? 4 : 2; // years between two labels
  return (
    <div className="chart ol-record" ref={box}>
      <svg width={W} height={H} role="img" aria-label={label}>
        {LANES.map(([letter, name], lane) => (
          <g key={letter} className={letter === "i" ? "held" : "missed"}>
            <text x="0" y={lane * LANE + 12}>{name}: {[...record].filter((r) => r === letter).length}</text>
            <line className="gridline" x1="0" x2={W} y1={lane * LANE + 40} y2={lane * LANE + 40} />
            <path strokeWidth={bar} d={[...record].map((r, i) => (r === letter && i < drawn * starts.length ? `M${(slot * (i + 0.5)).toFixed(1)} ${lane * LANE + 40}v-21` : "")).join("") || "M0 0"} />
          </g>
        ))}
        {years.map((year, i) => year !== years[i - 1] && i > 0 && Number(year) % every === 0 && <text key={year} x={Math.min(W - 14, slot * i)} y={H - 6} textAnchor="middle">{year}</text>)}
      </svg>
    </div>
  );
}
