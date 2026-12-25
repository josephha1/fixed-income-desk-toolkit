"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { Period, Unit } from "@/lib/candles";
import { candleOn, forming, inside, markOn, type Candle, type Mark, type Point } from "@/lib/chartMath";
import { axisWidth, EDGE, paint, type Flag } from "@/lib/chartPaint";
import { type Replay, type Span, type View, widthOf } from "@/lib/chartView";
import { animateWhileVisible, useMotion } from "@/lib/motion";

type Props = {
  label: string; view: View; replay: Replay;
  candles: Candle[]; points: Point[]; unit: Unit; period: Period;
  averages: (number | null)[][]; flags: Flag[];
  cursor: number | null; onCursor: (i: number | null, by: "pointer" | "keys") => void;
  /** With the measuring tool on, a click or a drag sets marks instead of moving the chart. */
  measuring: boolean; marks: Mark[]; onMarks: (marks: Mark[]) => void;
  /** The person moved or zoomed the chart. */
  onMove: () => void;
  onPick: (i: number) => void;
  onEscape: () => void;
};

const TOUCH_HOLD = 320; // milliseconds a finger rests before it reads instead of moves
const LEAST: Record<Unit, number> = { percent: 0.1, bp: 8, index: 0.05 }; // the smallest price range, so a flat line looks flat

