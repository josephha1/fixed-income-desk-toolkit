"use client";

import { useEffect, useRef, useState } from "react";
import { useWidth } from "@/lib/chart";
import { formatBp } from "@/lib/format";
import { useMotion } from "@/lib/motion";
import type { Curve } from "@/lib/types";

type Props = { latest: Curve; shift: number; min: number; max: number; step: number; disabled: boolean; onChange: (bp: number) => void };

const LEFT = 46, RIGHT = 14, TOP = 16, BOTTOM = 28, HOLD = "5Y";

/** Glides to a new number. Jumps straight there while `instant` is true. */
function useGlide(target: number, instant: boolean): number {
  const [value, setValue] = useState(target);
  const now = useRef(target);
  useEffect(() => {
    if (instant) { now.current = target; setValue(target); return; }
    const from = now.current, began = performance.now();
    let frame = 0;
    const tick = (at: number) => {
      const share = Math.min(1, Math.max(0, at - began) / 450);
      now.current = from + (target - from) * (1 - (1 - share) ** 3);
      setValue(now.current);
      if (share < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, instant]);
  return instant ? target : value;
}

/** Today's curve, and your curve that you can lift or press. Every maturity moves by the same amount. */
export default function CurvePull({ latest, shift, min, max, step, disabled, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 520), motion = useMotion(), H = W < 480 ? 270 : 360;
  const [drag, setDrag] = useState<{ y: number; shift: number } | null>(null);
  const shown = useGlide(shift, !motion || drag != null);

  const points = Object.entries(latest.yields).filter((p): p is [string, number] => p[1] != null);
  const values = points.map((p) => p[1]);
  // The scale has room for the largest change, so it never moves while you pull
  const low = Math.floor(Math.min(...values) + min / 100), high = Math.ceil(Math.max(...values) + max / 100);
  const x = (i: number) => LEFT + ((W - LEFT - RIGHT) * i) / (points.length - 1);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low));
  const line = (move: number) => "M" + values.map((v, i) => `${x(i).toFixed(1)},${y(v + move / 100).toFixed(1)}`).join("L");
  const spot = Math.max(0, points.findIndex((p) => p[0] === HOLD));
  const top = y(values[spot] + shown / 100), start = y(values[spot]);
  const every = W < 480 ? 3 : 2;

  const grab = (e: React.PointerEvent<SVGElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ y: e.clientY, shift });
  };
  const pull = (e: React.PointerEvent) => {
    if (!drag) return;
    const bp = drag.shift + ((drag.y - e.clientY) / (y(low) - y(high))) * (high - low) * 100;
    const next = Math.min(max, Math.max(min, Math.round(bp / step) * step));
    if (next !== shift) onChange(next);
  };
  const drop = () => setDrag(null);

  // A finger on the round handle pulls the curve. Anywhere else on the chart it scrolls the page.
  const handle = useRef<SVGGElement>(null);
  useEffect(() => {
    const node = handle.current!;
    const hold = (e: TouchEvent) => { if (!disabled) e.preventDefault(); };
    node.addEventListener("touchstart", hold, { passive: false });
    return () => node.removeEventListener("touchstart", hold);
  }, [disabled]);
  const hands = { onPointerDown: grab, onPointerMove: pull, onPointerUp: drop, onPointerCancel: drop };

  return (
    <div className="chart pull" ref={box}>
      <svg width={W} height={H} role="img" aria-label={`Today's Treasury curve, and the same curve moved by ${formatBp(shift)}. The slider for Treasury yields sets the same number.`}>
        {Array.from({ length: high - low + 1 }, (_, i) => low + i).map((v) => (
          <g key={v}>
            <line className="gridline" x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} />
            <text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{v}%</text>
          </g>
        ))}
        {points.map(([label], i) => (points.length - 1 - i) % every === 0 && <text key={label} x={x(i)} y={H - 8} textAnchor="middle">{label}</text>)}
        <path className="between" d={`${line(0)}L${values.map((v, i) => `${x(i).toFixed(1)},${y(v + shown / 100).toFixed(1)}`).reverse().join("L")}Z`} />
        <path className="line then" d={line(0)} />
        <path className="line now" d={line(shown)} />
        <line className="tie" x1={x(spot)} x2={x(spot)} y1={start} y2={top} />
        {/* With a mouse you can take the line anywhere. Touch uses the round handle, so the page still scrolls. */}
        {!disabled && <path className="reach" d={line(shown)} {...hands} />}
        <g ref={handle} className={`handle${disabled ? " off" : ""}${drag ? " held" : ""}`} transform={`translate(${x(spot)} ${top})`} {...hands}>
          <circle className="touch" r="28" />
          <circle className="grip" r="17" />
          <path d="M-5,-4L0,-9L5,-4M-5,4L0,9L5,4" />
        </g>
        <text className="amount" x={x(spot)} y={top + (shown < 0 ? 40 : -28)} textAnchor="middle">{formatBp(shift)}</text>
      </svg>
    </div>
  );
}
