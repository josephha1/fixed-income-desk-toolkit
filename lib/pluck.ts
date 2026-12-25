"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { animateWhileVisible, useMotion } from "./motion";

// A stretched string, tied at both ends of the curve. It is only for feel and never carries data.
const NODES = 64;
const REACH = 26;      // how close the pointer must come to catch the string, in pixels
const STRETCH = 64;    // how far it can be pulled before it slips off
const WAVE_SPEED = 1500; // pixels a second
const FADE = 2.6;      // how quickly the ringing dies away
const STEP = 1 / 480;  // small time steps keep the wave stable

type Spot = [number, number];

/** Height of the line at pixel position x. */
function heightAt(line: Spot[], x: number) {
  const i = Math.max(1, line.findIndex((p) => p[0] >= x));
  const [ax, ay] = line[i - 1], [bx, by] = line[i];
  return ay + (by - ay) * Math.min(1, Math.max(0, (x - ax) / (bx - ax || 1)));
}

export function usePluck(line: Spot[], box: RefObject<Element | null>, on: boolean) {
  const moving = useMotion() && on;
  const path = useRef<SVGPathElement>(null);
  const latest = useRef(line);
  useLayoutEffect(() => { latest.current = line; });
  const string = useRef({ bend: new Float64Array(NODES + 1), speed: new Float64Array(NODES + 1), held: null as Spot | null });
  const stop = useRef<(() => void) | null>(null);

  function hide() {
    stop.current?.(); stop.current = null;
    string.current.bend.fill(0); string.current.speed.fill(0); string.current.held = null;
    path.current?.setAttribute("d", "");
  }

  function run() {
    if (stop.current || !box.current) return;
    let spare = 0;
    stop.current = animateWhileVisible(box.current, (dt) => {
      const { bend, speed, held } = string.current, curve = latest.current;
      const left = curve[0][0], gap = (curve[curve.length - 1][0] - left) / NODES;
      if (held) {
        // Pulled at one point, a string makes two straight sides
        const at = Math.min(NODES - 1, Math.max(1, (held[0] - left) / gap));
        for (let i = 1; i < NODES; i++) {
          const goal = held[1] * (i < at ? i / at : (NODES - i) / (NODES - at));
          bend[i] += (goal - bend[i]) * Math.min(1, dt * 22);
          speed[i] = 0;
        }
      } else {
        // Each piece is pulled back by its two neighbours. This is the ordinary wave equation with friction.
        const pull = Math.min((WAVE_SPEED / gap) ** 2, 0.8 / STEP ** 2);
        for (spare += dt; spare >= STEP; spare -= STEP) {
          for (let i = 1; i < NODES; i++) speed[i] += (pull * (bend[i - 1] - 2 * bend[i] + bend[i + 1]) - 2 * FADE * speed[i]) * STEP;
          for (let i = 1; i < NODES; i++) bend[i] += speed[i] * STEP;
        }
        if (bend.every((b) => Math.abs(b) < 0.5) && speed.every((v) => Math.abs(v) < 14)) { queueMicrotask(hide); return; }
      }
      let d = "";
      for (let i = 0; i <= NODES; i++) {
        const x = left + i * gap;
        d += `${i ? "L" : "M"}${x.toFixed(1)},${(heightAt(curve, x) + bend[i]).toFixed(1)}`;
      }
      path.current?.setAttribute("d", d);
    });
  }

  useEffect(() => {
    if (!moving) hide();
    return hide;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moving]);

  return {
    path,
    /** The pointer is at x, y inside the chart. */
    point(x: number, y: number) {
      const curve = latest.current, s = string.current;
      if (!moving || curve.length < 2) return;
      const off = y - heightAt(curve, x), inside = x > curve[0][0] && x < curve[curve.length - 1][0];
      if (inside && Math.abs(off) < (s.held ? STRETCH : REACH)) { s.held = [x, off]; run(); } else s.held = null;
    },
    release() { string.current.held = null; },
    /** A light tap at x, for people using the keyboard. */
    flick(x: number) {
      const curve = latest.current;
      if (!moving || curve.length < 2) return;
      const { speed } = string.current, left = curve[0][0], width = curve[curve.length - 1][0] - left;
      for (let i = 1; i < NODES; i++) speed[i] -= 900 * Math.exp(-(((left + (i / NODES) * width - x) / 40) ** 2));
      run();
    },
  };
}
