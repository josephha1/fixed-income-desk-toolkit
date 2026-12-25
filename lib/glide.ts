"use client";

// Small helpers that move numbers from where they are to where they should be.
// At rest they always hand back the true target, so a chart can never settle on a wrong value.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { animateWhileVisible, useMotion } from "./motion";

type Box = RefObject<Element | null>;

const ease = (t: number) => 1 - (1 - t) ** 3;

function onScreen(element: Element) {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
}

/** Mix two lists of numbers. A missing number has nothing to glide from, so it shows the target at once. */
export function mixList(a: (number | null)[], b: (number | null)[], t: number): (number | null)[] {
  return b.map((to, i) => {
    const from = a[i];
    return to == null || from == null ? to : from + (to - from) * t;
  });
}

type Options<T> = { ms?: number; from?: T; done?: () => void };

/** Glides from what is on screen to `target` when it changes. Fast changes, such as dragging, are followed closely. */
export function useGlide<T>(target: T, mix: (a: T, b: T, t: number) => T, box: Box, { ms = 600, from, done }: Options<T> = {}): T {
  const moving = useMotion();
  const key = useMemo(() => JSON.stringify(target), [target]);
  const [frame, setFrame] = useState<T | null>(null);
  const run = useRef({ key: from === undefined ? key : "", shown: from ?? target, start: target, goal: target, t: 1, length: ms, changed: -1e9 });
  const stop = useRef<(() => void) | null>(null);
  const settled = useRef(done);
  useLayoutEffect(() => { settled.current = done; });

  const halt = useCallback(() => { stop.current?.(); stop.current = null; }, []);

  useLayoutEffect(() => {
    const r = run.current;
    if (r.key === key && moving) return;
    const now = performance.now();
    if (r.key !== key) {
      // Never take longer than the time since the last change, so playback and dragging do not lag behind.
      r.length = Math.max(50, Math.min(ms, now - r.changed));
      r.changed = now;
    }
    r.key = key;
    r.goal = target;
    if (!moving || !box.current || !onScreen(box.current)) {
      halt();
      r.shown = target;
      setFrame(null);
      return;
    }
    r.start = r.shown;
    r.t = 0;
    setFrame(() => r.start);
    stop.current ??= animateWhileVisible(box.current, (dt) => {
      if (r.t >= 1) return;
      r.t += (dt * 1000) / r.length;
      if (r.t < 1) {
        r.shown = mix(r.start, r.goal, ease(r.t));
        setFrame(() => r.shown);
        return;
      }
      r.shown = r.goal;
      setFrame(null);
      queueMicrotask(halt); // after this frame, because the frame loop books its next frame after calling us
      settled.current?.();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, moving]);

  useEffect(() => halt, [halt]);
  return frame ?? target;
}

/** Counts from 0 to 1 once each time play() is called. It is null at rest. */
export function useRun(box: Box, seconds: number, done?: () => void): [number | null, () => void] {
  const moving = useMotion();
  const [at, setAt] = useState<number | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const finished = useRef(done);
  useLayoutEffect(() => { finished.current = done; });

  const play = useCallback(() => {
    stop.current?.();
    if (!moving || !box.current) return;
    let t = 0;
    setAt(0);
    const halt = animateWhileVisible(box.current, (dt) => {
      if (t >= 1) return;
      t += dt / seconds;
      if (t < 1) { setAt(t); return; }
      setAt(null);
      queueMicrotask(halt);
      finished.current?.();
    });
    stop.current = halt;
  }, [box, moving, seconds]);

  useEffect(() => {
    if (!moving) setAt(null);
    return () => stop.current?.();
  }, [moving]);
  return [at, play];
}

/** The first time a chart is seen, counts from 0 to 1 so it can draw itself. It is null once drawn. */
export function useFirstDraw(box: Box, seconds: number, done?: () => void): number | null {
  const moving = useMotion();
  const [waiting, setWaiting] = useState(false);
  const drawn = useRef(false);
  const [at, play] = useRun(box, seconds, done);

  useLayoutEffect(() => {
    if (!moving || drawn.current || !box.current) { setWaiting(false); return; }
    setWaiting(true);
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      drawn.current = true;
      play();
      setWaiting(false);
    }, { threshold: 0.25 });
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, [box, moving, play]);
  return waiting ? 0 : at == null ? null : 1 - (1 - at) ** 2;
}