/** The big chart. React passes in what to show. Moving, zooming and gliding happen here, outside React, to stay at 60 frames a second. */
export default function CandleCanvas(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(props);
  const chart = useRef<{ wake: () => void; change: () => void; still: (on: boolean) => void } | null>(null);
  const moving = useMotion();

  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext("2d")!, { view, replay } = live.current;
    let width = 0, height = 0, animate = false, opened = false;
    let scale = { low: 0, high: 1 }, fresh = true;           // fresh: the price scale jumps instead of gliding
    let blend = 1, seconds = 1, old = new Float32Array(0), drawn = new Float32Array(0), count = 0;
    let stop: (() => void) | null = null, idle = 0;

    // ----- One frame -----
    const pane = () => width - axisWidth(width);
    const whole = () => Math.floor(replay.at() ?? live.current.candles.length);
    function growing(): Candle | null {
      const at = replay.at(), i = whole();
      if (at == null || at === i || !animate) return null;
      const candle = live.current.candles[i];
      return { ...candle, ...forming(candle.open, inside(live.current.points, candle).numbers.map((p) => p.value), at - i) };
    }
    /** The lowest and highest prices on screen, with some room around them. */
    function wanted(span: Span, part: Candle | null) {
      const { candles, averages, unit } = live.current;
      let low = Infinity, high = -Infinity;
      const from = Math.max(0, Math.floor(span.from)), to = Math.min(whole(), Math.ceil(span.to));
      for (let i = from; i < to; i++) {
        low = Math.min(low, candles[i].low); high = Math.max(high, candles[i].high);
        for (const list of averages) { const v = list[i]; if (v != null) { low = Math.min(low, v); high = Math.max(high, v); } }
      }
      if (part) { low = Math.min(low, part.low); high = Math.max(high, part.high); }
      if (low > high) return scale;
      const room = Math.max(high - low, LEAST[unit]) * 0.08, more = Math.max(0, LEAST[unit] - (high - low)) / 2;
      return { low: low - room - more, high: high + room + more };
    }
    function frame(dt: number): boolean {
      let busy = view.step(dt) || drag != null;
      if (replay.step(dt)) busy = true;
      const seen = replay.at();
      if (seen != null && Math.ceil(seen) !== view.count()) view.follow(Math.ceil(seen));
      if (pointer && !drag) follow(pointer);

      const span = view.now(), part = growing(), goal = wanted(span, part), share = 1 - Math.exp(-dt / 0.1);
      const off = Math.abs(goal.low - scale.low) + Math.abs(goal.high - scale.high);
      if (fresh || !animate || off < (goal.high - goal.low) * 0.001) scale = goal;
      else { scale = { low: scale.low + (goal.low - scale.low) * share, high: scale.high + (goal.high - scale.high) * share }; busy = true; }
      fresh = false;
      if (blend < 1) { blend = animate ? Math.min(1, blend + dt / seconds) : 1; busy = true; }
      if (!opened) return false; // the candles wait until the chart is on screen

      const { candles, unit, period, averages, flags, marks, cursor } = live.current;
      count = Math.min(whole() + (part ? 1 : 0), Math.ceil(span.to)) - Math.max(0, Math.floor(span.from));
      if (drawn.length < count * 4) drawn = new Float32Array(count * 4 + 400);
      paint(ctx, { width, height, font, span, ...scale, candles, unit, period, whole: whole(), growing: part, averages, flags, marks, cursor: cursor != null && cursor < whole() ? cursor : null, pointerY: pointer?.y ?? null, blend, old, drawn });
      return busy;
    }
    /** Keeps drawing until nothing has moved for a moment. */
    function wake() {
      idle = 0;
      stop ??= animateWhileVisible(el, (dt) => {
        if (frame(dt)) idle = 0;
        else if ((idle += dt) > 0.3) { const halt = stop; stop = null; queueMicrotask(() => halt?.()); }
      });
    }

    // ----- Size and fonts -----
    let font = getComputedStyle(el).fontFamily;
    const resize = new ResizeObserver(() => {
      const sharp = Math.min(2, devicePixelRatio || 1);
      width = el.clientWidth; height = el.clientHeight;
      el.width = Math.round(width * sharp); el.height = Math.round(height * sharp);
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      frame(0); wake();
    });
    resize.observe(el);
    document.fonts.ready.then(() => { font = getComputedStyle(el).fontFamily; wake(); });
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect(); opened = true; old = new Float32Array(0); blend = 0; seconds = 1.5; wake();
    }, { threshold: 0.2 });
    seen.observe(el);

    // ----- Reading and moving -----
    const fingers = new Map<number, { x: number; y: number }>();
    let pointer: { x: number; y: number } | null = null; // where to read: under the mouse, or under a resting finger
    let drag: { x: number; span: Span; moved: boolean; path: [time: number, x: number][] } | null = null;
    let pinch: { gap: number; place: number; width: number } | null = null;
    let hold = 0, reading = false, anchor: Mark | null = null, first = false, told: number | null = null;

    const spot = (e: { clientX: number; clientY: number }) => { const box = el.getBoundingClientRect(); return { x: e.clientX - box.left, y: e.clientY - box.top }; };
    const slot = () => pane() / widthOf(view.now());
    const indexAt = (x: number) => Math.max(0, Math.min(whole() - 1, Math.floor(view.now().from + x / slot())));
    /** The candle at a spot. Near the top, the closest flag wins, because flags are easy to miss by a pixel. */
    function candleAt({ x, y }: { x: number; y: number }) {
      if (y < EDGE.top - 6) {
        const near = live.current.flags.filter((f) => f.i < whole()).map((f) => ({ i: f.i, far: Math.abs((f.i + 0.5 - view.now().from) * slot() - x) })).sort((a, b) => a.far - b.far)[0];
        if (near && near.far < 18) return near.i;
      }
      return indexAt(x);
    }
    function follow(at: { x: number; y: number } | null) {
      const i = !at || at.x > pane() || at.x < 0 ? null : candleAt(at);
      if (i !== told) { told = i; live.current.onCursor(i, "pointer"); }
    }
    /** The high, low or close of the candle that is nearest to a spot. */
    function nearest({ x, y }: { x: number; y: number }): Mark {
      const { candles, points } = live.current, candle = candles[indexAt(x)], tall = height - EDGE.top - EDGE.bottom;
      const place = (value: number) => height - EDGE.bottom - ((value - scale.low) / (scale.high - scale.low)) * tall;
      const at = (["close", "high", "low"] as const).reduce((best, part) => (Math.abs(place(candle[part]) - y) < Math.abs(place(candle[best]) - y) ? part : best));
      return markOn(points, candle, at);
    }
    function mark(next: Mark, last: boolean) {
      live.current.onMarks(anchor && !first ? [anchor, next] : [next]);
      if (!anchor) { anchor = next; first = true; } else if (last) anchor = null;
      wake();
    }

    function down(e: PointerEvent) {
      if (e.button) return;
      const at = spot(e);
      fingers.set(e.pointerId, at);
      el.setPointerCapture(e.pointerId);
      clearTimeout(hold);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], now = view.now();
        pinch = { gap: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)), place: now.from + (a.x + b.x) / 2 / slot(), width: widthOf(now) };
        drag = null; reading = false;
      } else if (live.current.measuring) {
        first = false; mark(nearest(at), false);
        drag = { x: at.x, span: view.now(), moved: false, path: [] };
      } else {
        drag = { x: at.x, span: view.now(), moved: false, path: [[e.timeStamp, at.x]] };
        view.drag(view.now(), 1);
        if (e.pointerType !== "mouse") hold = window.setTimeout(() => { if (drag && !drag.moved) { drag = null; reading = true; pointer = at; view.release(0); wake(); } }, TOUCH_HOLD);
      }
      wake();
    }
    function move(e: PointerEvent) {
      const at = spot(e);
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, at);
      if (pinch && fingers.size === 2) {
        const [a, b] = [...fingers.values()], wide = (pinch.width * pinch.gap) / Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)), share = (a.x + b.x) / 2 / pane();
        view.drag({ from: pinch.place - share * wide, to: pinch.place + (1 - share) * wide }, 0);
        live.current.onMove();
      } else if (live.current.measuring) {
        if (e.pointerType === "mouse" || drag) pointer = at;
        if (drag && Math.abs(at.x - drag.x) > 8) { drag.moved = true; first = false; }
        if (anchor && !first) live.current.onMarks([anchor, nearest(at)]);
      } else if (drag) {
        const far = at.x - drag.x;
        if (!drag.moved && Math.abs(far) > (e.pointerType === "mouse" ? 4 : 9)) { drag.moved = true; clearTimeout(hold); live.current.onMove(); }
        drag.path = [...drag.path.filter(([time]) => e.timeStamp - time < 90), [e.timeStamp, at.x]];
        if (drag.moved) { const by = far / (pane() / widthOf(drag.span)); view.drag({ from: drag.span.from - by, to: drag.span.to - by }); }
        if (pointer) pointer = at;
      } else if (e.pointerType === "mouse" || reading) pointer = at;
      wake();
    }
    function up(e: PointerEvent) {
      if (!fingers.delete(e.pointerId)) return;
      clearTimeout(hold);
      const at = spot(e), was = drag, cut = e.type === "pointercancel";
      drag = null;
      if (pinch) { if (!fingers.size) { pinch = null; view.release(0); } return wake(); }
      if (reading) { reading = false; pointer = null; return wake(); }
      if (live.current.measuring) {
        if (cut) { anchor = null; live.current.onMarks([]); }
        else if (anchor && was && (was.moved || !first)) mark(nearest(at), true);
        first = false;
        if (e.pointerType !== "mouse") pointer = null;
        return wake();
      }
      if (!was) return;
      if (was.moved || cut) {
        // The speed of the last moments. A finger that rested before it let go does not throw.
        const [time, x] = was.path[0] ?? [0, 0], [end, stopped] = was.path[was.path.length - 1] ?? [0, 0];
        view.release(!cut && animate && end > time && e.timeStamp - end < 100 ? (((x - stopped) / (end - time)) * 1000) / slot() : 0);
      } else {
        view.release(0);
        const i = candleAt(at);
        if (at.x <= pane()) { told = i; live.current.onCursor(i, "pointer"); live.current.onPick(i); }
      }
      wake();
    }
    const leave = (e: PointerEvent) => { if (e.pointerType === "mouse" && !drag) { pointer = null; follow(null); wake(); } };
    // The plain wheel always scrolls the page. With Ctrl or Cmd it zooms, and so does a pinch on a touch pad.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const turn = Math.max(-80, Math.min(80, e.deltaY * (e.deltaMode ? 16 : 1)));
      view.zoom(Math.exp(turn * 0.006), Math.min(1, spot(e).x / pane()));
      live.current.onMove();
    };
    // Two fingers, or one that rests to read, belong to the chart. One finger that moves up or down scrolls the page.
    const touch = (e: TouchEvent) => { if ((e.touches.length > 1 || reading) && e.cancelable) e.preventDefault(); };
    const menu = (e: Event) => { if (reading || fingers.size) e.preventDefault(); };

    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { cursor, candles, points, measuring } = live.current, last = whole() - 1, at = cursor ?? last + 1;
      const step = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity }[e.key];
      const goTo = (i: number) => {
        const next = Math.max(0, Math.min(last, i));
        pointer = null; told = next; live.current.onCursor(next, "keys"); view.reveal(next);
        if (measuring && anchor) { first = false; live.current.onMarks([anchor, markOn(points, candles[next], "close")]); }
      };
      if (step) goTo(at + step * (e.shiftKey && Number.isFinite(step) ? 10 : 1));
      else if (e.key === "+" || e.key === "=") { view.zoom(0.7); live.current.onMove(); }
      else if (e.key === "-" || e.key === "_") { view.zoom(1 / 0.7); live.current.onMove(); }
      else if (e.key === "Escape") { anchor = null; live.current.onEscape(); }
      else if (e.key === "Enter" || e.key === " ") {
        const i = Math.min(last, at);
        if (measuring) { if (anchor) first = false; mark(markOn(points, candles[i], "close"), true); } else live.current.onPick(i);
      } else return;
      e.preventDefault(); wake();
    }

    const events: [string, (e: never) => void, AddEventListenerOptions?][] = [
      ["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up], ["pointerleave", leave], ["contextmenu", menu],
      ["wheel", wheel, { passive: false }], ["touchstart", touch, { passive: false }], ["touchmove", touch, { passive: false }], ["keydown", key],
    ];
    events.forEach(([name, run, options]) => el.addEventListener(name, run as EventListener, options));
    view.onWake(wake); replay.onWake(wake);

    chart.current = {
      wake() { if (!live.current.measuring) anchor = null; told = live.current.cursor; wake(); },
      /** Other candles: they start from the shapes that are on screen now. */
      change() { old = drawn.slice(0, count * 4); blend = opened ? 0 : 1; seconds = 0.7; fresh = true; anchor = null; wake(); },
      still(on) { animate = !on; view.setMoving(animate); wake(); },
    };
    return () => { stop?.(); resize.disconnect(); seen.disconnect(); clearTimeout(hold); events.forEach(([name, run]) => el.removeEventListener(name, run as EventListener)); };
  }, []);

  useLayoutEffect(() => { live.current = props; chart.current?.wake(); });
  useLayoutEffect(() => { chart.current?.change(); }, [props.candles]);
  useEffect(() => { chart.current?.still(!moving); }, [moving]);

  return <canvas ref={canvas} className="big-chart" data-measuring={props.measuring || undefined} tabIndex={0} role="application" aria-roledescription="candle chart" aria-label={props.label} />;
}

/** The candle that each event falls in, for the events this line has numbers for. */
export function flagsFor(events: Flag["event"][], candles: Candle[]): Flag[] {
  const from = candles[0].start, to = candles[candles.length - 1].end;
  return events.filter((event) => event.date >= from && event.date <= to).map((event) => ({ event, i: candleOn(candles, event.date) }));
}
