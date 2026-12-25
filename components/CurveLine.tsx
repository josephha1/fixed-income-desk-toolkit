"use client";

import { useEffect, useRef } from "react";
import { animateWhileVisible, useMotion } from "@/lib/motion";
import { river } from "@/lib/river";

export type Point = { label: string; value: number };
const STEPS = 12; // short pieces between two maturities, so the line bends softly

/** The Treasury curve turned on its side, with a stop for each maturity. It is drawn as far down as you have scrolled. */
export default function CurveLine({ curve }: { curve: Point[] }) {
  const box = useRef<HTMLDivElement>(null), moving = useMotion();
  const across = river(curve.map((p) => p.value)), count = (curve.length - 1) * STEPS;
  const path = "M" + Array.from({ length: count + 1 }, (_, i) => { const down = (i / count) * 100; return `${across(down).toFixed(2)} ${down.toFixed(2)}`; }).join("L");

  useEffect(() => {
    if (!moving) return; // the page starts with the whole line
    const el = box.current!, flow = el.querySelector<HTMLElement>(".flow")!, line = flow.firstElementChild as SVGElement;
    const tip = el.querySelector<HTMLElement>(".tip")!, stops = [...el.querySelectorAll<HTMLElement>(".stop")];
    let drawn = -1;
    const draw = (to: number) => {
      drawn = to;
      // A window slides down over a line that stands still. Moving two layers is lighter than drawing the line again.
      flow.style.transform = `translateY(${to - 100}%)`;
      line.style.transform = `translateY(${100 - to}%)`;
      tip.style.transform = `translate(${(across(to) / 100) * el.clientWidth}px, ${(to / 100) * el.clientHeight}px)`;
      stops.forEach((stop, i) => stop.classList.toggle("reached", (i / (stops.length - 1)) * 100 <= to + 0.1));
    };
    draw(0);
    const stop = animateWhileVisible(el, (dt) => {
      const { top, height } = el.getBoundingClientRect();
      const goal = Math.max(0, Math.min(100, ((innerHeight * 0.72 - top) / height) * 100));
      if (Math.abs(goal - drawn) > 0.02) draw(drawn + (goal - drawn) * (1 - Math.exp(-7 * dt)));
    });
    return () => { stop(); draw(100); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the curve never changes while the page is open
  }, [moving]);

  const line = <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d={path} /></svg>;
  return (
    <div className="water" ref={box} aria-hidden="true">
      <div className="bed">{line}</div>
      <div className="flow">{line}</div>
      <i className="tip" style={{ left: 0, top: 0 }} />
      {curve.map((p, i) => {
        const down = (i / (curve.length - 1)) * 100;
        return <span key={p.label} className="stop reached" style={{ left: `${across(down)}%`, top: `${down}%` }}>{p.label}<em>{p.value.toFixed(2)}%</em></span>;
      })}
    </div>
  );
}
