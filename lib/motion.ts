"use client";

import { useLayoutEffect, useSyncExternalStore, type RefObject } from "react";

// One switch for all movement on the site. It starts off for anyone whose device asks for less motion.
const KEY = "motion", EVENT = "motionchange";
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function read(): boolean {
  if (document.documentElement.dataset.still != null) return false;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved === "on";
  } catch { /* storage is blocked, so follow the device setting */ }
  return !reduced();
}

export function setMotion(on: boolean) {
  if (on) delete document.documentElement.dataset.still; else document.documentElement.dataset.still = "";
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* it lasts for this visit only */ }
  dispatchEvent(new Event(EVENT));
}

function subscribe(changed: () => void) {
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  if (!read()) document.documentElement.dataset.still = "";
  addEventListener(EVENT, changed);
  query.addEventListener("change", changed);
  return () => { removeEventListener(EVENT, changed); query.removeEventListener("change", changed); };
}

/** True when things may move. False on the server, so pages start still. */
export function useMotion(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}

/** Calls step(seconds since last frame, total seconds) on every frame while the element is on screen. Returns a stop function. */
export function animateWhileVisible(element: Element, step: (dt: number, time: number) => void): () => void {
  let frame = 0, last = 0, total = 0;
  const tick = (now: number) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now; total += dt;
    step(dt, total);
    frame = requestAnimationFrame(tick);
  };
  const watcher = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    last = 0;
    if (entry.isIntersecting) frame = requestAnimationFrame(tick);
  });
  watcher.observe(element);
  return () => { watcher.disconnect(); cancelAnimationFrame(frame); };
}

// Titles and pictures make an entrance. On a first visit the opening screen covers the page, so they wait for it.
// "plain" is the moment a page loads without an opening screen: what is already on screen just stays there.
let stage: "covered" | "plain" | "open" = "covered";
const queue = new Set<() => void>();

/** Called by components/Loader.tsx when the page can be seen. */
export function openSite({ plain = false } = {}) {
  stage = plain ? "plain" : "open";
  if (plain) setTimeout(() => { stage = "open"; }, 150);
  queue.forEach((run) => run());
  queue.clear();
}

/**
 * Marks an element data-reveal="wait" until it is on screen, then "go". The CSS in app/styles/shared.css hides
 * and moves things by those marks. With motion off nothing is marked, so everything simply shows.
 */
export function useReveal(box: RefObject<HTMLElement | null>) {
  const moving = useMotion();
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    if (!moving) { delete element.dataset.reveal; return; }
    if (element.dataset.reveal === "go") return;
    if (stage === "plain" && element.getBoundingClientRect().top < innerHeight) return;
    element.dataset.reveal = "wait";
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      element.dataset.reveal = "go";
      watcher.disconnect();
    }, { rootMargin: "0px 0px -12% 0px" });
    const watch = () => watcher.observe(element);
    if (stage === "covered") queue.add(watch); else watch();
    return () => { queue.delete(watch); watcher.disconnect(); };
  }, [box, moving]);
}
