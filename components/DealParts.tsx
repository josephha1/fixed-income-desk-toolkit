"use client";

// Small parts shared by the deal lab: gliding figures, buttons with a sliding marker, and the lender patterns.
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import Words from "./Words";
import { useGlide } from "@/lib/dealMotion";
import { useMotion } from "@/lib/motion";

type PartProps = { title: string; look?: React.ReactNode; deep?: boolean; side?: React.ReactNode; className?: string; children: React.ReactNode };
/** One result: a large title, one sentence on what to look for, then the picture. A deep one is a dark band that runs off the page. */
export const Part = ({ title, look, deep, side, className = "", children }: PartProps) => (
  <section className={`lab-part ${deep ? "deep" : ""} ${className}`}>
    <div className="title"><Words>{title}</Words>{side}</div>
    {look && <p className="lab-look">{look}</p>}
    {children}
  </section>
);

/** A figure that glides on screen. Screen readers are given only the final number. */
export function Figure({ value, format }: { value: number; format: (v: number) => string }) {
  const [box, [shown]] = useGlide<HTMLSpanElement>([value]);
  const final = format(value);
  return <span ref={box}><span aria-hidden="true">{final === "n/m" ? final : format(shown)}</span><span className="sr">{final}</span></span>;
}

type SegmentedProps = { label: string; options: string[]; value: string; className?: string; disabled?: boolean; onPick: (value: string) => void };
/** A row of buttons. One marker slides to the pressed button. */
export function Segmented({ label, options, value, className = "", disabled, onPick }: SegmentedProps) {
  const box = useRef<HTMLDivElement>(null), marker = useRef<HTMLSpanElement>(null);
  const old = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const motion = useMotion();

  const place = useCallback((slide: boolean) => {
    const on = box.current?.querySelector<HTMLElement>("[aria-pressed=true]"), mark = marker.current;
    if (!on || !mark) return;
    const x = on.offsetLeft, y = on.offsetTop, w = on.offsetWidth, h = on.offsetHeight, o = old.current;
    Object.assign(mark.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    if (slide && o && w && h) {
      mark.animate([{ transform: `translate(${o.x - x}px, ${o.y - y}px) scale(${o.w / w}, ${o.h / h})` }, { transform: "none" }],
        { duration: 420, easing: "cubic-bezier(0.22, 1.2, 0.36, 1)" });
    }
    old.current = { x, y, w, h };
  }, []);

  useLayoutEffect(() => { place(motion); }, [value, motion, place]);
  useEffect(() => {
    const watcher = new ResizeObserver(() => place(false));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, [place]);

  return (
    <div className={`deal-seg ${className}`} role="group" aria-label={label} ref={box}>
      <span className="deal-seg-mark" ref={marker} aria-hidden="true" />
      {options.map((o) => <button key={o} aria-pressed={o === value} disabled={disabled} onClick={() => onPick(o)}>{o}</button>)}
    </div>
  );
}

/** Every layer has its own pattern as well as its own tone, so it can be told apart without color. */
export function Fills() {
  return (
    <svg className="fills" width="0" height="0" aria-hidden="true">
      <defs>
        <pattern id="fill-loan" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#f1f8ec" /></pattern>
        <pattern id="fill-secured" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#6fae92" /><circle cx="4.5" cy="4.5" r="1.7" fill="#06291c" /></pattern>
        <pattern id="fill-unsecured" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#06291c" /><rect width="2.4" height="7" fill="#f1f8ec" /></pattern>
        <pattern id="fill-revolver" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#2f6b52" /><rect width="6" height="1.8" fill="#f1f8ec" /></pattern>
        <pattern id="fill-equity" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#b7e32e" /></pattern>
        <pattern id="fill-unpaid" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#06291c" /><path d="M2 2l5 5M7 2l-5 5" stroke="#fff" strokeWidth="1.4" /></pattern>
        <pattern id="fill-price" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#3f8567" /></pattern>
        <pattern id="fill-fees" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#06291c" /><path d="M0 0h7M0 0v7" stroke="#f1f8ec" strokeWidth="1.8" /></pattern>
        <pattern id="fill-costs" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#06291c" /><rect width="2" height="5" fill="#f1f8ec" /></pattern>
        <pattern id="fill-cash" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#a9c6b6" /></pattern>
      </defs>
    </svg>
  );
}
export const Swatch = ({ fill }: { fill: string }) => (
  <svg className="swatch" width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="8" fill={`url(#fill-${fill})`} /></svg>
);
