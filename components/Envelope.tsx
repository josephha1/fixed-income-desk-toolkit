"use client";

import { useRef } from "react";
import Logo from "./Logo";
import { useGlide } from "@/lib/glide";
import { SITE } from "@/lib/site";

const OPEN = 60; // where the candle on the stamp opens, in the drawing
const between = (a: number, b: number, t: number) => a + (b - a) * t;

// The edge of a stamp: small bites all around
const W = 100, H = 122, BITE = 4.5;
const bites = (count: number, step: string) => Array.from({ length: count }, () => step).join("");
const EDGE = `M5 5${bites(10, `a${BITE} ${BITE} 0 0 0 9 0`)}${bites(12, `a${BITE} ${BITE} 0 0 0 0 9.33`)}${bites(10, `a${BITE} ${BITE} 0 0 0 -9 0`)}${bites(12, `a${BITE} ${BITE} 0 0 0 0 -9.33`)}Z`;

type Props = {
  /** How far the candle on the stamp closes from where it opened, from -1 to 1. */
  level: number;
  /** A filled candle: the number rose. */
  filled: boolean;
  /** The two short lines inside the postmark. Without them the stamp is not used yet. */
  mark?: [string, string] | null;
  children: React.ReactNode;
};

/** The front of a letter: who sends it, a stamp with a candle that moves, and room for the address. The stamp is decoration, so it is hidden from screen readers. */
export default function Envelope({ level, filled, mark, children }: Props) {
  const stamp = useRef<SVGSVGElement>(null);
  const close = OPEN - 32 * useGlide(level, between, stamp, { ms: 420 });
  const top = Math.min(OPEN, close), tall = Math.max(5, Math.abs(OPEN - close));
  return (
    <div className="envelope">
      <p className="envelope-from"><Logo size={26} /> {SITE.siteName}</p>
      <svg ref={stamp} className="stamp" viewBox={`-74 0 ${W + 74} ${H}`} aria-hidden="true">
        <path className="stamp-paper" d={EDGE} />
        <rect className="stamp-frame" x="13" y="13" width="74" height="96" rx="9" />
        <g className={filled ? "stamp-candle filled" : "stamp-candle"}>
          <path d={`M50 ${top - 7}V${top}M50 ${top + tall}V${top + tall + 7}`} />
          <rect x="39" y={top} width="22" height={tall} rx={Math.min(7, tall / 2)} />
        </g>
        <text x="50" y="102" textAnchor="middle">7:30</text>
        {mark && (
          <g className="postmark">
            <circle cx="-29" cy="61" r="42" /><circle cx="-29" cy="61" r="36" />
            <text x="-29" y="58" textAnchor="middle">{mark[0]}</text><text x="-29" y="76" textAnchor="middle">{mark[1]}</text>
            {[37, 49, 61, 73, 85].map((y) => <path key={y} d={`M${y === 61 ? 17 : 13} ${y}q8 -7 16 0t16 0t16 0t16 0t16 0`} />)}
          </g>
        )}
      </svg>
      <div className="envelope-to">{children}</div>
    </div>
  );
}
