"use client";

import { useId, useRef } from "react";
import type { BondLabResult } from "./BondLab";
import { useGlide, useWidth } from "./BondGlide";

type Props = { r: BondLabResult; shift: number; limit: number; disabled: boolean; onShift: (bp: number) => void };
const H = 400, LEFT = 50, RIGHT = 18, TOP = 14, BOTTOM = 44, STEPS = 80;

/** Price against yield. The bead is the slider for "what if yields move", drawn on the curve itself. */
export default function PriceCurve({ r, shift, limit, disabled, onShift }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 760);
  const clip = useId();
  const press = useRef<{ x: number; y: number; on: boolean } | null>(null);

  // Clean price at any yield: discount every payment, then take off accrued interest. Same sum as analytics/bonds.py.
  const priceAt = (y: number) => r.flows.reduce((sum, [t, cash]) => sum + cash / (1 + y / 200) ** (2 * t), 0) - r.accrued;
  const target = r.yield + shift / 100;
  const from = Math.min(r.curve[0][0], target), to = Math.max(r.curve[r.curve.length - 1][0], target);
  const prices = Array.from({ length: STEPS + 1 }, (_, i) => priceAt(from + ((to - from) * i) / STEPS));

  // Everything drawn comes from these numbers, so the axes and the lines move together
  const [low, high, today, clean, dv01, ...curve] = useGlide([from, to, r.yield, r.clean, r.dv01, ...prices], 0.4, box);
  const bead = Math.min(high, Math.max(low, useGlide([target], 0.14, box)[0]));
  const actual = (y: number) => {
    const place = ((y - low) / (high - low)) * STEPS, i = Math.min(STEPS - 1, Math.max(0, Math.floor(place)));
    return curve[i] + (curve[i + 1] - curve[i]) * (place - i);
  };
  const straight = (y: number) => clean - dv01 * 100 * (y - today); // DV01 is the price lost per bp

  const ends = [...curve, straight(low), straight(high)];
  const span = Math.max(...ends) - Math.min(...ends), bottom = Math.min(...ends) - span * 0.05, top = Math.max(...ends) + span * 0.05;
  const x = (y: number) => LEFT + ((W - LEFT - RIGHT) * (y - low)) / (high - low);
  const y = (p: number) => TOP + (H - TOP - BOTTOM) * (1 - (p - bottom) / (top - bottom));
  const spot = (yld: number, price: number) => `${x(yld).toFixed(2)},${y(price).toFixed(2)}`;

  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => span / s <= 6) ?? 100;
  const levels = Array.from({ length: Math.floor(top / step) - Math.ceil(bottom / step) + 1 }, (_, i) => (Math.ceil(bottom / step) + i) * step);
  const every = W < 500 ? 2 : 1;
  const yields = Array.from({ length: Math.floor(high) - Math.ceil(low) + 1 }, (_, i) => Math.ceil(low) + i).filter((v) => v % every === 0);

  const between = Array.from({ length: 25 }, (_, i) => today + ((bead - today) * i) / 24);
  const lines = (
    <>
      <path className="pc-gap" d={`M${between.map((v) => spot(v, actual(v))).join("L")}L${[...between].reverse().map((v) => spot(v, straight(v))).join("L")}Z`} />
      <path className="line then" vectorEffect="non-scaling-stroke" d={`M${spot(low, straight(low))}L${spot(high, straight(high))}`} />
      <path className="line now" vectorEffect="non-scaling-stroke" d={`M${curve.map((p, i) => spot(low + ((high - low) * i) / STEPS, p)).join("L")}`} />
    </>
  );

  // The gap is often thinner than a line, so a lens magnifies the spot under the bead
  const bx = x(bead), by = y(actual(bead)), gapHeight = Math.abs(y(straight(bead)) - by);
  const radius = W < 500 ? 42 : 74, lx = W - RIGHT - radius - 4, ly = TOP + radius + 4;
  const zoom = Math.min(40, Math.max(1, (radius * 0.75) / Math.max(gapHeight, 0.01)));

  const send = (bp: number) => onShift(Math.max(-limit, Math.min(limit, Math.round(bp / 5) * 5)));
  const drag = (e: React.PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const yld = from + ((Math.min(W - RIGHT, Math.max(LEFT, px)) - LEFT) / (W - LEFT - RIGHT)) * (to - from);
    send((yld - r.yield) * 100);
  };
  const endActual = priceAt(target), endStraight = r.clean - r.dv01 * shift;

  return (
    <div className="chart" ref={box}>
      <svg
        width={W} height={H} className="pc" role="group" aria-label="Price against yield"
        onPointerDown={(e) => {
          if (disabled || e.button) return;
          press.current = { x: e.clientX, y: e.clientY, on: e.pointerType === "mouse" };
          if (press.current.on) { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }
        }}
        onPointerMove={(e) => {
          const p = press.current;
          if (!p) return;
          // On a touch screen, wait for a sideways move so that scrolling past never moves the bead
          if (!p.on && Math.abs(e.clientX - p.x) > 5 && Math.abs(e.clientX - p.x) > Math.abs(e.clientY - p.y)) p.on = true;
          if (p.on) drag(e);
        }}
        onPointerUp={(e) => { if (press.current && !press.current.on) drag(e); press.current = null; }}
        onPointerCancel={() => { press.current = null; }}
      >
        <defs><clipPath id={clip}><circle cx={lx} cy={ly} r={radius} /></clipPath></defs>
        {levels.map((v) => (
          <g key={v}><line className="gridline" x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} /><text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{step < 1 ? v.toFixed(1) : v}</text></g>
        ))}
        {yields.map((v) => <text key={v} x={x(v)} y={H - 24} textAnchor="middle">{v}%</text>)}
        <text x={(LEFT + W - RIGHT) / 2} y={H - 5} textAnchor="middle">Yield</text>
        {lines}
        <line className="marker" x1={x(today)} x2={x(today)} y1={TOP} y2={H - BOTTOM} />
        <circle className="pc-today" cx={x(today)} cy={y(clean)} r="5" />

        <circle className="pc-lens" cx={lx} cy={ly} r={radius} />
        <g clipPath={`url(#${clip})`}>
          <g transform={`translate(${lx},${ly}) scale(${zoom}) translate(${-bx},${-(by + y(straight(bead))) / 2})`}>{lines}</g>
        </g>
        <circle className="pc-rim" cx={lx} cy={ly} r={radius} />
        <text x={lx} y={ly + radius + 18} textAnchor="middle">{zoom < 1.05 ? "Actual size" : `Zoomed ${zoom.toFixed(0)}x`}</text>

        <g
          className="pc-bead" transform={`translate(${bx},${by})`} role="slider" tabIndex={disabled ? -1 : 0} aria-disabled={disabled}
          aria-label="Yield change, in basis points" aria-valuemin={-limit} aria-valuemax={limit} aria-valuenow={shift}
          aria-valuetext={`${shift} basis points. Yield ${target.toFixed(2)}%, actual price ${endActual.toFixed(2)}, duration estimate ${endStraight.toFixed(2)}`}
          onKeyDown={(e) => {
            const move = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 50, PageDown: -50, Home: -limit - shift, End: limit - shift }[e.key];
            if (move == null || disabled) return;
            e.preventDefault(); send(shift + move);
          }}
        >
          <circle r="24" fill="transparent" /><circle className="ring" r="18" /><circle className="core" r="10" />
        </g>
      </svg>
      <div className="pc-words">
        <span>If the yield is <b>{target.toFixed(2)}%</b></span>
        <span><i className="now" />Actual price <b>{endActual.toFixed(2)}</b></span>
        <span><i className="then" />Duration says <b>{endStraight.toFixed(2)}</b></span>
        <span><i className="fill" />Convexity gap <b>{(endActual - endStraight).toFixed(2)}</b></span>
      </div>
    </div>
  );
}
