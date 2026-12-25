"use client";

import { memo, useLayoutEffect, useMemo, useRef } from "react";
import { formatDate, formatYield } from "@/lib/format";
import { RECESSIONS } from "@/lib/recessions";
import { positionOf, type Travel } from "@/lib/travel";
import type { Week } from "@/lib/types";

export type Moment = { date: string; name: string; story: string };
type Props = { weeks: Week[]; travel: Travel; moments: (Moment & { i: number })[] };

const STEP = 5;   // pixels per week
const TALL = 236; // height of the river bed
const REACH = 9;  // weeks before a stone notices the boat

/** The middle of the river. The bends are only decoration. */
const bend = (i: number) => 112 + 22 * Math.sin(i / 21) + 11 * Math.sin(i / 9.3 + 1);
const month = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
/** Half the width of the river. This one is data: a higher 10-year yield makes it wider. */
const half = (tenYear: number) => 7 + tenYear * 8.5;

/** Twenty years as a river you can drag and throw. The range input beside it does the same job for the keyboard. */
export default memo(function River({ weeks, travel, moments }: Props) {
  const box = useRef<HTMLDivElement>(null), bed = useRef<HTMLDivElement>(null);
  const boat = useRef<HTMLDivElement>(null), wake = useRef<HTMLDivElement>(null);
  const date = useRef<HTMLElement>(null), tenYear = useRef<HTMLElement>(null);
  const last = weeks.length - 1;

  useLayoutEffect(() => {
    const stones = [...bed.current!.querySelectorAll<HTMLElement>(".stone")];
    const off = travel.watch((at, speed) => {
      const near = Math.round(at), slope = (bend(at + 1) - bend(at - 1)) / (2 * STEP);
      bed.current!.style.transform = `translate3d(${(-at * STEP).toFixed(2)}px, 0, 0)`;
      const fast = Math.min(1, Math.abs(speed) / 160), turn = speed < 0 ? Math.PI : 0;
      boat.current!.style.transform = `translate(-50%, -50%) translateY(${bend(at).toFixed(2)}px) rotate(${(Math.atan(slope) + turn).toFixed(3)}rad) scale(${(1 + fast * 0.35).toFixed(3)}, ${(1 - fast * 0.15).toFixed(3)})`;
      wake.current!.style.opacity = fast.toFixed(2);
      stones.forEach((stone, n) => stone.classList.toggle("lit", Math.abs(moments[n].i - at) < REACH));
      date.current!.textContent = formatDate(weeks[near].date);
      tenYear.current!.textContent = formatYield(weeks[near].yields["10Y"]);
    });

    // Drag, throw, or tap a place to go there
    const element = box.current!;
    let held = false, moved = false, startX = 0, startAt = 0, at = 0, lastX = 0, lastTime = 0, speed = 0;
    const unwatch = travel.watch((p) => { at = p; });
    const down = (e: PointerEvent) => {
      if (e.button) return;
      held = true; moved = false; speed = 0;
      startX = lastX = e.clientX; startAt = at; lastTime = e.timeStamp;
      // A finger may only be scrolling past, so it does not stop play until it moves sideways
      if (e.pointerType === "mouse" || !travel.isPlaying()) travel.hold();
    };
    const move = (e: PointerEvent) => {
      if (!held) return;
      if (!moved && Math.abs(e.clientX - startX) < 5) return;
      if (!moved) {
        moved = true; element.setPointerCapture(e.pointerId); travel.hold();
        startX = lastX = e.clientX; startAt = at; lastTime = e.timeStamp;
        return;
      }
      const dt = Math.max(4, e.timeStamp - lastTime) / 1000;
      speed = speed * 0.6 + ((lastX - e.clientX) / STEP / dt) * 0.4;
      lastX = e.clientX; lastTime = e.timeStamp;
      travel.drag(startAt + (startX - e.clientX) / STEP);
    };
    const up = (e: PointerEvent) => {
      if (!held) return;
      held = false;
      if (e.type === "pointercancel") { if (!travel.isPlaying()) travel.release(0); return; } // the finger is scrolling the page instead
      if (moved) return travel.release(e.timeStamp - lastTime > 80 ? 0 : Math.max(-700, Math.min(700, speed)));
      const middle = element.getBoundingClientRect().left + element.clientWidth / 2;
      const tapped = startAt + (e.clientX - middle) / STEP;
      const stone = moments.find((m) => Math.abs(m.i - tapped) < 6);
      travel.glideTo(stone ? stone.i : tapped, 0.25);
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    return () => {
      off(); unwatch();
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    };
  }, [travel, weeks, moments]);

  const water = useMemo(() => {
    const width = last * STEP;
    const marks = Array.from({ length: Math.floor(last / 3) + 1 }, (_, n) => n * 3).concat(last);
    const edge = (list: number[], side: number) =>
      list.map((i) => `${i * STEP},${(bend(i) + side * half(weeks[i].yields["10Y"]!)).toFixed(1)}`);
    const shape = (list: number[]) => `M${edge(list, -1).join("L")}L${edge(list, 1).reverse().join("L")}Z`;
    const years = Array.from({ length: Number(weeks[last].date.slice(0, 4)) - 2006 }, (_, n) => 2007 + n);
    const slumps = RECESSIONS.filter(([from]) => from >= weeks[0].date).map(([from, to]) => {
      const a = positionOf(weeks, from), b = positionOf(weeks, to);
      const crest = Math.min(...marks.filter((i) => i >= a - 3 && i < a + 52).map((i) => bend(i) - half(weeks[i].yields["10Y"]!)));
      return { from, to, a, crest, d: shape([a, ...marks.filter((i) => i > a && i < b), b].map(Math.round)) };
    });
    return (
      <svg width={width} height={TALL} aria-hidden="true">
        <defs>
          <pattern id="slump" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" className="slump-back" /><line x1="1" x2="1" y2="7" className="slump-line" />
          </pattern>
        </defs>
        <path className="water" d={shape(marks)} />
        {slumps.map((s) => <path key={s.from} d={s.d} fill="url(#slump)" />)}
        {/* Engraved lines that follow the current */}
        {[-0.72, -0.36, 0, 0.36, 0.72].map((side) => <path key={side} className="current" d={`M${edge(marks, side).join("L")}`} />)}
        <path className="bank" d={shape(marks)} />
        {slumps.map((s) => <text key={s.from} className="slump-name" x={s.a * STEP} y={s.crest - 10}>Recession, {month(s.from)} to {month(s.to)}</text>)}
        {years.map((year) => {
          const i = positionOf(weeks, `${year}-01-01`);
          return (
            <g key={year}>
              <line className="year-tick" x1={i * STEP} x2={i * STEP} y1={bend(i) + half(weeks[Math.round(i)].yields["10Y"]!) + 8} y2={TALL - 30} />
              <text x={i * STEP} y={TALL - 14} textAnchor="middle">{year}</text>
            </g>
          );
        })}
        <text x={-14} y={bend(0) + 4} textAnchor="end">Data starts</text>
        <text x={width + 14} y={bend(last) + 4}>Latest close</text>
      </svg>
    );
  }, [weeks, last]);

  return (
    <>
      <p className="passing"><b ref={date} /> <span>10Y <b ref={tenYear} /></span></p>
      <div className="river" ref={box} aria-hidden="true">
        <div className="bed" ref={bed} style={{ width: last * STEP, height: TALL }}>
          {water}
          {moments.map((m, n) => (
            <div key={m.date} className="stone" style={{ left: m.i * STEP, top: bend(m.i) + (n % 2 ? 40 : -40) }}>
              <i /><span>{m.name}</span>
            </div>
          ))}
        </div>
        <div className="boat" ref={boat}><div ref={wake} /><svg width="46" height="24" viewBox="0 0 46 24"><path d="M2 5Q22-2 44 12Q22 26 2 19Q7 12 2 5Z" /><circle cx="19" cy="12" r="3.5" /></svg></div>
      </div>
    </>
  );
});
