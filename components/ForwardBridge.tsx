"use client";

import { useMemo, useRef, useState } from "react";
import type { Scales } from "./LineChart";
import { mixList, useGlide } from "@/lib/glide";
import { formatYield } from "@/lib/format";

type Props = {
  scales: Scales;
  zero: [number, number][];
  start: number; end: number;
  forward: number;
  disabled: boolean;
  onMove: (start: number, end: number) => void;
};

const LAST_YEAR = 30;

/** Two beads on the zero curve, and a deck between them drawn at the height of the implied forward rate. */
export default function ForwardBridge({ scales: { x, y, xAt, bottom, hideReading }, zero, start, end, forward, disabled, onMove }: Props) {
  const box = useRef<SVGGElement>(null);
  const [held, setHeld] = useState<"start" | "end" | null>(null);
  const target = useMemo(() => [start, end, forward], [start, end, forward]);
  const [a, b, deck] = useGlide<(number | null)[]>(target, mixList, box, { ms: 320 }) as number[];

  // Beads ride on the zero curve. The curve begins at six months, so a start of today sits on its first point.
  const zeroAt = (t: number) => {
    const i = zero.findIndex((p) => p[0] >= t);
    if (i <= 0) return zero[i < 0 ? zero.length - 1 : 0][1];
    const [t0, z0] = zero[i - 1], [t1, z1] = zero[i];
    return z0 + ((z1 - z0) * (t - t0)) / (t1 - t0);
  };
  const ax = x(Math.max(zero[0][0], a)), bx = x(b), ay = y(zeroAt(a)), by = y(zeroAt(b)), dy = y(deck);
  const bend = (from: number) => Math.min(12, Math.abs(from - dy), (bx - ax) / 2) * Math.sign(from - dy);
  const ra = bend(ay), rb = bend(by), wa = Math.abs(ra), wb = Math.abs(rb);

  function drag(e: React.PointerEvent<SVGGElement>, end_: "start" | "end") {
    if (held !== end_) return;
    e.stopPropagation(); // no tooltip while a bead is moving
    const year = Math.round(xAt(e.clientX, e.currentTarget.ownerSVGElement!));
    const [s, f] = end_ === "start" ? [Math.min(end - 1, Math.max(0, year)), end] : [start, Math.max(start + 1, Math.min(LAST_YEAR, year))];
    if (s !== start || f !== end) onMove(s, f);
  }
  const bead = (name: "start" | "end", px: number, py: number) => (
    <g
      className={`rider${held === name ? " held" : ""}${disabled ? " off" : ""}`} style={{ transform: `translate(${px}px, ${py}px)` }}
      onPointerDown={(e) => {
        if (disabled) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        hideReading(); // the tooltip would sit on top of the bridge
        setHeld(name);
      }}
      onMouseDown={(e) => e.preventDefault()} // keeps the focus ring off the chart
      onPointerMove={(e) => drag(e, name)}
      onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)} onLostPointerCapture={() => setHeld(null)}
    >
      <circle r="22" className="reach" />
      <circle r="10" className="bead" />
    </g>
  );
  const label = `${start}y${end - start}y forward ${formatYield(forward)}`;
  const half = label.length * 3.9;

  return (
    <g ref={box} aria-hidden="true" className="forward-bridge">
      <path d={`M${ax},${ay}V${bottom}M${bx},${by}V${bottom}`} className="marker" />
      <path d={`M${ax},${ay}V${dy + ra}Q${ax},${dy} ${ax + wa},${dy}H${bx - wb}Q${bx},${dy} ${bx},${dy + rb}V${by}`} className="deck-edge" />
      <path d={`M${ax},${ay}V${dy + ra}Q${ax},${dy} ${ax + wa},${dy}H${bx - wb}Q${bx},${dy} ${bx},${dy + rb}V${by}`} className="deck" />
      <text x={Math.max(62 + half, Math.min(x(LAST_YEAR) - half, (ax + bx) / 2))} y={Math.max(16, dy - 14)} textAnchor="middle" className="deck-label">{label}</text>
      {bead("start", ax, ay)}
      {bead("end", bx, by)}
    </g>
  );
}
