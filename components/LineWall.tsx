"use client";

import { formatLevel, type LineId } from "@/lib/candles";
import type { Strip } from "@/lib/chartData";
import { LINES } from "@/lib/chartLines";
import { dayName } from "@/lib/chartMath";
import { sizeText } from "@/lib/chartPaint";
import Reveal from "./Reveal";
import Words from "./Words";

const W = 288, H = 116; // the size of one drawing
const UNIT: Partial<Record<LineId, "bp" | "index">> = { "2s10s": "bp", "5s30s": "bp", spread: "bp", "distress-ig": "index", "distress-hy": "index" };

/** Three years of a line as small candles. Thick strokes are bodies and thin ones are wicks, so each strip is only four paths. */
function draw({ candles }: Strip) {
  const low = Math.min(...candles.map((c) => c[3])), high = Math.max(...candles.map((c) => c[2])), slot = W / candles.length;
  const y = (value: number) => Math.round((4 + (1 - (value - low) / (high - low || 1)) * (H - 8)) * 10) / 10;
  const paths = { up: "", down: "", upWick: "", downWick: "" };
  candles.forEach(([, open, top, bottom, close], i) => {
    const kind = close >= open ? "up" : "down", at = `M${Math.round((i + 0.5) * slot * 10) / 10} `, a = y(Math.max(open, close)), b = Math.max(a + 1.6, y(Math.min(open, close)));
    paths[kind] += `${at}${a}V${Math.round(b * 10) / 10}`;
    paths[`${kind}Wick`] += `${at}${y(top)}V${y(bottom)}`;
  });
  return { ...paths, slot };
}

/** Every line at a glance. Pick one and it becomes the big chart. */
export default function LineWall({ strips, picked, onPick }: { strips: Strip[]; picked: LineId; onPick: (id: LineId) => void }) {
  return (
    <section className="wall">
      <div className="heading">
        <Words>All thirteen, at a glance</Words>
        <p>The last three years of every line, one candle a month. Corporate bonds have one number a month, so there a candle covers a quarter. Pick a line to put it on the big chart.</p>
      </div>
      <Reveal as="ul">
        {strips.map((strip, i) => {
          const info = LINES.find((line) => line.id === strip.id)!, unit = UNIT[strip.id] ?? "percent", { up, down, upWick, downWick, slot } = draw(strip);
          return (
            <li key={strip.id} style={{ "--i": i } as React.CSSProperties}>
              <button aria-pressed={strip.id === picked} onClick={() => onPick(strip.id)}>
                <span>{info.name}</span>
                <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                  <path className="down" d={downWick} /><path className="up" d={upWick} />
                  <path className="down" d={down} strokeWidth={slot * 0.62} /><path className="up" d={up} strokeWidth={slot * 0.62} />
                </svg>
                <b>{formatLevel(strip.year.close, unit)}</b>
                <small>{sizeText(strip.year.open, strip.year.close, unit)} in {strip.year.start.slice(0, 4)}, to {dayName(strip.date, info.each).replace(/,? \d{4}$/, "")}</small>
              </button>
            </li>
          );
        })}
      </Reveal>
    </section>
  );
}
