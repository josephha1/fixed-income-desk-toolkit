"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatBp, formatDate } from "@/lib/format";
import { RECESSIONS } from "@/lib/recessions";
import type { Travel } from "@/lib/travel";
import type { Week } from "@/lib/types";

const SERIES = [["2s10s", "now"], ["5s30s", "then"]] as const;
const H = 300, LEFT = 60, RIGHT = 52, TOP = 12, BOTTOM = 28;

type Props = { weeks: Week[]; index: number; travel: Travel };

export default function SlopeChart({ weeks, index, travel }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const pressed = useRef(0);
  const mast = useRef<SVGLineElement>(null), floats = useRef<SVGGElement>(null);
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
    // The part of 2s10s that is under water: the space between the line and zero, cut off at zero
    const dive = weeks.map((w) => `${x(w.date).toFixed(1)},${y(w.slopes["2s10s"] ?? 0).toFixed(1)}`).join("L");
    return (
      <>
        <defs>
          <clipPath id="sea"><rect x={LEFT} width={W - LEFT - RIGHT} y={y(0)} height={H - BOTTOM - y(0)} /></clipPath>
          <pattern id="dive" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line y2="5" className="dive" /></pattern>
        </defs>
        {RECESSIONS.filter(([from]) => from >= weeks[0].date).map(([from, to]) => (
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
        <path d={`M${x(weeks[0].date)},${y(0)}L${dive}V${y(0)}Z`} fill="url(#dive)" clipPath="url(#sea)" />
        <text x={LEFT + 12} y={H - BOTTOM - 14} className="depth">{W < 560 ? "Under water: inverted" : "Under water: inverted, the shorter bond pays more"}</text>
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

  // The marker rides on the lines while time moves
  useLayoutEffect(() => travel.watch((at) => {
    const i = Math.floor(at), part = at - i, a = weeks[i], b = weeks[Math.min(weeks.length - 1, i + 1)];
    const px = x(a.date) + (x(b.date) - x(a.date)) * part;
    mast.current!.setAttribute("x1", px.toFixed(1)); mast.current!.setAttribute("x2", px.toFixed(1));
    SERIES.forEach(([name], n) => {
      const from = a.slopes[name], to = b.slopes[name], dot = floats.current!.children[n];
      dot.setAttribute("visibility", from == null || to == null ? "hidden" : "visible");
      if (from == null || to == null) return;
      dot.setAttribute("cx", px.toFixed(1)); dot.setAttribute("cy", y(from + (to - from) * part).toFixed(1));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [travel, weeks, W, LOW, HIGH]);

  /** The week whose date is closest to the pointer. */
  function pick(clientX: number, target: SVGSVGElement) {
    const share = (clientX - target.getBoundingClientRect().left - LEFT) / (W - LEFT - RIGHT);
    const time = start + share * (end - start);
    let best = Math.min(weeks.length - 1, Math.max(0, Math.round(share * (weeks.length - 1))));
    for (const i of [best - 2, best - 1, best + 1, best + 2]) {
      if (weeks[i] && Math.abs(Date.parse(weeks[i].date) - time) < Math.abs(Date.parse(weeks[best].date) - time)) best = i;
    }
    travel.glideTo(best, 0.07);
  }

  const { date, slopes } = weeks[index];
  const under = weeks.filter((w) => (w.slopes["2s10s"] ?? 0) < 0).length;
  const say = (name: string) => {
    const bp = slopes[name];
    if (bp == null) return `${name} has no value, because the 30-year was not published`;
    return `${name} ${formatBp(bp)}, ${bp < 0 ? "under water (inverted)" : bp > 0 ? "above water" : "exactly at the tide line"}`;
  };
  return (
    <>
      <div className="chart" ref={box}>
        {/* Water below the zero line. The surface itself stays flat, because zero is exact. */}
        <div className="tide" style={{ left: LEFT, width: W - LEFT - RIGHT, top: y(0), height: H - BOTTOM - y(0) }} />
        <svg
          width={W} height={H} role="img" style={{ cursor: "ew-resize" }}
          aria-label="Weekly 2s10s and 5s30s slopes since 2006, with recessions shaded and the area below zero drawn as water. The week slider above moves the marker."
          onPointerDown={(e) => {
            pressed.current = e.clientX;
            // A finger may only be scrolling the page, so it picks on a tap or a sideways drag
            if (e.pointerType === "mouse") { e.currentTarget.setPointerCapture(e.pointerId); pick(e.clientX, e.currentTarget); }
          }}
          onPointerMove={(e) => { if (e.buttons && (e.pointerType === "mouse" || Math.abs(e.clientX - pressed.current) > 6)) pick(e.clientX, e.currentTarget); }}
          onClick={(e) => pick(e.clientX, e.currentTarget)}
        >
          {drawing}
          <line ref={mast} y1={TOP} y2={H - BOTTOM} className="crosshair" />
          <g ref={floats}>{SERIES.map(([name, color]) => <circle key={name} r="7" className={`dot ${color}`} />)}</g>
        </svg>
      </div>
      <p className="readout">
        {formatDate(date)}: {say("2s10s")}. {say("5s30s")}. In all, 2s10s was under water in {under} of {weeks.length.toLocaleString("en-US")} weeks.
      </p>
    </>
  );
}
