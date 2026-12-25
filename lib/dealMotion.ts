"use client";

// Movement for the deal lab. A value glides to its new number and always ends exactly on it.
import { useCallback, useEffect, useRef, useState } from "react";
import { animateWhileVisible, useMotion } from "./motion";

/**
 * Returns [ref, values]. The values travel from where they are now to `targets`.
 * Put the ref on the element being drawn, because nothing moves while it is off screen.
 * `from` is where the first trip starts, and `opening` is how long that trip takes.
 * With motion off, the targets come back at once.
 */
export function useGlide<E extends Element>(targets: number[], { from, opening = 1, seconds = 0.5 }: { from?: number[]; opening?: number; seconds?: number } = {}) {
  const box = useRef<E>(null);
  const motion = useMotion();
  const [shown, setShown] = useState(from ?? targets);
  const now = useRef(shown);
  const first = useRef(from !== undefined);
  const goal = targets.join();

  useEffect(() => {
    const start = targets.map((t, i) => now.current[i] ?? t);
    const finish = () => { now.current = targets; first.current = false; setShown(targets); };
    if (!motion) {
      if (!first.current) finish();     // the opening trip still waits, in case motion is about to start
      return;
    }
    if (!box.current || start.every((v, i) => v === targets[i])) return finish();
    let t = 0;
    const stop = animateWhileVisible(box.current, (dt) => {
      t += dt / (first.current ? opening : seconds);
      if (t >= 1) {
        finish();
        queueMicrotask(stop);   // after this frame, because the loop books its next frame when we return
        return;
      }
      const eased = 1 - (1 - t) ** 3;
      now.current = targets.map((end, i) => start[i] + (end - start[i]) * eased);
      setShown(now.current);
    });
    return stop;
    // `goal` stands for targets, which is a new array on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal, motion, seconds]);

  return [box, motion ? targets.map((t, i) => shown[i] ?? t) : targets] as const;
}

/** A liquid surface. It rocks when `cause` changes or when poked, then settles completely flat. */
export function useSlosh(box: React.RefObject<Element | null>, cause: string) {
  const motion = useMotion();
  const [wave, setWave] = useState({ height: 0, phase: 0 });
  const state = useRef({ height: 0, phase: 0, stop: null as (() => void) | null });

  const poke = useCallback((power: number) => {
    const s = state.current;
    if (!motion || !box.current) return;
    s.height = Math.min(8, s.height + power);
    if (s.stop) return;
    const stop = animateWhileVisible(box.current, (dt) => {
      s.height *= Math.exp(-2.8 * dt);
      s.phase += dt * 8;
      if (s.height < 0.2) { s.height = 0; s.stop = null; queueMicrotask(stop); }
      setWave({ height: s.height, phase: s.phase });
    });
    s.stop = stop;
  }, [motion, box]);

  const last = useRef(cause);
  useEffect(() => {
    if (last.current !== cause) poke(5);
    last.current = cause;
  }, [cause, poke]);
  useEffect(() => {
    const s = state.current;
    return () => { s.stop?.(); s.stop = null; s.height = 0; };
  }, [motion]);

  return [motion ? wave : { height: 0, phase: 0 }, poke] as const;
}

/** The width of an element in pixels, so that chart text keeps its size on every screen. */
export function useWidth(start = 756) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(start);
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);
  return [box, width] as const;
}
