"use client";

import { useMemo, useRef, useState } from "react";
import { mixList, useGlide } from "@/lib/glide";
import { quietFocus } from "@/lib/quiet";
import { round, span } from "@/lib/savings";

const STEP = 24;        // degrees between two maturities
const MIDDLE = 300, RING = 246; // the drawing is 600 wide, and the ring's centre line has this radius
const ROOM = 190;       // the largest money circle that fits inside the ring

/** One wave around the ring. Drawn four times, each turned a little, it weaves like the border of a banknote. */
const WAVE = Array.from({ length: 361 }, (_, i) => {
  const a = (i * Math.PI) / 180, r = RING + 34 * Math.sin(20 * a);
  return `${i ? "L" : "M"}${(MIDDLE + r * Math.sin(a)).toFixed(1)} ${(MIDDLE - r * Math.cos(a)).toFixed(1)}`;
}).join("");

type Props = {
  tenors: string[]; tenor: string; onTurn: (tenor: string) => void;
  amount: number;
  /** What $1 becomes at this maturity, and at the one that pays the most. */
  growth: number; largest: number;
};

/** A dial like the one on a safe. Turn it to choose the time. The circles in the middle show the money. */
export default function MoneyDial({ tenors, tenor, onTurn, amount, growth, largest }: Props) {
  const box = useRef<SVGSVGElement>(null);
  const index = tenors.indexOf(tenor);
  const [turn, setTurn] = useState<number | null>(null); // degrees while a finger holds the dial
  const hold = useRef({ angle: 0, turned: 0, from: 0, moved: 0 });
  const core = ROOM / Math.sqrt(largest);
  const target = useMemo(() => [core, core * Math.sqrt(growth)], [core, growth]);
  const [inner, outer] = useGlide<(number | null)[]>(target, mixList, box, { ms: 550 }) as number[];
  const last = tenors.length - 1;
  const pick = (i: number) => { const next = tenors[Math.max(0, Math.min(last, i))]; if (next !== tenor) onTurn(next); };

  /** The angle of the pointer around the middle, clockwise from the top. */
  function angle(e: React.PointerEvent) {
    const at = box.current!.getBoundingClientRect();
    return (Math.atan2(e.clientX - at.left - at.width / 2, at.top + at.height / 2 - e.clientY) * 180) / Math.PI;
  }
  function move(e: React.PointerEvent) {
    if (turn == null) return;
    const h = hold.current, now = angle(e);
    const by = ((now - h.angle + 540) % 360) - 180;
    h.angle = now; h.turned += by; h.moved += Math.abs(by);
    // Past either end the dial gives a little, then resists.
    const raw = h.from + h.turned, end = -last * STEP;
    setTurn(raw > 0 ? raw * 0.25 : raw < end ? end + (raw - end) * 0.25 : raw);
    pick(Math.round(-raw / STEP));
  }
  function drop(e: React.PointerEvent) {
    if (turn == null) return;
    // A tap turns the dial to the maturity under the finger.
    if (e.type === "pointerup" && hold.current.moved < 3) {
      const at = ((angle(e) - turn + 540) % 360) - 180;
      const i = Math.round((at < -STEP ? at + 360 : at) / STEP);
      if (i <= last) pick(i);
    }
    setTurn(null);
  }

  const text = round(amount), size = Math.min(50, (core * 1.7) / (text.length * 0.56));
  return (
    <svg
      {...quietFocus} ref={box} className="mo-dial" viewBox="0 0 600 600" role="slider" tabIndex={0}
      aria-label="How long you lend it for" aria-valuemin={0} aria-valuemax={last} aria-valuenow={index} aria-valuetext={span(tenor)}
      onKeyDown={(e) => {
        const to = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, Home: 0, End: last }[e.key];
        if (to == null) return;
        e.preventDefault(); pick(to);
      }}
    >
      <circle className="mo-interest" cx={MIDDLE} cy={MIDDLE} r={outer} />
      <circle className="mo-core" cx={MIDDLE} cy={MIDDLE} r={inner} />
      <text className="mo-core-text" x={MIDDLE} y={MIDDLE - size * 0.62} style={{ fontSize: 17 }}>You put in</text>
      <text className="mo-core-text" x={MIDDLE} y={MIDDLE + size * 0.5} style={{ fontSize: size }}>{text}</text>
      <g
        className={turn == null ? "mo-ring" : "mo-ring held"} style={{ transform: `rotate(${turn ?? -index * STEP}deg)` }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          hold.current = { angle: angle(e), turned: 0, from: -index * STEP, moved: 0 };
          setTurn(-index * STEP);
        }}
        onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}
      >
        <circle className="mo-band-ring" cx={MIDDLE} cy={MIDDLE} r={RING} />
        {/* The colours are set here, because a copy made with <use> does not see the page's styles. */}
        <path id="mo-wave" d={WAVE} fill="none" stroke="#2f6b52" strokeWidth="1.1" />
        {[1, 2, 3].map((n) => <use key={n} href="#mo-wave" transform={`rotate(${n * 2.25} ${MIDDLE} ${MIDDLE})`} />)}
        {tenors.map((t, i) => (
          <g key={t} transform={`rotate(${i * STEP} ${MIDDLE} ${MIDDLE})`} className={i === index ? "on" : ""}>
            <circle className="mo-stop" cx={MIDDLE} cy={MIDDLE - RING} r={38} />
            <text x={MIDDLE} y={MIDDLE - RING + 8}>{t}</text>
          </g>
        ))}
        <path className="mo-end" d={`M${MIDDLE} ${MIDDLE - RING - 26}v52`} transform={`rotate(${-1.5 * STEP} ${MIDDLE} ${MIDDLE})`} />
      </g>
      <path className="mo-pointer" d="M288 4H312Q316 4 314 8L303 24Q300 28 297 24L286 8Q284 4 288 4Z" />
    </svg>
  );
}
