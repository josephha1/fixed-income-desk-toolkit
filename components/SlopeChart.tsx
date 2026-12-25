"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Week } from "@/lib/types";

// Official recession dates from the National Bureau of Economic Research, nber.org
const RECESSIONS = [
  ["2007-12-01", "2009-06-30"],
  ["2020-02-01", "2020-04-30"],
];
const SERIES = [["2s10s", "s1"], ["5s30s", "s2"]] as const;
const H = 240, LEFT = 56, RIGHT = 52, TOP = 12, BOTTOM = 28;

type Props = { weeks: Week[]; index: number; onPick: (index: number) => void };

export default function SlopeChart({ weeks, index, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(1160);

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setW(Math.max(280, entry.contentRect.width)));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const start = Date.parse(weeks[0].date), end = Date.parse(weeks[weeks.length - 1].date);
  const x = (iso: string) => LEFT + ((W - LEFT - RIGHT) * (Date.parse(iso) - start)) / (end - start);
  const y = (bp: number) => TOP + (H - TOP - BOTTOM) * (1 - (bp - LOW) / (HIGH - LOW));
  const [LOW, HIGH] = useMemo(() => {
    const all = weeks.flatMap((w) => [w.slopes["2s10s"], w.slopes["5s30s"]]).filter((v): v is number => v != null);
    return [Math.floor(Math.min(...all) / 100) * 100, Math.ceil(Math.max(...all) / 100) * 100];
  }, [weeks]);

  const drawing = useMemo(() => {
    const ticks = Array.from({ length: (HIGH - LOW) / 100 + 1 }, (_, i) => LOW + i * 100);
    const firstYear = Number(weeks[0].date.slice(0, 4)) + 1;
    const lastYear = Number(weeks[weeks.length - 1].date.slice(0, 4));
    const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i)
      .filter((year) => (lastYear - year) % (W < 560 ? 6 : 3) === 0);
    return (
      <>
        {RECESSIONS.map(([from, to]) => (
          <rect key={from} className="recession" x={x(from)} width={x(to) - x(from)} y={TOP} height={H - TOP - BOTTOM} />
        ))}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} className={t === 0 ? "zero" : "gridline"} />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{t < 0 ? `−${-t}` : t} bp</text>
          </g>
        ))}
        {years.map((year) => (
          <text key={year} x={x(`${year}-01-01`)} y={H - 8} textAnchor="middle">{year}</text>
        ))}
        {SERIES.map(([name, color]) => (
          <polyline
            key={name}
            className={`line ${color}`}
            style={{ strokeWidth: 1.5 }}
            points={weeks.flatMap((w) => (w.slopes[name] == null ? [] : [`${x(w.date).toFixed(1)},${y(w.slopes[name]!).toFixed(1)}`])).join(" ")}
          />
        ))}
        {SERIES.map(([name]) => {
          const last = weeks[weeks.length - 1].slopes[name];
          return last != null && <text key={name} x={W - RIGHT + 8} y={y(last) + 4}>{name}</text>;
        })}
      </>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weeks, W, LOW, HIGH]);

  function pick(clientX: number, target: SVGSVGElement) {
    const share = (clientX - target.getBoundingClientRect().left - LEFT) / (W - LEFT - RIGHT);
    onPick(Math.min(weeks.length - 1, Math.max(0, Math.round(share * (weeks.length - 1)))));
  }

  const week = weeks[index];
  return (
    <div className="chart" ref={box}>
      <svg
        width={W} height={H} role="img" style={{ cursor: "crosshair" }}
        aria-label="Weekly 2s10s and 5s30s slopes since 2006, with recessions shaded. The slider above moves the marker."
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e.clientX, e.currentTarget); }}
        onPointerMove={(e) => { if (e.buttons) pick(e.clientX, e.currentTarget); }}
      >
        {drawing}
        <line x1={x(week.date)} x2={x(week.date)} y1={TOP} y2={H - BOTTOM} className="crosshair" />
        {SERIES.map(([name, color]) => week.slopes[name] != null && (
          <circle key={name} cx={x(week.date)} cy={y(week.slopes[name]!)} r="5" className={`dot ${color}`} />
        ))}
      </svg>
    </div>
  );
}
