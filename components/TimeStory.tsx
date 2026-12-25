"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Ring } from "./RingLink";
import TimeCurve from "./TimeCurve";
import { words } from "./Words";
import type { Chapter } from "@/lib/chapters";
import { formatBp, formatDate } from "@/lib/format";
import { IMAGES } from "@/lib/images";
import { animateWhileVisible, useMotion, useReveal } from "@/lib/motion";
import type { Tenor, Week } from "@/lib/types";

const STAY = 12;  // seconds for each chapter, enough to read two sentences
const SWIPE = 48; // pixels a finger must travel sideways

type Props = { chapters: Chapter[]; /** The week of each chapter. */ weeks: Week[]; tenors: Tenor[]; onExplore: (chapter: number) => void };

/** The opening of the time machine: one week fills the screen. The dots are tabs, as in the W3C's carousel pattern. */
export default memo(function TimeStory({ chapters, weeks, tenors, onExplore }: Props) {
  const box = useRef<HTMLElement>(null), ring = useRef<SVGCircleElement>(null), dots = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [turned, setTurned] = useState(false); // true after the first change, so later chapters make an entrance too
  const [far, setFar] = useState(1); // photographs load one chapter ahead, not all at once
  const [on, setOn] = useState(true); // the pause button
  const [pointed, setPointed] = useState(false), [focused, setFocused] = useState(false);
  const time = useRef(0), swipe = useRef<{ x: number; y: number } | null>(null);
  const moving = useMotion();
  const running = moving && on && !pointed && !focused;
  useReveal(box);

  const top = Math.max(6, 2 * Math.ceil(Math.max(...weeks.flatMap((w) => Object.values(w.yields) as number[])) / 2));
  const go = (to: number) => {
    const next = (to + chapters.length) % chapters.length;
    time.current = 0;
    ring.current?.setAttribute("stroke-dashoffset", "1");
    setTurned(true); setAt(next); setFar((old) => Math.max(old, next + 1));
  };
  const turn = useRef(go);
  turn.current = (step: number) => go(at + step);

  // One clock fills the ring and turns the page. It only ticks while the story is on screen.
  useEffect(() => {
    if (!running) return;
    let last = performance.now(); // the real clock, so a slow device turns the page on time too
    return animateWhileVisible(box.current!, () => {
      const gap = (performance.now() - last) / 1000;
      last += gap * 1000;
      if (gap < 1) time.current += gap; // after a longer gap the story was off screen, and that time does not count
      ring.current?.setAttribute("stroke-dashoffset", String(1 - Math.min(1, time.current / STAY)));
      if (time.current >= STAY) turn.current(1);
    });
  }, [running]);

  // The arrow keys also work before anything is clicked, as long as the story fills most of the screen
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step || e.altKey || e.ctrlKey || e.metaKey || document.activeElement !== document.body) return;
      if (box.current!.getBoundingClientRect().bottom > innerHeight / 2) turn.current(step);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  return (
    <section
      className={`tale${turned && moving ? " turned" : ""}`} ref={box} data-tone={chapters[at].tone} aria-roledescription="carousel" aria-labelledby="tale"
      // The clock waits while a mouse rests on the words or the buttons. The story fills the screen, so the rest of it does not count
      onPointerOver={(e) => { if (e.pointerType === "mouse") setPointed((e.target as Element).closest(".tale-tools, .chapter-text") != null); }}
      onPointerLeave={() => setPointed(false)}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setFocused(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
      onKeyDown={(e) => {
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        go(at + step);
        // On the dots, the focus moves along
        if (dots.current!.contains(e.target as Node)) (dots.current!.children[(at + step + chapters.length) % chapters.length] as HTMLElement).focus();
      }}
    >
      <h1 id="tale">Curve time machine</h1>
      <div
        className="tale-deck" aria-live={running ? "off" : "polite"}
        onPointerDown={(e) => { swipe.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const from = swipe.current;
          swipe.current = null;
          if (!from) return;
          const x = e.clientX - from.x, y = e.clientY - from.y;
          if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(y)) go(at + (x < 0 ? 1 : -1));
        }}
      >
        {/* Every chapter lies in the same place, so the story never changes its height */}
        {chapters.map((c, i) => (
          <article key={c.name} className={i === at ? "chapter now" : "chapter"} data-tone={c.tone} role="tabpanel" id={`chapter-${i}`} aria-labelledby={`dot-${i}`} inert={i !== at}>
            <div className="chapter-sheet">
              <div className="chapter-text">
                <p className="chapter-date"><b>{formatDate(c.date)}</b> {c.name}</p>
                <h2>{words(c.title)}</h2>
                <p>{c.story}</p>
              </div>
              {c.photo ? (
                <figure className="mood">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {i <= far && <img src={IMAGES[c.photo].src} alt="" />}
                </figure>
              ) : (
                <p className="mood size"><b>{formatBp(weeks[i].slopes["2s10s"] ?? 0)}</b> ten years minus two years</p>
              )}
              {c.photo && <small className="credit">Photo: {IMAGES[c.photo].credit}</small>}
            </div>
          </article>
        ))}
        <TimeCurve chapter={chapters[at]} week={weeks[at]} tenors={tenors} top={top} />
      </div>

      <div className="tale-tools">
        <div className="tale-dots" role="tablist" aria-label="Choose a chapter" ref={dots}>
          {chapters.map((c, i) => (
            <button key={c.name} type="button" role="tab" id={`dot-${i}`} aria-label={`${c.name}, ${formatDate(c.date)}`} aria-controls={`chapter-${i}`} aria-selected={i === at} tabIndex={i === at ? 0 : -1} onClick={() => go(i)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle className="spot" cx="12" cy="12" r="4" />
                {i === at && <><circle className="track" cx="12" cy="12" r="9.5" /><circle className="fill" ref={ring} cx="12" cy="12" r="9.5" pathLength={1} strokeDasharray="1" strokeDashoffset="1" /></>}
              </svg>
              <span>{i === chapters.length - 1 ? "Latest" : c.date.slice(0, 4)}</span>
            </button>
          ))}
        </div>
        <button type="button" className="turner back" aria-label="Previous chapter" onClick={() => go(at - 1)}><Ring size={44} /></button>
        <button type="button" className="turner" aria-label="Next chapter" onClick={() => go(at + 1)}><Ring size={44} /></button>
        <button type="button" className="turner pause" disabled={!moving} onClick={() => setOn(!on)} aria-label={on && moving ? "Pause the story" : "Play the story"}>
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d={on && moving ? "M3.5 1.5V10.5M8.5 1.5V10.5" : "M3 1.5L10 6L3 10.5Z"} /></svg>
          <span>{on && moving ? "Pause" : "Play"}</span>
        </button>
        {/* It stays in one place while the chapters change, so nobody misses it */}
        <button type="button" className="ring-link explore" onClick={() => onExplore(at)}><span>Explore this week</span><Ring size={44} /></button>
        <p>Short loans are on the left and long loans on the right. Higher means the loan pays more.</p>
      </div>
    </section>
  );
});
