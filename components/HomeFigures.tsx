"use client";

import { memo, useState } from "react";
import Reveal from "./Reveal";
import { Bars, scale } from "./StoryPictures";
import { formatYield } from "@/lib/format";
import type { Bar, Figure } from "@/lib/home";
import { longDate } from "@/lib/stories";

/** Four headline figures. Each pebble holds half a year of weekly candles, and any week can be read. */
export default function HomeFigures({ figures }: { figures: Figure[] }) {
  return <Reveal className="pods">{figures.map((f) => <Pod key={f.name} {...f} />)}</Reveal>;
}

// The candles never change, so picking a week does not draw them again
const Drawing = memo(function Drawing({ bars, low, high }: { bars: Bar[]; low: number; high: number }) {
  return <svg aria-hidden="true"><Bars bars={bars} y={scale(low, high, 5, 95)} /></svg>;
});

function Pod({ name, about, unit, bars }: Figure) {
  const last = bars.length - 1, [at, setAt] = useState(last);
  const show = (value: number) => (unit === "bp" ? `${Math.round(value * 10) / 10}\u00a0bp` : formatYield(value)); // a space that never breaks a line
  const low = Math.min(...bars.map((b) => b[3])), high = Math.max(...bars.map((b) => b[2]));

  const [end, open, top, bottom, close] = bars[at];
  const moved = Math.round((close - open) * (unit === "bp" ? 1 : 100) * 10) / 10; // in basis points
  const change = moved > 0 ? `up ${moved} bp` : moved < 0 ? `down ${-moved} bp` : "unchanged";
  const words = `The week to ${longDate(end)} opened at ${show(open)} and closed at ${show(close)}, ${change}. The high was ${show(top)} and the low ${show(bottom)}.`;

  return (
    <div className="pod">
      <h3>{name}</h3>
      <p>{about}</p>
      <b>{show(close)}</b>
      {/* The chart is a slider: point at it, drag it, or use the arrow keys */}
      <div className="trade">
        <i className="lane" style={{ width: `${100 / bars.length}%`, transform: `translateX(${at * 100}%)` }} />
        <Drawing bars={bars} low={low} high={high} />
        <input
          type="range" min={0} max={last} value={at} aria-label={`${name}, pick one of the last ${bars.length} weeks`} aria-valuetext={words}
          onChange={(e) => setAt(Number(e.target.value))}
          onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(last, Math.floor(((e.clientX - r.left) / r.width) * bars.length)))); }}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(last); }} // a finger that lifts keeps its week
          onBlur={() => setAt(last)}
        />
      </div>
      <p className="read">{words}</p>
      <small>{bars.length} weeks, between {show(low)} and {show(high)}</small>
    </div>
  );
}
