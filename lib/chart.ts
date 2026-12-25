"use client";

import { useEffect, useState, type RefObject } from "react";

/** The width of an element, so a chart can be drawn at its true size. */
export function useWidth(ref: RefObject<Element | null>, opening = 760): number {
  const [width, setWidth] = useState(opening);
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    if (ref.current) watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [ref]);
  return width;
}

/** Turns true once, when a good part of the element is on screen. */
export function useSeen(ref: RefObject<Element | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setSeen(true);
      watcher.disconnect();
    }, { threshold: 0.35 });
    if (ref.current) watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [ref]);
  return seen;
}

/** A round step that gives about five gridlines. */
export function niceStep(span: number) {
  const rough = span / 5, power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
}
