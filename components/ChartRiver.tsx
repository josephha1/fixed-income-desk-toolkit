"use client";

import { useEffect, useMemo, useRef } from "react";
import type { Candle } from "@/lib/chartMath";
import { FEWEST, type View, widthOf } from "@/lib/chartView";

/** The whole history as one river. The bright frame is the part on the big chart: drag it, or pull its ends. */
export default function ChartRiver({ view, candles, onMove }: { view: View; candles: Candle[]; onMove: () => void }) {
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null);
  const count = candles.length;
  const bank = useMemo(() => {
    const low = Math.min(...candles.map((c) => c.low)), high = Math.max(...candles.map((c) => c.high));
    return "M" + candles.map((c, i) => `${(((i + 0.5) / count) * 1000).toFixed(1)} ${(92 - ((c.close - low) / (high - low || 1)) * 80).toFixed(1)}`).join("L");
  }, [candles, count]);
  const years = useMemo(() => {
    const starts = candles.map((c, i) => ({ year: Number(c.start.slice(0, 4)), i })).filter(({ year, i }) => i && year !== Number(candles[i - 1].start.slice(0, 4)));
    const gap = [1, 2, 5, 10].find((n) => starts.length / n <= 9) ?? 20;
    return starts.filter(({ year }) => year % gap === 0);
  }, [candles]);

  // The frame follows the view without going through React.
  useEffect(() => view.watch(({ from, to }) => {
    if (!frame.current) return;
    const left = Math.max(0, from / count), right = Math.min(1, to / count);
    frame.current.style.left = `${left * 100}%`; frame.current.style.width = `${Math.max(0, right - left) * 100}%`;
  }), [view, count]);

  function grab(e: React.PointerEvent) {
    const river = box.current!, { left, width } = river.getBoundingClientRect();
    const place = (x: number) => ((x - left) / width) * count, near = (18 / width) * count;
    const start = place(e.clientX);
    let span = view.goal();
    const end = Math.min(span.to, count), small = end - span.from < near * 2.5;
    const what = !small && Math.abs(start - span.from) < near ? "from" : !small && Math.abs(start - end) < near ? "to" : "all";
    if (what === "all" && (start < span.from - near || start > end + near)) { // a tap somewhere else goes there
      span = { from: start - widthOf(span) / 2, to: start + widthOf(span) / 2 };
      view.show(span); onMove();
    }
    river.setPointerCapture(e.pointerId);
    const move = (next: PointerEvent) => {
      const by = place(next.clientX) - start;
      if (Math.abs(by) < near / 9) return;
      onMove();
      if (what === "all") view.drag({ from: span.from + by, to: span.to + by });
      else view.drag(what === "from" ? { from: Math.min(end - FEWEST, span.from + by), to: span.to } : { from: span.from, to: Math.max(span.from + FEWEST, end + by) }, 0);
    };
    const stop = () => { river.removeEventListener("pointermove", move); river.removeEventListener("pointerup", stop); river.removeEventListener("pointercancel", stop); view.release(0); };
    river.addEventListener("pointermove", move); river.addEventListener("pointerup", stop); river.addEventListener("pointercancel", stop);
  }

  // The big chart does all of this with the keyboard, so screen readers skip the river.
  return (
    <div className="stream" ref={box} onPointerDown={grab} aria-hidden="true">
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none"><path className="water" d={`${bank}V100H0Z`} /><path className="bank" d={bank} /></svg>
      {years.map(({ year, i }) => <span key={year} style={{ left: `${(i / count) * 100}%` }}>{year}</span>)}
      <div className="frame" ref={frame}><i /><i /></div>
    </div>
  );
}
