import { useRef } from "react";
import { useGlide } from "@/lib/glide";

const TOP = 112, FOOT = 352; // where a full candle begins and ends in the drawing
const between = (a: number, b: number, t: number) => a + (b - a) * t;

type Props = {
  /** How much of the candle is there, from 0 to 1. */
  share: number;
  /** What the lines beside it say, from the top to the foot. */
  levels: string[];
  lit: boolean;
  /** The flame has just gone out. */
  smoking: boolean;
};

/** The candle of the interview. It burns down as a clock, then grows back with every point. The same numbers are written beside it, so this is hidden from screen readers. */
export default function BurningCandle({ share, levels, lit, smoking }: Props) {
  const box = useRef<SVGSVGElement>(null), tall = Math.max(6, (FOOT - TOP) * useGlide(share, between, box));
  return (
    <svg ref={box} className={`burning${lit ? " lit" : ""}${smoking ? " smoking" : ""}`} viewBox="0 0 220 392" aria-hidden="true">
      <defs><radialGradient id="glow"><stop offset="0" stopColor="#fff" stopOpacity="0.42" /><stop offset="0.35" stopColor="#d8f58a" stopOpacity="0.16" /><stop offset="1" stopColor="#d8f58a" stopOpacity="0" /></radialGradient></defs>
      {levels.map((text, i) => {
        const y = between(TOP, FOOT, i / (levels.length - 1));
        return <g key={text}><path className="level" d={`M56 ${y}H218`} /><text x="0" y={y + 6}>{text}</text></g>;
      })}
      <rect className="burned" x="92" y={TOP} width="90" height={FOOT - TOP} rx="22" />
      <path className="wick" d={`M137 ${FOOT}V388`} />
      <rect className="body" x="92" y={FOOT - tall} width="90" height={tall} rx={Math.min(22, tall / 2)} />
      <g transform={`translate(137 ${FOOT - tall})`}>
        <circle className="glow" cy="-46" r="104" fill="url(#glow)" />
        <path className="wick" d="M0 0V-24" />
        <path className="smoke" pathLength={1} d="M0 -28C-16 -44 14 -56 2 -74S-10 -96 4 -110" />
        <g className="flame"><path d="M0 -92C20 -66 25 -54 25 -42A25 25 0 0 1 -25 -42C-25 -58 -8 -66 0 -92Z" /><path d="M0 -62C9 -50 13 -44 13 -36A13 13 0 0 1 -13 -36C-13 -45 -4 -50 0 -62Z" /></g>
      </g>
    </svg>
  );
}
