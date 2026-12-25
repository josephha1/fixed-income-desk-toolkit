"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useWidth } from "./BondGlide";
import { animateWhileVisible, useMotion } from "@/lib/motion";

type Props = { flows: [number, number, number][]; duration: number };
/** drop is how far a coin still has to fall. wait is the pause before it starts. */
type Coin = { t: number; cash: number; pv: number; drop: number; speed: number; wait: number };
type State = { end: number; size: number; pivot: number; angle: number; spin: number; coins: Coin[] };

const H = 296, BEAM = 184, POST = 62, GROUND = BEAM + POST + 4, LEFT = 26;

/** Coins on a beam. Each coin weighs what its payment is worth today, so the beam is level only at the duration. */
export default function CashFlows({ flows, duration }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const beam = useRef<SVGGElement>(null), post = useRef<SVGGElement>(null), row = useRef<SVGGElement>(null);
  const W = useWidth(box, 1100);
  const moving = useMotion();
  const [held, setHeld] = useState<number | null>(null); // where the person is holding the pivot, in years
  const dragging = useRef(false);

  const end = flows[flows.length - 1][0], last = flows[flows.length - 1][1];
  // A coin's area shows its value. One scale fits both the large last coin and a full row of coupons.
  const largest = Math.min(62, Math.max(34, W * 0.1)) / Math.sqrt(last);
  const inRow = flows.length > 1 && flows[0][1] > 0 ? (0.5 * (W - 100)) / flows.length / Math.sqrt(flows[0][1]) : largest;
  const size = Math.min(largest, Math.max(inRow, 24 / Math.sqrt(last)));

  // The last payment comes first in this list, so it keeps its coin when the maturity changes
  const goal: State = {
    end, size, pivot: held ?? duration, angle: 0, spin: 0,
    coins: [...flows].reverse().map(([t, cash, pv]) => ({ t, cash, pv, drop: 0, speed: 0, wait: 0 })),
  };
  goal.angle = tilt(goal, duration);
  const target = useRef(goal), state = useRef(goal), still = useRef(true), opened = useRef(false);

  /** Pixels for a time, leaving room for half of the last coin. */
  function across(s: State, t: number) {
    const right = s.size * Math.sqrt(s.coins[0].cash) + 10;
    return LEFT + ((W - LEFT - right) * t) / s.end;
  }
  /** Balance point minus pivot is the turning force for each dollar on the beam. Zero means level. */
  function tilt(s: State, balance: number) {
    const most = Math.asin(Math.min(0.16, (POST - 14) / W));
    return most * Math.tanh((14 * (balance - s.pivot)) / s.end);
  }
  function draw() {
    const s = state.current, px = across(s, s.pivot);
    beam.current!.setAttribute("transform", `rotate(${(s.angle * 180) / Math.PI} ${px} ${BEAM})`);
    post.current!.setAttribute("transform", `translate(${px},${BEAM})`);
    s.coins.forEach((c, i) => {
      const coin = row.current!.children[i];
      if (!coin) return;
      coin.setAttribute("transform", `translate(${across(s, c.t)},${BEAM - 4 - c.drop})`);
      [c.cash, c.pv].forEach((value, n) => {
        const r = String(s.size * Math.sqrt(value));
        coin.children[n + 1].setAttribute("r", r); coin.children[n + 1].setAttribute("cy", `-${r}`);
      });
    });
  }

  const width = useRef(W);
  useLayoutEffect(() => {
    target.current = goal;
    if (!moving || width.current !== W && still.current) { state.current = goal; still.current = true; }
    else {
      if (!opened.current) {
        // First view: the coins fall in one by one onto a beam held at its middle
        opened.current = true;
        const n = goal.coins.length;
        state.current = { ...goal, pivot: end / 2, coins: goal.coins.map((c, i) => ({ ...c, drop: 330, wait: ((n - 1 - i) / n) * 0.8 })) };
      } else {
        const old = state.current.coins;
        state.current = { ...state.current, coins: goal.coins.map((c, i) => old[i] ?? { ...c, drop: 260, wait: 0 }) };
      }
      still.current = false;
    }
    width.current = W;
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flows, duration, held, W, moving]);

  const latestDraw = useRef(draw), latestTilt = useRef(tilt);
  useLayoutEffect(() => { latestDraw.current = draw; latestTilt.current = tilt; });

  useEffect(() => {
    if (!moving) return;
    return animateWhileVisible(box.current!, (dt) => {
      if (still.current || !dt) return;
      const s = state.current, g = target.current, near = 1 - Math.exp(-9 * dt);
      s.end += (g.end - s.end) * near; s.size += (g.size - s.size) * near;
      let weight = 0, turn = 0, busy = false;
      s.coins.forEach((c, i) => {
        const goalCoin = g.coins[i];
        c.t += (goalCoin.t - c.t) * near; c.cash += (goalCoin.cash - c.cash) * near; c.pv += (goalCoin.pv - c.pv) * near;
        if (c.wait > 0) c.wait -= dt;
        else if (c.drop > 0) { c.speed += 1700 * dt; c.drop = Math.max(0, c.drop - c.speed * dt); }
        if (c.drop > 0) busy = true; else { weight += c.pv; turn += c.pv * c.t; } // only landed coins weigh anything
      });
      const balance = weight ? turn / weight : s.pivot;
      if (dragging.current) s.pivot = g.pivot;
      else if (!busy) s.pivot += (g.pivot - s.pivot) * (1 - Math.exp(-3.4 * dt));
      s.spin += ((latestTilt.current(s, balance) - s.angle) * 70 - s.spin * 5) * dt; // a loose spring, so it rocks before it settles
      s.angle += s.spin * dt;
      const rest = !busy && Math.abs(s.pivot - g.pivot) < 0.0005 * g.end && Math.abs(s.angle - g.angle) < 0.0002 && Math.abs(s.spin) < 0.001 && Math.abs(s.end - g.end) < 0.001;
      if (rest) { state.current = { ...g, coins: g.coins.map((c) => ({ ...c })) }; still.current = true; } // finish on the exact figures
      latestDraw.current();
    });
  }, [moving]);

  const hold = (t: number) => setHeld(Math.round(Math.min(end, Math.max(0, t)) * 100) / 100);
  const fromPointer = (e: React.PointerEvent) => {
    const a = across(goal, 0), b = across(goal, end);
    hold(((e.clientX - box.current!.getBoundingClientRect().left - a) / (b - a)) * end);
  };
  const release = () => { dragging.current = false; setHeld(null); };
  const words = held == null || Math.abs(held - duration) < 0.006
    ? `Level at ${duration.toFixed(2)} years. That is the Macaulay duration.`
    : `Held at ${held.toFixed(2)} years. ${held < duration ? "The later payments weigh more, so it tips to the right." : "The earlier payments weigh more, so it tips to the left."}`;

  const gapYears = [0.25, 0.5, 1, 2, 5].find((s) => end / s <= Math.max(4, W / 90)) ?? 10;
  const years = Array.from({ length: Math.floor(end / gapYears) + 1 }, (_, i) => i * gapYears);
  const faceRadius = size * Math.sqrt(goal.coins[0].pv);

  return (
    <div className="chart cf" ref={box}>
      <svg width={W} height={H} role="group" aria-label={`Cash flows over ${end} years, balancing at a duration of ${duration.toFixed(2)} years`}>
        <path className="cf-ground" d={`M${across(goal, 0)},${GROUND}H${across(goal, end)}`} />
        {years.map((t) => (
          <g key={t}><circle className="cf-tick" cx={across(goal, t)} cy={GROUND} r="3" /><text x={across(goal, t)} y={GROUND + 24} textAnchor="middle">{t === 0 ? "Today" : t}</text></g>
        ))}
        <text x={across(goal, end / 2)} y={H - 4} textAnchor="middle">Years from now</text>
        <g ref={beam} transform={`rotate(${(goal.angle * 180) / Math.PI} ${across(goal, goal.pivot)} ${BEAM})`}>
          <line className="cf-beam" x1={across(goal, 0) - 10} x2={W - 10} y1={BEAM} y2={BEAM} />
          <g ref={row}>
            {goal.coins.map((c, i) => (
              <g key={i} className={i ? "coin" : "coin last"} transform={`translate(${across(goal, c.t)},${BEAM - 4})`}>
                <title>{`${c.t.toFixed(2)} years: pays $${c.cash.toFixed(2)}, worth $${c.pv.toFixed(2)} today`}</title>
                <circle className="paid" r={size * Math.sqrt(c.cash)} cy={-size * Math.sqrt(c.cash)} />
                <circle className="worth" r={size * Math.sqrt(c.pv)} cy={-size * Math.sqrt(c.pv)} />
                {!i && faceRadius > 27 && <text y={-faceRadius + 5} textAnchor="middle">${c.pv.toFixed(faceRadius > 38 ? 2 : 0)}</text>}
              </g>
            ))}
          </g>
        </g>
        <g
          ref={post} className="cf-pivot" transform={`translate(${across(goal, goal.pivot)},${BEAM})`}
          role="slider" tabIndex={0} aria-label="Pivot of the beam, in years" aria-valuemin={0} aria-valuemax={end} aria-valuenow={goal.pivot} aria-valuetext={words}
          onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (dragging.current) fromPointer(e); }}
          onPointerUp={release} onPointerCancel={release} onBlur={release}
          onKeyDown={(e) => {
            const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
            if (move) { e.preventDefault(); hold((held ?? duration) + (move * end) / 40); }
            else if (e.key === "Escape") release();
          }}
        >
          <rect x="-28" y="0" width="56" height={POST + 8} fill="transparent" />
          <path d={`M0,5C5,5 6,9 9,17L25,${POST - 6}C28,${POST + 1} 26,${POST + 4} 20,${POST + 4}H-20C-26,${POST + 4} -28,${POST + 1} -25,${POST - 6}L-9,17C-6,9 -5,5 0,5Z`} />
        </g>
      </svg>
      <p className="cf-words">{words}</p>
    </div>
  );
}
