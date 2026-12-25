"use client";

import { useRef, useState } from "react";
import { formatLevel } from "@/lib/candles";
import type { Candle } from "@/lib/chartMath";
import { sizeText } from "@/lib/chartPaint";
import { formatDate } from "@/lib/format";
import { useGlide } from "@/lib/glide";
import Words from "./Words";

type Part = "open" | "high" | "low" | "close" | "body" | "wick";
const mix = (a: number[], b: number[], t: number) => b.map((to, i) => a[i] + (to - a[i]) * t);

/** One large real candle. Its parts light up as you point at, focus on or tap the words. */
export default function CandleLesson({ lesson }: { lesson: { rose: Candle; fell: Candle } }) {
  const [which, setWhich] = useState<"rose" | "fell">("rose"), [lit, setLit] = useState<Part | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const candle = lesson[which], level = (value: number) => formatLevel(value, "percent");
  const goal = ([candle.open, candle.high, candle.low, candle.close]).map((value) => 372 - ((value - candle.low) / (candle.high - candle.low)) * 324);
  const [open, high, low, close] = useGlide(goal, mix, box, { ms: 600 });
  const top = Math.min(open, close), size = Math.max(3, Math.abs(open - close));
  const words: { part: Part; name: string; about: string }[] = [
    { part: "open", name: "Open", about: `${level(candle.open)}. Where the line stood before the week began: the last number of the week before.` },
    { part: "close", name: "Close", about: `${level(candle.close)}. The last number of the week.` },
    { part: "body", name: "Body", about: `The thick part, from the open to the close. Its height is the change over the week: ${sizeText(candle.open, candle.close, "percent")}. One bp, or basis point, is 0.01%.` },
    { part: "high", name: "High", about: `${level(candle.high)}. The highest daily number. The thin line reaches up to it.` },
    { part: "low", name: "Low", about: `${level(candle.low)}. The lowest daily number. The thin line reaches down to it.` },
    { part: "wick", name: "Wick", about: "The thin line. It shows how far the line went during the week before it came back." },
  ];
  // The label of each edge. The open and the close swap sides when the line falls.
  const edges = [{ part: "open", at: open, value: candle.open }, { part: "close", at: close, value: candle.close }, { part: "high", at: high, value: candle.high }, { part: "low", at: low, value: candle.low }] as const;

  // Two labels on the same side keep their distance. Their lines still start at the true place.
  const NEED = 52, floor = 392;
  const lowLabel = Math.min(floor, Math.max(low, open + NEED)), openLabel = Math.min(open, lowLabel - NEED), closeLabel = Math.max(close, high + NEED);
  const label = { open: openLabel, low: lowLabel, high, close: closeLabel };

  return (
    <section className="lesson" id="read">
      <div className="heading">
        <Words>How to read a candle</Words>
        <p>Point at a word, or tap it, and its part lights up. This is a real week of the 10-year Treasury yield.</p>
      </div>
      <div className="pebble" ref={box} data-lit={lit ?? undefined}>
        <svg viewBox="0 0 420 420" role="img" aria-label={`A candle for the week to ${formatDate(candle.end)}. Open ${level(candle.open)}, high ${level(candle.high)}, low ${level(candle.low)}, close ${level(candle.close)}.`}>
          <g className={which}>
            <line data-part="wick high low" className="stem" x1="210" x2="210" y1={high} y2={low} />
            <rect data-part="body open close" x="150" y={top} width="120" height={size} rx={Math.min(26, size / 2)} />
          </g>
          {edges.map(({ part, at, value }) => {
            const left = part === "open" || part === "low", from = part === "open" || part === "close" ? 60 : 0;
            return (
              <g key={part} data-part={part} className="edge">
                <path d={`M${left ? 210 - from : 210 + from} ${at}H${left ? 120 : 300}L${left ? 96 : 324} ${label[part]}`} />
                <text x={left ? 88 : 332} y={label[part] - 3} textAnchor={left ? "end" : "start"}>{part[0].toUpperCase() + part.slice(1)}<tspan x={left ? 88 : 332} dy="1.15em">{level(value)}</tspan></text>
              </g>
            );
          })}
        </svg>
        <p>Week to {formatDate(candle.end)}</p>
      </div>
      <div className="words">
        <div className="pick" role="group" aria-label="Which week"><span>Which week</span>
          <button aria-pressed={which === "rose"} onClick={() => setWhich("rose")}>The yield rose</button>
          <button aria-pressed={which === "fell"} onClick={() => setWhich("fell")}>The yield fell</button>
        </div>
        <ul>{words.map(({ part, name, about }) => (
          <li key={part}><button aria-pressed={lit === part} onPointerEnter={() => setLit(part)} onPointerLeave={(e) => e.pointerType === "mouse" && setLit(null)} onFocus={() => setLit(part)} onBlur={() => setLit(null)} onClick={() => setLit(part)}><strong>{name}</strong><span>{about}</span></button></li>
        ))}</ul>
        <p>{which === "rose" ? "Lime and filled: the close is above the open, so the yield rose." : "White and hollow: the close is below the open, so the yield fell."} A rising yield means a falling bond price, and the other way round. A candle sums up what happened. It does not say what happens next.</p>
      </div>
    </section>
  );
}
