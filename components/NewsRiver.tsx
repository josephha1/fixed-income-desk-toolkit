"use client";

import { useEffect, useRef, useState } from "react";
import Words from "./Words";
import type { NewsItem } from "@/lib/news";
import { animateWhileVisible, useMotion } from "@/lib/motion";

/** One stream of the river: a name and its stories, newest first. */
export type Current = { id: string; name: string; items: NewsItem[] };

/** at is the resting place along the current. ox and oy are how far the slip has been pulled away from it. */
type Slip = { el: HTMLElement; lane: number; at: number; ox: number; oy: number; vx: number; vy: number; held: boolean; x: number };
type Lane = { offset: number; speed: number; drift: number; length: number; goal: number | null };

/** Washington date, because that is where most of these offices publish. */
export const easternDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" });
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** Older headlines as paper slips on slow currents. The feed holds every story too, so nothing exists only here. */
export default function NewsRiver({ currents, fresh, nameOf }: { currents: Current[]; fresh: string[]; nameOf: (id: string) => string }) {
  const river = useRef<HTMLDivElement>(null);
  const memory = useRef(new Map<string, { x: number }>()); // where each slip was before the stories changed
  const offsets = useRef(new Map<string, number>()); // how far each current has flowed
  const moving = useMotion();
  const [paused, setPaused] = useState(false);
  const mouse = useRef<{ x: number; y: number } | null>(null); // where a mouse points on the screen, while it is over the river
  const isPaused = useRef(false);
  const isNew = useRef(fresh);
  isPaused.current = paused;
  isNew.current = fresh;

  useEffect(() => {
    if (!river.current) return; // no story matches, so there is no river
    const box = river.current;
    const slipEls = [...box.querySelectorAll<HTMLElement>(".slip")];
    const names = [...box.querySelectorAll<HTMLElement>(".current-name")];
    const paths = [...box.querySelectorAll<SVGPathElement>("path")];
    const lanes: Lane[] = currents.map((c, i) => {
      // The newest story starts near the left edge, and further in when a current has few stories.
      const start = Math.min(box.clientWidth * 0.3, 40 + 50 * (i % 3) + 400 / c.items.length ** 2);
      return { offset: offsets.current.get(c.id) ?? -start, speed: 0, drift: [17, 23, 14, 20][i % 4], length: 1, goal: null }; // drift in pixels a second
    });
    let W = 1, H = 1, pitch = 1, wide = 200, tall = 80, bend = 20;
    let aimed = -1; // the current that someone points at

    // Every current follows the same curve, so neighbours never cross.
    const curve = (x: number) => bend * Math.sin((x / W) * 5.2 + 0.6);
    const slope = (x: number) => (bend * 5.2 / W) * Math.cos((x / W) * 5.2 + 0.6);
    const middle = (lane: number) => bend + 26 + pitch * (lane + 0.55);
    const wave = (y: number) => Array.from({ length: 41 }, (_, i) => `${i ? "L" : "M"}${((W * i) / 40).toFixed(1)},${(y + curve((W * i) / 40)).toFixed(1)}`).join("");

    const laneAt = (x: number, y: number) => {
      const lane = Math.floor((y - curve(x) - bend - 26) / pitch);
      return x >= 0 && x <= W && lane >= 0 && lane < lanes.length ? lane : -1;
    };

    const slips: Slip[] = slipEls.map((el) => ({ el, lane: Number(el.dataset.lane), at: 0, ox: 0, oy: 0, vx: 0, vy: 0, held: false, x: 0 }));

    /** The left edge of a slip on its current. A slip that leaves on the left comes back on the right. */
    function rest(s: Slip) {
      const { offset, length } = lanes[s.lane];
      return ((((s.at - offset + wide) % length) + length) % length) - wide;
    }
    function draw() {
      for (const s of slips) {
        s.x = rest(s) + s.ox;
        const centre = s.x + wide / 2;
        const y = middle(s.lane) + curve(centre) + s.oy - tall / 2;
        s.el.style.transform = `translate(${s.x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(slope(centre) + clamp(s.ox / 1600, -0.2, 0.2)).toFixed(4)}rad)`;
      }
    }
    function measure() {
      if (!box.clientWidth) return; // the page is leaving the screen
      W = box.clientWidth; H = box.clientHeight;
      wide = slipEls[0]?.offsetWidth ?? 200; tall = slipEls[0]?.offsetHeight ?? 90;
      pitch = tall + 36; // the same sizes as .river in app/styles/news.css
      bend = (H - pitch * lanes.length) / 2 - 26;
      lanes.forEach((lane, i) => {
        const own = slips.filter((s) => s.lane === i);
        const gap = Math.max(wide + 34, (W + wide) / Math.max(1, own.length));
        lane.length = gap * own.length;
        own.forEach((s, n) => { s.at = n * gap + 16; });
        names[i].style.transform = `translate(8px, ${middle(i) + curve(60) - tall / 2 - 27}px) rotate(${slope(60)}rad)`;
        paths[i + 1].setAttribute("d", wave(middle(i)));
      });
      paths[0].setAttribute("d", `${wave(bend + 4)}L${W},${H - bend - 4 + curve(W)}${wave(H - bend - 4).replace("M", "L").split("L").reverse().filter(Boolean).map((p) => `L${p}`).join("")}Z`);
      draw();
    }
    measure();
    box.dataset.ready = "";

    // Slips glide from where they were. A new story floats in from above the water.
    const linkOf = (s: Slip) => s.el.getAttribute("href")!;
    const arrived = (s: Slip) => memory.current.size > 0 && !memory.current.has(linkOf(s)) && isNew.current.includes(linkOf(s));
    const frame = box.getBoundingClientRect();
    if (mouse.current) aimed = laneAt(mouse.current.x - frame.left, mouse.current.y - frame.top);
    const focused = slips.find((s) => s.el === document.activeElement);
    lanes.forEach((lane, i) => {
      const own = slips.filter((s) => s.lane === i), first = own.find(arrived);
      if (!first) return;
      // Turn the current so that its new story is in view. If someone is using this current, keep its slips where they are.
      const kept = own.find((s) => { const x = memory.current.get(linkOf(s))?.x; return x != null && x > -wide && x < W; });
      if (kept && (i === aimed || i === focused?.lane)) lane.offset = kept.at - memory.current.get(linkOf(kept))!.x;
      else lane.offset = first.at - Math.min(W * 0.35, W - wide - 20);
    });
    draw();
    if (moving) for (const s of slips) {
      const before = memory.current.get(linkOf(s));
      if (before && before.x > -wide && before.x < W && s.x < W) s.ox = before.x - s.x;
      else if (arrived(s)) { s.oy = -260; s.ox = 90; }
    }
    draw();

    slips.forEach((s, i) => { s.el.tabIndex = (focused ? s === focused : i === 0) ? 0 : -1; }); // one Tab stop, then arrow keys
    if (focused) lanes[focused.lane].goal = lanes[focused.lane].offset; // keep waiting for the reader
    const resize = new ResizeObserver(measure);
    resize.observe(box);

    let held: Slip | null = null, pushed: Lane | null = null, down = false, dragged = false;
    let lastX = 0, lastY = 0, lastTime = 0;

    function step(dt: number) {
      lanes.forEach((lane, i) => {
        if (lane === pushed) return;
        if (lane.goal != null) { lane.offset += (lane.goal - lane.offset) * Math.min(1, 7 * dt); lane.speed = 0; return; }
        // A current stops while you point at it, so a slip never moves away from the pointer.
        const calm = isPaused.current || aimed === i || held?.lane === i;
        lane.speed += ((calm ? 0 : lane.drift) - lane.speed) * Math.min(1, (Math.abs(lane.speed) > 60 ? 1.8 : 9) * dt);
        lane.offset += lane.speed * dt;
      });
      for (const s of slips) {
        if (s.held || (!s.ox && !s.oy && !s.vx && !s.vy)) continue;
        s.vx += (-7 * s.ox - 3.4 * s.vx) * dt; s.vy += (-7 * s.oy - 3.4 * s.vy) * dt;
        s.ox += s.vx * dt; s.oy += s.vy * dt;
        if (Math.hypot(s.ox, s.oy) < 0.3 && Math.hypot(s.vx, s.vy) < 2) s.ox = s.oy = s.vx = s.vy = 0;
      }
      draw();
    }
    const stop = moving ? animateWhileVisible(box, step) : () => {};

    const at = (e: PointerEvent) => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const press = (e: PointerEvent) => {
      if (e.button) return;
      const { x, y } = at(e);
      down = true; dragged = false; lastX = x; lastY = y; lastTime = e.timeStamp;
      held = slips.find((s) => s.el.contains(e.target as Node)) ?? null;
      // Open water: pull the nearest current.
      const water = !held && (e.target as Element).closest("path");
      pushed = water ? lanes[clamp(Math.floor((y - curve(x) - bend - 26) / pitch), 0, lanes.length - 1)] : null;
      for (const lane of lanes) lane.goal = null;
    };
    const move = (e: PointerEvent) => {
      const { x, y } = at(e);
      if (e.pointerType === "mouse" || down) aimed = laneAt(x, y);
      if (e.pointerType === "mouse") mouse.current = aimed < 0 ? null : { x: e.clientX, y: e.clientY };
      if (!down || (!held && !pushed)) return;
      const dx = x - lastX, dy = y - lastY;
      if (!dragged && Math.hypot(dx, dy) < 6) return;
      dragged = true;
      const dt = Math.max(8, e.timeStamp - lastTime) / 1000;
      if (held) {
        held.held = true; held.el.dataset.held = "";
        const centre = rest(held) + held.ox + wide / 2;
        held.ox += dx; held.oy += dy + curve(centre) - curve(centre + dx); // take out the bend, so the slip stays under the pointer
        held.vx = clamp(dx / dt, -900, 900); held.vy = clamp(dy / dt, -900, 900);
      } else if (pushed) { pushed.offset -= dx; pushed.speed = clamp(-dx / dt, -900, 900); }
      lastX = x; lastY = y; lastTime = e.timeStamp;
      if (!moving) draw();
    };
    const release = (e: PointerEvent) => {
      if (held) {
        held.held = false; delete held.el.dataset.held;
        if (!moving) { held.ox = held.oy = held.vx = held.vy = 0; draw(); }
      }
      if (e.pointerType !== "mouse") aimed = -1;
      held = pushed = null; down = false;
    };
    const leave = () => { if (!down) { aimed = -1; mouse.current = null; } };
    const click = (e: MouseEvent) => { if (dragged && e.detail) { e.preventDefault(); e.stopPropagation(); } dragged = false; }; // e.detail is 0 for the Enter key
    const still = (e: Event) => e.preventDefault();

    // Keyboard: the focused slip comes to the middle and its current waits.
    const focus = (e: FocusEvent) => {
      const s = slips.find((one) => one.el === e.target);
      if (!s) return;
      slipEls.forEach((el) => { el.tabIndex = el === s.el ? 0 : -1; });
      if (!s.el.matches(":focus-visible")) return; // a click or a tap, so nothing should move
      const lane = lanes[s.lane];
      const away = rest(s) - (W - wide) / 2;
      lane.goal = lane.offset + away;
      if (!moving) { lane.offset = lane.goal; draw(); }
    };
    const blur = () => { for (const lane of lanes) lane.goal = null; };
    const key = (e: KeyboardEvent) => {
      const s = slips.find((one) => one.el === e.target);
      if (!s || !e.key.startsWith("Arrow")) return;
      e.preventDefault();
      const own = slips.filter((one) => one.lane === s.lane), n = own.indexOf(s);
      const across = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      const other = (s.lane + (e.key === "ArrowDown" ? 1 : -1) + lanes.length) % lanes.length;
      const next = across ? own[(n + across + own.length) % own.length] : slips.find((one) => one.lane === other);
      next?.el.focus({ preventScroll: true });
    };

    box.addEventListener("pointerdown", press); box.addEventListener("pointerleave", leave);
    box.addEventListener("click", click, true); box.addEventListener("dragstart", still);
    box.addEventListener("focusin", focus); box.addEventListener("focusout", blur); box.addEventListener("keydown", key);
    addEventListener("pointermove", move); addEventListener("pointerup", release); addEventListener("pointercancel", release);
    return () => {
      stop(); resize.disconnect();
      memory.current = new Map(slips.map((s) => [linkOf(s), { x: s.x }]));
      currents.forEach((c, i) => offsets.current.set(c.id, lanes[i].offset));
      for (const s of slips) delete s.el.dataset.held;
      box.removeEventListener("pointerdown", press); box.removeEventListener("pointerleave", leave);
      box.removeEventListener("click", click, true); box.removeEventListener("dragstart", still);
      box.removeEventListener("focusin", focus); box.removeEventListener("focusout", blur); box.removeEventListener("keydown", key);
      removeEventListener("pointermove", move); removeEventListener("pointerup", release); removeEventListener("pointercancel", release);
    };
  }, [currents, moving]);

  if (!currents.length) return null;
  return (
    <section className="river-part" aria-label="Older headlines">
      <div className="river-note">
        <Words>You may have missed</Words>
        <p>Older stories, drifting by. Drag the water, flick a slip, or click it to open the page. All of them are in the feed too.</p>
        {moving && <button className="btn" onClick={() => setPaused(!paused)}>{paused ? "Let it flow" : "Hold the river still"}</button>}
      </div>
      <div className="river" ref={river} role="group" aria-label="Headlines by current. Use the arrow keys to move between them."
        style={{ "--lanes": currents.length } as React.CSSProperties}>
        <svg aria-hidden="true"><path className="water" />{currents.map((c) => <path key={c.id} className="stream" />)}</svg>
        {currents.map((c) => <p className="current-name" key={c.id}>{c.name}</p>)}
        {currents.flatMap((c, lane) => c.items.map((item) => {
          const marked = fresh.includes(item.link);
          return (
            <a className={`slip${marked ? " fresh" : ""}`} key={item.link} data-lane={lane} href={item.link} target="_blank" rel="noreferrer" title={item.title} tabIndex={-1}>
              <span>{marked && <><mark>New</mark>{" "}</>}{item.date ? easternDate(item.date) : "No date given"}, {nameOf(item.source)}</span>
              <b>{item.title}</b>
            </a>
          );
        }))}
      </div>
    </section>
  );
}
