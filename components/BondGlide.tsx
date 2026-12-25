"use client";

import { useEffect, useRef, useState } from "react";
import { animateWhileVisible, useMotion } from "@/lib/motion";

/** Moves a list of numbers smoothly to a new list. It always finishes on the exact target. */
export function useGlide(target: number[], seconds: number, box: React.RefObject<Element | null>): number[] {
  const moving = useMotion();
  const [shown, setShown] = useState(target);
  const now = useRef(target);
  const key = target.join();
  useEffect(() => {
    const from = now.current;
    if (from.join() === key) return;
    if (!moving || !box.current || from.length !== target.length) { now.current = target; setShown(target); return; }
    let part = 0;
    const stop = animateWhileVisible(box.current, (dt) => {
      part = Math.min(1, part + dt / seconds);
      const ease = 1 - (1 - part) ** 3;
      now.current = part === 1 ? target : target.map((end, i) => from[i] + (end - from[i]) * ease);
      setShown(now.current);
      if (part === 1) queueMicrotask(stop); // the next frame is booked after this step, so stop just after it
    });
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, moving, seconds, box]);
  return moving && shown.length === target.length ? shown : target;
}

/** A figure that glides to its new value. Screen readers get only the final value. */
export default function Glide({ value, format }: { value: number; format: (v: number) => string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [shown] = useGlide([value], 0.45, box);
  return <span ref={box} className="glide"><span aria-hidden="true">{format(shown)}</span><span className="unseen">{format(value)}</span></span>;
}

/** The width of a chart's box, kept up to date. */
export function useWidth(box: React.RefObject<HTMLElement | null>, first: number) {
  const [width, setWidth] = useState(first);
  useEffect(() => {
    const watcher = new ResizeObserver(([e]) => setWidth(Math.max(260, e.contentRect.width)));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, [box]);
  return width;
}
