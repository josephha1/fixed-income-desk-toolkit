"use client";

import { useEffect, useRef, useState } from "react";

type Props = { flows: [number, number, number][]; duration: number };

const H = 250, FLOOR = 196, TOP = 16;

/** Each bar is a payment. The solid part is what it is worth today. The bars balance at the duration. */
export default function CashFlows({ flows, duration }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(700);
  useEffect(() => {
    const watcher = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const end = flows[flows.length - 1][0];
  const x = (t: number) => 20 + ((W - 48) * t) / end;
  // Coupons are tiny next to the face value, so heights use a square-root scale
  const height = (v: number) => (FLOOR - TOP) * Math.sqrt(v / Math.max(...flows.map((f) => f[1])));
  const width = Math.max(2, Math.min(22, ((W - 48) / flows.length) * 0.62));
  const pivot = x(duration);

  return (
    <div className="chart flows" ref={box}>
      <svg width={W} height={H} role="img" aria-label={`Cash flows over ${end} years, balancing at a duration of ${duration.toFixed(2)} years`}>
        {flows.map(([t, cash, pv], i) => (
          <g key={t}>
            <title>{`${t.toFixed(2)} years: pays $${cash.toFixed(2)}, worth $${pv.toFixed(2)} today`}</title>
            <rect className={i === flows.length - 1 ? "face" : ""} opacity="0.35" x={x(t) - width / 2} width={width} y={FLOOR - height(cash)} height={height(cash)} />
            <rect className="pv" x={x(t) - width / 2} width={width} y={FLOOR - height(pv)} height={height(pv)} />
          </g>
        ))}
        <line className="beam" x1={x(0)} x2={x(end) + 12} y1={FLOOR + 1} y2={FLOOR + 1} />
        <path className="pivot" d={`M${pivot},${FLOOR + 3}l11,18h-22z`} />
        <text x={Math.min(W - 80, Math.max(80, pivot))} y={H - 10} textAnchor="middle" style={{ fill: "#fff", fontSize: 14 }}>
          Balances at {duration.toFixed(2)} years
        </text>
      </svg>
    </div>
  );
}
