"use client";

import { useEffect, useRef, useState } from "react";
import RingLink, { Ring } from "./RingLink";
import { words } from "./Words";
import { animateWhileVisible, useMotion, useReveal } from "@/lib/motion";

export type Slide = {
  /** One or two words for its dot. */
  topic: string;
  label: string; title: string; text: string; href: string; link: string;
  /** How to read the picture. */
  how: string;
  picture: React.ReactNode;
};

const STAY = 7; // seconds
const SWIPE = 48; // pixels a finger must travel sideways

/** A full-screen slide show. It follows the "tabbed carousel" pattern of the W3C's ARIA guide: the dots are tabs. */
export default function Stories({ slides }: { slides: Slide[] }) {
  const box = useRef<HTMLElement>(null), ring = useRef<SVGCircleElement>(null), dots = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [turned, setTurned] = useState(false); // true after the first change, so later slides make an entrance too
  const [on, setOn] = useState(true); // the pause button
  const [pointed, setPointed] = useState(false), [focused, setFocused] = useState(false);
  const time = useRef(0), swipe = useRef<{ x: number; y: number } | null>(null);
  const moving = useMotion();
  const running = moving && on && !pointed && !focused;
  useReveal(box);

  const go = (to: number) => { time.current = 0; setTurned(true); setAt((to + slides.length) % slides.length); };
  const next = useRef(() => {});
  next.current = () => go(at + 1);

  // One clock fills the ring and turns the page. It only ticks while the band is on screen.
  useEffect(() => {
    if (!running) return;
    let last = performance.now(); // the real clock, so a slow device turns the page on time too
    return animateWhileVisible(box.current!, () => {
      const gap = (performance.now() - last) / 1000;
      last += gap * 1000;
      if (gap < 1) time.current += gap; // after a longer gap the band was off screen, and that time does not count
      ring.current?.setAttribute("stroke-dashoffset", String(1 - Math.min(1, time.current / STAY)));
      if (time.current >= STAY) next.current();
    });
  }, [running]);

  return (
    <section
      className={`stories${turned && moving ? " turned" : ""}`} ref={box} aria-roledescription="carousel" aria-labelledby="stories"
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setPointed(true); }}
      onPointerLeave={() => setPointed(false)}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setFocused(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
      onKeyDown={(e) => {
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        go(at + step);
        // On the dots, the focus moves along
        if (dots.current!.contains(e.target as Node)) (dots.current!.children[(at + step + slides.length) % slides.length] as HTMLElement).focus();
      }}
    >
      <div className="deck-tools">
        <h2 id="stories">Today&apos;s stories</h2>
        <button type="button" className="turner" disabled={!moving} onClick={() => setOn(!on)} aria-label={on && moving ? "Pause the slide show" : "Play the slide show"}>
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d={on && moving ? "M3.5 1.5V10.5M8.5 1.5V10.5" : "M3 1.5L10 6L3 10.5Z"} /></svg>
          {on && moving ? "Pause" : "Play"}
        </button>
        <button type="button" className="turner back" onClick={() => go(at - 1)}><Ring size={40} />Back</button>
        <button type="button" className="turner" onClick={() => go(at + 1)}>Next<Ring size={40} /></button>
        <div className="dots" role="tablist" aria-label="Choose a story" ref={dots}>
          {slides.map((s, i) => (
            <button key={s.topic} type="button" role="tab" id={`dot-${i}`} aria-label={s.topic} aria-controls={`story-${i}`} aria-selected={i === at} tabIndex={i === at ? 0 : -1} onClick={() => go(i)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle className="spot" cx="12" cy="12" r="4" />
                {i === at && <><circle className="track" cx="12" cy="12" r="9.5" /><circle className="fill" ref={ring} cx="12" cy="12" r="9.5" pathLength={1} strokeDasharray="1" strokeDashoffset="1" /></>}
              </svg>
              <span>{s.topic}</span>
            </button>
          ))}
        </div>
      </div>
      {/* Every slide lies in the same place, so the band is as tall as the tallest one and never jumps */}
      <div
        className="deck" aria-live={running ? "off" : "polite"}
        onPointerDown={(e) => { swipe.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const from = swipe.current;
          swipe.current = null;
          if (!from) return;
          const x = e.clientX - from.x, y = e.clientY - from.y;
          if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(y)) go(at + (x < 0 ? 1 : -1));
        }}
      >
        {/* The slide that leaves can be seen for a moment longer, but it can no longer be used */}
        {slides.map((s, i) => (
          <div key={s.topic} className={i === at ? "slide now" : "slide"} role="tabpanel" id={`story-${i}`} aria-labelledby={`dot-${i}`} inert={i !== at}>
            <div className="sheet">
              <div className="told">
                <p className="pretitle">{s.label}</p>
                <h3 className={s.title.length > 60 ? "long" : undefined}>{words(s.title)}</h3>
                <p>{s.text}</p>
                <RingLink href={s.href}>{s.link}</RingLink>
              </div>
              <div className="picture">{s.picture}</div>
              <p className="how">{s.how}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
