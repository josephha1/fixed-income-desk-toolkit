// One moving position shared by the river, the charts and the 3D surface.
// The position is a week number. It can sit between two weeks while it moves, but it always comes to rest on a real one.
import { animateWhileVisible } from "./motion";
import type { Week } from "./types";

const PLAY_SPEED = 33; // weeks per second
const FRICTION = 0.5;  // seconds. A throw keeps going for longer when this is larger.

/** rest: on a week, or gliding to a known one. play: running by itself. held: under someone's finger. */
export type Mode = "rest" | "play" | "held";
type Watcher = (position: number, speed: number) => void;
type Options = { last: number; start: number; slowNear: number[]; onIndex: (i: number) => void; onMode: (mode: Mode) => void };
export type Travel = ReturnType<typeof createTravel>;

export function createTravel({ last, start, slowNear, onIndex, onMode }: Options) {
  const watchers = new Set<Watcher>();
  let position = start, target = start, ease = 0.2, speed = 0, index = start;
  let mode: "rest" | "glide" | "play" | "held" = "rest";
  let moving = false, stage: Element | null = null;
  let stopFrames: (() => void) | null = null, timer: ReturnType<typeof setInterval> | undefined;

  const clamp = (v: number) => Math.min(last, Math.max(0, v));
  const tell = () => watchers.forEach((w) => w(position, speed));
  // Play slows down near a marked moment, so there is time to see it
  const pace = () => (slowNear.some((i) => Math.abs(i - position) < 8) ? 0.15 : 1);
  function setMode(next: typeof mode) {
    mode = next;
    onMode(next === "glide" ? "rest" : next); // React ignores this when nothing changed
  }
  function setIndex(i: number) { if (i !== index) { index = i; onIndex(i); } }

  function halt() {
    clearInterval(timer);
    const stop = stopFrames;
    stopFrames = null;
    // animateWhileVisible asks for its next frame after our step returns, so cancel just after that
    if (stop) queueMicrotask(stop);
  }
  function rest(at: number) {
    setMode("rest"); position = target = at; speed = 0;
    halt(); setIndex(at); tell();
  }
  function step(dt: number) {
    if (!dt) return;
    const from = position;
    if (mode === "play") {
      position = clamp(position + PLAY_SPEED * pace() * dt);
      speed = (position - from) / dt;
      if (position >= last) return rest(last);
      setIndex(Math.round(position));
    } else if (mode === "glide") {
      position = target + (position - target) * Math.exp(-dt / ease);
      speed = (position - from) / dt;
      if (Math.abs(position - target) < 0.02) return rest(target);
    }
    tell();
  }
  function run() { if (!stopFrames && stage) stopFrames = animateWhileVisible(stage, step); }

  /** Travel to a week. The page shows its date and story at once, while the drawings glide there. */
  function glideTo(i: number, seconds = 0.2) {
    clearInterval(timer);
    target = Math.round(clamp(i));
    if (!moving || target === position) return rest(target);
    setMode("glide"); ease = seconds;
    setIndex(target); run();
  }
  return {
    glideTo,
    pause: () => glideTo(position),
    play() {
      if (index === last) { position = 0; setIndex(0); }
      halt(); setMode("play"); tell();
      // With motion switched off, play still works, in plain steps
      if (moving) run(); else timer = setInterval(() => {
        position = Math.min(last, Math.round(position) + (pace() < 1 ? 2 : 8));
        if (position === last) rest(last); else { setIndex(position); tell(); }
      }, 250);
    },
    isPlaying: () => mode === "play",
    hold() { halt(); setMode("held"); speed = 0; },
    drag(to: number) { position = clamp(to); setIndex(Math.round(position)); tell(); },
    /** Let go at some speed in weeks per second. Friction decides where it lands, and that is rounded to a real week. */
    release(weeksPerSecond: number) { glideTo(position + weeksPerSecond * FRICTION, FRICTION); },
    /** Calls back now, and again on every change. */
    watch(watcher: Watcher) { watchers.add(watcher); watcher(position, speed); return () => { watchers.delete(watcher); }; },
    setMoving(on: boolean, element: Element) {
      moving = on; stage = element;
      if (!on && mode !== "rest") rest(Math.round(mode === "glide" ? target : position));
    },
    stop() { halt(); mode = "rest"; },
  };
}

/** Yields part way between two weekly closes. On a whole week number these are exactly that week's yields. */
export function yieldsAt(weeks: Week[], position: number, labels: string[]): (number | null)[] {
  const i = Math.floor(position), part = position - i;
  const a = weeks[i], b = weeks[Math.min(weeks.length - 1, i + 1)];
  return labels.map((label) => {
    const from = a.yields[label] ?? null, to = b.yields[label] ?? null;
    if (part === 0) return from;
    if (from == null || to == null) return part < 0.5 ? from : to;
    return from + (to - from) * part;
  });
}

/** Where a date falls on the week scale, for example 12.5 when it is half way between weeks 12 and 13. */
export function positionOf(weeks: Week[], iso: string): number {
  const time = Date.parse(iso), next = weeks.findIndex((w) => Date.parse(w.date) >= time);
  if (next < 0) return weeks.length - 1;
  if (next === 0) return 0;
  const a = Date.parse(weeks[next - 1].date), b = Date.parse(weeks[next].date);
  return next - 1 + (time - a) / (b - a);
}
