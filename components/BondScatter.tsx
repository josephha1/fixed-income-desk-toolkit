"use client";

import { useEffect, useRef, useState } from "react";
import type { ScoredBond } from "./Screener";
import { formatBp } from "@/lib/format";

type Props = { bonds: ScoredBond[]; curve: [number, number][]; picked: string; onPick: (id: string) => void };
const H = 440, LEFT = 62, RIGHT = 20, TOP = 18, BOTTOM = 46;
export const SHAPES = { cheap: "M0,-9L9,7H-9Z", rich: "M0,9L9,-7H-9Z", fair: "M-5,0A5,5 0 1,0 5,0A5,5 0 1,0 -5,0Z" };

export default function BondScatter({ bonds, curve, picked, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  const [over, setOver] = useState<string | null>(null);
  useEffect(() => {
    const watcher = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const longest = Math.max(...bonds.map((b) => b.years));
  const maxX = longest > 12 ? 30 : 10.5;
  const line = curve.filter(([t]) => t <= maxX);
  const values = [...bonds.map((b) => b.spread), ...line.map((p) => p[1])];
  const span = Math.max(...values) - Math.min(...values);
  const step = [10, 20, 25, 50, 100].find((s) => span / s <= 7) ?? 200;
  const low = Math.floor((Math.min(...values) - span * 0.06) / step) * step;
  const high = Math.ceil((Math.max(...values) + span * 0.06) / step) * step;
  const x = (t: number) => LEFT + ((W - LEFT - RIGHT) * t) / maxX;
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low));
  const shown = bonds.find((b) => b.id === over);

  return (
    <div className="chart" ref={box}>
      <svg width={W} height={H} role="group" aria-label="Bond spreads by maturity, with the fitted curve">
        {Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step).map((t) => (
          <g key={t}>
            <line className="gridline" x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{t} bp</text>
          </g>
        ))}
        {(maxX > 12 ? [5, 10, 15, 20, 25, 30] : [2, 4, 6, 8, 10]).map((t) => <text key={t} x={x(t)} y={H - 24} textAnchor="middle">{t}</text>)}
        <text x={(LEFT + W - RIGHT) / 2} y={H - 5} textAnchor="middle">Years to maturity</text>
        <polyline className="line s2" points={line.map(([t, v]) => `${x(t)},${y(v)}`).join(" ")} />
        {bonds.map((b) => (
          <g key={b.id}>
            <line className={`gap ${b.flag}`} x1={x(b.years)} x2={x(b.years)} y1={y(b.fair)} y2={y(b.spread)} opacity={b.id === picked || b.id === over || b.flag !== "fair" ? 1 : 0.25} />
            <g
              className={`bond ${b.flag}${b.id === picked ? " picked" : ""}`} transform={`translate(${x(b.years)},${y(b.spread)})`}
              role="button" tabIndex={0} aria-pressed={b.id === picked}
              aria-label={`${b.issuer}, ${b.years} years, spread ${b.spread} basis points, ${b.flag}`}
              onClick={() => onPick(b.id)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(b.id); } }}
              onPointerEnter={() => setOver(b.id)} onPointerLeave={() => setOver(null)}
              onFocus={() => setOver(b.id)} onBlur={() => setOver(null)}
            >
              <circle r="15" fill="transparent" />
              <path d={SHAPES[b.flag]} />
            </g>
          </g>
        ))}
      </svg>
      {shown && (
        <div className="tooltip" style={{ left: Math.min(W - 176, Math.max(0, x(shown.years) + (x(shown.years) > W / 2 ? -192 : 18))), top: Math.max(0, y(shown.spread) - 40) }}>
          <b>{shown.issuer}</b>
          <div>{shown.coupon}% coupon, {shown.years} years</div>
          <div><b>{Math.round(shown.spread)} bp</b> spread</div>
          <div><b>{formatBp(Math.round(shown.gap))}</b> against fair value</div>
        </div>
      )}
    </div>
  );
}
