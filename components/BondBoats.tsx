"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useWidth } from "@/lib/chart";
import { signed } from "@/lib/money";
import { animateWhileVisible, useMotion } from "@/lib/motion";
import type { Returns } from "@/lib/projections";

const LEFT = 46, TOP = 14, BOTTOM = 46;
const SCALES = [10, 20, 40, 60, 100];
const gain = (v: number) => `${signed(v, 2)}%`;
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Boat = { at: number; speed: number };

/** Each bond is a boat. The deck sits at its total return, and the waterline is zero. */
export default function BondBoats({ returns }: { returns: Returns }) {
  const box = useRef<HTMLDivElement>(null), art = useRef<SVGSVGElement>(null);
  const W = useWidth(box, 520), motion = useMotion(), H = W < 480 ? 300 : 360;
  const moving = useRef<Boat[]>([]);

  const bonds = returns.bonds.map((b) => {
    const years = parseInt(b.name, 10);
    return { ...b, years, corporate: b.name.includes("corporate") };
  });
  const widest = Math.max(returns.cash, ...bonds.map((b) => Math.abs(b.total)));
  const limit = SCALES.find((s) => s >= widest * 1.15) ?? Math.ceil(widest / 50) * 60;
  const zero = TOP + (H - TOP - BOTTOM) / 2;
  const y = (v: number) => zero - (v / limit) * ((H - TOP - BOTTOM) / 2);
  const slot = (W - LEFT) / bonds.length, size = Math.min(1, slot / 74);
  const targets = bonds.map((b) => y(b.total));
  const aim = targets.map((t) => t.toFixed(2)).join();

  const place = (i: number, at: number, tilt: number) => {
    const boat = art.current?.querySelectorAll("g.boat")[i];
    boat?.setAttribute("transform", `translate(${LEFT + slot * (i + 0.5)} ${at.toFixed(2)})`);
    boat?.querySelector(".hull")?.setAttribute("transform", `rotate(${tilt.toFixed(2)})`);
    boat?.querySelector(".rope")?.setAttribute("y2", (zero - at).toFixed(2));
  };

  // React has just drawn every boat at its new place. Put it back where it was, then let it travel there.
  useBeforePaint(() => {
    const goals = aim.split(",").map(Number);
    if (!motion || moving.current.length !== goals.length || !art.current) {
      moving.current = goals.map((at) => ({ at, speed: 0 }));
      goals.forEach((at, i) => place(i, at, 0));
      return;
    }
    moving.current.forEach((boat, i) => place(i, boat.at, 0));
    const stop = animateWhileVisible(art.current, (dt) => {
      let still = true;
      moving.current.forEach((boat, i) => {
        // A spring. Longer bonds are heavier, so they answer more slowly and roll for longer.
        const weight = 1 + bonds[i].years / 12;
        boat.speed += (((goals[i] - boat.at) * 130) / weight - (boat.speed * 13) / Math.sqrt(weight)) * dt;
        boat.at += boat.speed * dt;
        const done = Math.abs(goals[i] - boat.at) < 0.15 && Math.abs(boat.speed) < 1.5;
        if (done) { boat.at = goals[i]; boat.speed = 0; } else still = false;
        place(i, boat.at, Math.max(-14, Math.min(14, boat.speed / 14)));
      });
      if (still && dt) stop();
    });
    return stop;
    // The rest follows from these
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aim, motion, W]);

  const best = bonds.reduce((a, b) => (b.total > a.total ? b : a)), worst = bonds.reduce((a, b) => (b.total < a.total ? b : a));
  const wave = "M0,0" + "q10,-5 20,0t20,0".repeat(Math.ceil(W / 40) + 2);

  return (
    <div className="chart boats" ref={box}>
      <svg ref={art} width={W} height={H} role="img" aria-label={`Total returns. ${bonds.map((b) => `${b.name} ${gain(b.total)}`).join(", ")}. Treasury bills ${gain(returns.cash)}.`}>
        <pattern id="hull-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" fill="#06291c" /><rect width="1.6" height="5" fill="#fff" />
        </pattern>
        <clipPath id="sea"><rect x={LEFT} y={zero} width={W - LEFT} height={H - BOTTOM - zero} rx="4" /></clipPath>
        <g clipPath="url(#sea)">
          <rect className="sea" x={LEFT} y={zero} width={W - LEFT} height={H - BOTTOM - zero} />
          {[16, 38, 66, 100, 138].map((depth, i) => (
            <g key={depth} transform={`translate(${LEFT - 40} ${zero + depth})`}><path className="ripple" d={wave} style={{ animationDuration: `${5 + i * 2}s`, opacity: 0.9 - i * 0.16 }} /></g>
          ))}
        </g>
        {[1, 0.5, 0, -0.5, -1].map((share) => (
          <g key={share}>
            <line className={share ? "gridline" : "zero"} x1={LEFT} x2={W} y1={y(share * limit)} y2={y(share * limit)} />
            <text x={LEFT - 8} y={y(share * limit) + 4} textAnchor="end">{signed(share * limit)}%</text>
          </g>
        ))}
        <line className="bills" x1={LEFT} x2={W} y1={y(returns.cash)} y2={y(returns.cash)} />
        {bonds.map((b, i) => {
          const w = (10 + Math.sqrt(b.years) * 4) * size, deep = w * 0.55, mast = w * 1.15;
          return (
            <g key={b.name} className={`boat${b.total < 0 ? " loss" : ""}`} transform={`translate(${LEFT + slot * (i + 0.5)} ${targets[i]})`}>
              <line className="rope" y2={zero - targets[i]} />
              <g className="hull">
                <path className="sail" d={b.corporate ? `M2,-3V${-mast}H${w * 0.75}V${-mast * 0.45}H2Z` : `M2,-3V${-mast}Q${w * 0.9},${-mast * 0.5} ${w * 0.75},-3Z`} />
                <path className="wood" d={`M${-w},0H${w}Q${w * 0.8},${deep} ${w * 0.3},${deep}H${-w * 0.4}Q${-w * 0.8},${deep} ${-w},0Z`} />
              </g>
              <text y={-mast - 8} textAnchor="middle" className="value">{gain(b.total)}</text>
            </g>
          );
        })}
        {bonds.map((b, i) => (
          <text key={b.name} x={LEFT + slot * (i + 0.5)} y={H - 26} textAnchor="middle">
            {b.years}Y<tspan x={LEFT + slot * (i + 0.5)} dy="16">{b.corporate ? "Corp" : "Tsy"}</tspan>
          </text>
        ))}
      </svg>
      <p className="readout" aria-live="polite">
        Best: {best.name}, {gain(best.total)}. Worst: {worst.name}, {gain(worst.total)}.
      </p>
    </div>
  );
}
