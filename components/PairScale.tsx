"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { ScoredBond } from "./Screener";
import { SHAPES } from "./BondScatter";
import { animateWhileVisible, useMotion } from "@/lib/motion";

type Side = { bond: ScoredBond; face: number; x: number; y: number };
type Props = { sides: [Side, Side]; W: number; svg: React.RefObject<SVGSVGElement | null> };
type Look = { angle: number; spin: number; trip: [number, number]; face: [number, number] };

export const SCALE_H = 250;
const BAR = 46, DROP = 104;

/** DV01 of one side in dollars: face value in millions times the DV01 of $1 million. */
export const weight = (bond: ScoredBond, face: number) => face * bond.dv01 * 10_000;

/** The two picked bonds leave their rings on the chart and sit on a scale. It is level when their DV01s match. */
export default function PairScale({ sides, W, svg }: Props) {
  const moving = useMotion();
  const bar = useRef<SVGGElement>(null), pans = useRef<(SVGGElement | null)[]>([]), coins = useRef<(SVGGElement | null)[]>([]);
  const middle = W / 2, arm = Math.min(270, W * 0.29);
  const size = Math.min(40, W * 0.09) / Math.sqrt(Math.max(sides[0].face, sides[1].face)); // a bubble's area shows its face value

  function lean(faces: [number, number]) {
    const a = weight(sides[0].bond, faces[0]), b = weight(sides[1].bond, faces[1]);
    return 0.13 * Math.tanh((5 * (b - a)) / (a + b)); // positive tips the right side down
  }
  const faces: [number, number] = [sides[0].face, sides[1].face];
  const goal: Look = { angle: lean(faces), spin: 0, trip: [1, 1], face: faces };
  const look = useRef<Look>(goal), ids = useRef(["", ""]);

  function draw() {
    const s = look.current;
    bar.current!.setAttribute("transform", `rotate(${(s.angle * 180) / Math.PI} ${middle} ${BAR})`);
    sides.forEach((side, i) => {
      const way = i ? 1 : -1, hx = middle + way * arm * Math.cos(s.angle), hy = BAR + way * arm * Math.sin(s.angle);
      pans.current[i]!.setAttribute("transform", `translate(${hx},${hy})`);
      const r = size * Math.sqrt(s.face[i]), part = 1 - (1 - s.trip[i]) ** 3;
      const x = side.x + (hx - side.x) * part + Math.sin(part * Math.PI * 3) * 14 * (1 - part);
      const y = side.y + (hy + DROP - r - side.y) * part;
      coins.current[i]!.setAttribute("transform", `translate(${x},${y})`);
      coins.current[i]!.firstElementChild!.setAttribute("r", String(r));
    });
  }
  const fresh = useRef({ draw, lean, goal }), still = useRef(true);
  useLayoutEffect(() => {
    fresh.current = { draw, lean, goal };
    if (!moving) look.current = goal;
    else sides.forEach((side, i) => {
      if (ids.current[i] === side.bond.id) return;
      look.current.trip[i] = 0; look.current.face[1] = sides[0].face; // begin with equal face values, then slide to the hedge
    });
    if (moving) ids.current = sides.map((s) => s.bond.id);
    still.current = !moving;
    draw();
  });
  useEffect(() => {
    if (!moving) return;
    return animateWhileVisible(svg.current!, (dt) => {
      if (still.current || !dt) return;
      const s = look.current, { goal: g, lean: tip, draw: paint } = fresh.current, near = 1 - Math.exp(-4 * dt);
      s.trip = s.trip.map((t) => Math.min(1, t + dt / 0.9)) as [number, number];
      const landed = s.trip[0] === 1 && s.trip[1] === 1;
      if (landed) s.face = s.face.map((f, i) => f + (g.face[i] - f) * near) as [number, number];
      s.spin += (((landed ? tip(s.face) : 0) - s.angle) * 60 - s.spin * 5) * dt;
      s.angle += s.spin * dt;
      if (landed && Math.abs(s.angle - g.angle) < 0.0002 && Math.abs(s.spin) < 0.001 && s.face.every((f, i) => Math.abs(f - g.face[i]) < 0.002 * g.face[i])) {
        look.current = { ...g, trip: [1, 1], face: [...g.face] }; still.current = true;
      }
      paint();
    });
  }, [moving, svg]);

  const tray = Math.min(74, W * 0.19);
  return (
    <g className="ps" aria-hidden="true">
      <path className="ps-post" d={`M${middle},${BAR}V${SCALE_H - 34}M${middle - 46},${SCALE_H - 20}Q${middle},${SCALE_H - 48} ${middle + 46},${SCALE_H - 20}Z`} />
      <g ref={bar}><path className="ps-bar" d={`M${middle - arm},${BAR}Q${middle},${BAR - 24} ${middle + arm},${BAR}`} /></g>
      {[0, 1].map((i) => (
        <g key={i} ref={(el) => { pans.current[i] = el; }}>
          <path className="ps-thread" d={`M0,0L${-tray},${DROP}M0,0L${tray},${DROP}`} />
          <path className="ps-pan" d={`M${-tray - 6},${DROP}H${tray + 6}Q${tray * 0.6},${DROP + 26} 0,${DROP + 26}T${-tray - 6},${DROP}Z`} />
        </g>
      ))}
      <circle className="ps-pin" cx={middle} cy={BAR - 8} r="7" />
      {sides.map((side, i) => (
        <g key={i} className={`bub ${side.bond.flag}`} ref={(el) => { coins.current[i] = el; }}>
          <circle className="body" r="20" /><path d={SHAPES[side.bond.flag]} />
        </g>
      ))}
    </g>
  );
}
