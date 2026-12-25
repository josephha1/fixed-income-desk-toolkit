"use client";

import { useSyncExternalStore } from "react";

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
