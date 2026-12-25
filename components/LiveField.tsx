"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { describeCheck, useClock } from "./Freshness";
import Roll, { useChange } from "./Roll";
import TinyCandle, { candleScale } from "./TinyCandle";
import { formatDate } from "@/lib/format";
import { describeMove, describeWeek, type Figure } from "@/lib/live";
import { animateWhileVisible, useMotion, useReveal } from "@/lib/motion";
import { useMarket } from "@/lib/useFigures";

type Ball = { x: number; y: number; vx: number; vy: number; r: number; held: boolean };
type Box = { left: number; top: number; right: number; bottom: number };

const SIZES = [1.18, 1.3, 1, 0.95, 0.92, 1.05, 1.1, 1.08, 0.98, 1.1, 1.05, 0.98]; // how large each figure is next to the others
const ON_PHONE = 6; // a phone shows the first six
const SMALLEST = 40; // pixels from the middle to the edge of an ordinary figure

/** One box for each line of the title and one for the text below it, measured from the corner of the field.
    It reads the layout, so the words can still be on their way in. */
function boxesOfWords(field: HTMLElement, wrap: HTMLElement): Box[] {
  const lines = new Map<string, Box>(), range = document.createRange();
  const x = wrap.offsetLeft - field.offsetLeft, y = wrap.offsetTop - field.offsetTop;
  for (const text of [...wrap.children] as HTMLElement[]) {
    const words = [...text.querySelectorAll<HTMLElement>(".word")];
    range.selectNodeContents(text);
    for (const part of words.length ? words : [text]) {
      const wide = words.length ? part.offsetWidth : range.getBoundingClientRect().width;
      const box = { left: x + part.offsetLeft, top: y + part.offsetTop, right: x + part.offsetLeft + wide, bottom: y + part.offsetTop + part.offsetHeight };
      const line = lines.get(text.tagName + box.top);
      lines.set(text.tagName + box.top, line ? { ...line, right: Math.max(line.right, box.right) } : box);
    }
  }
  return [...lines.values()];
}

/** Real market figures that drift, bump into each other and can be thrown. A click opens the page behind the number. */
export default function LiveField() {
  const list = useRef<HTMLUListElement>(null);
  const moving = useMotion();
  const market = useMarket(), now = useClock(), { figures } = market, scale = candleScale(figures);
  useReveal(list);

  useEffect(() => {
    const field = list.current!, items = [...field.children] as HTMLElement[];
    const title = field.parentElement!.querySelector<HTMLElement>(".wrap")!, note = field.nextElementSibling as HTMLElement;
    const balls: Ball[] = items.map((_, i) => ({ x: 0, y: 0, vx: Math.cos(i * 2.4) * 16, vy: Math.sin(i * 2.4) * 16, r: 0, held: false }));
    let width = 0, floor = 0, shown = 0;
    let words: Box[] = []; // the figures never enter these
    let known = ""; // the sizes of the last layout, so that nothing jumps when none has changed
    const pointer = { x: -999, y: -999 };

    function place(ball: Ball, i: number) {
      items[i].style.transform = `translate(${ball.x - ball.r}px, ${ball.y - ball.r}px)`;
    }

    function measure() {
      width = field.clientWidth;
      floor = note.offsetTop - field.offsetTop - 10; // the small print stays free too
      const phone = width < 960, lines = boxesOfWords(field, title), right = Math.max(...lines.map((b) => b.right));
      if (phone) words = [{ left: 0, top: 0, right: width, bottom: Math.max(...lines.map((b) => b.bottom)) }]; // everything goes below the text
      else if (right < width * 0.6) words = [{ left: 0, top: 0, right, bottom: floor }]; // everything goes to its right
      // A wide title leaves too little room there, so the figures also float above it. A gap too small for a figure is closed.
      else words = lines.map((b) => ({
        left: 0, top: b.top < 2 * SMALLEST + 24 ? 0 : b.top, right: width - b.right < 2 * SMALLEST + 24 ? width : b.right,
        bottom: floor - b.bottom < 2 * SMALLEST + 24 ? floor : b.bottom,
      }));
      words = words.map((b) => ({ left: b.left, top: b.top - 16, right: b.right + 16, bottom: b.bottom + 14 }));

      const sizes = JSON.stringify([width, floor, words]);
      if (sizes === known) return;
      known = sizes;

      const taken = words.reduce((sum, b) => sum + (Math.min(width, b.right) - b.left) * (Math.min(floor, b.bottom) - Math.max(0, b.top)), 0);
      const room = Math.max(0, width * floor - taken), spots = emptySpots();
      // As many figures as fit, a little smaller if they must be. Each starts near its own empty spot and is pushed clear of the rest.
      fit: for (shown = phone ? ON_PHONE : items.length; shown > 1; shown--) {
        for (let size = Math.min(74, Math.sqrt((room * 0.44) / (shown * Math.PI))); size >= SMALLEST; size *= 0.94) {
          balls.forEach((ball, i) => Object.assign(ball, spots[i], { r: size * SIZES[i] }));
          for (let n = 0; n < 200; n++) keepApart();
          if (tidy()) break fit;
        }
      }
      items.forEach((item, i) => {
        item.hidden = i >= shown;
        item.style.setProperty("--wide", `${balls[i].r * 2}px`);
        place(balls[i], i);
      });
    }

    /** Points spread evenly over the free space: each one is as far as possible from the walls, the words and the points before it. */
    function emptySpots() {
      const spots: { x: number; y: number }[] = [];
      for (let i = 0; i < items.length; i++) {
        let most = -1, best = { x: width / 2, y: floor / 2 };
        for (let x = 20; x < width; x += 22) for (let y = 20; y < floor; y += 22) {
          let free = Math.min(x, width - x, y, floor - y);
          for (const b of words) free = Math.min(free, Math.hypot(x - Math.max(b.left, Math.min(x, b.right)), y - Math.max(b.top, Math.min(y, b.bottom))));
          for (const spot of spots) free = Math.min(free, Math.hypot(x - spot.x, y - spot.y) / 2);
          if (free > most) { most = free; best = { x, y }; }
        }
        spots.push(best);
      }
      return spots;
    }
    /** True when no figure touches another one, the words or a wall. */
    function tidy() {
      return live().every((a, i, all) => a.x >= a.r - 1 && a.x <= width - a.r + 1 && a.y >= a.r - 1 && a.y <= floor - a.r + 1
        && all.slice(i + 1).every((b) => Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r)
        && words.every((w) => Math.hypot(a.x - Math.max(w.left, Math.min(a.x, w.right)), a.y - Math.max(w.top, Math.min(a.y, w.bottom))) >= a.r - 1));
    }

    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(field);
    resize.observe(title);
    let gone = false;
    void document.fonts.ready.then(() => { if (!gone) measure(); }); // the title grows when its own font arrives

    function live() { return balls.slice(0, shown); }
    function keepApart() {
      const all = live();
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, gap = Math.hypot(dx, dy) || 1, overlap = a.r + b.r + 6 - gap;
        if (overlap <= 0) continue;
        const nx = dx / gap, ny = dy / gap;
        if (!a.held) { a.x -= nx * overlap / 2; a.y -= ny * overlap / 2; }
        if (!b.held) { b.x += nx * overlap / 2; b.y += ny * overlap / 2; }
        const push = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (push > 0) { a.vx -= push * nx; a.vy -= push * ny; b.vx += push * nx; b.vy += push * ny; }
      }
      for (const b of all) {
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
        if (b.x > width - b.r) { b.x = width - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); }
        if (b.y > floor - b.r) { b.y = floor - b.r; b.vy = -Math.abs(b.vy); }
        // Last, so nothing can push a figure over the words. A few times, because leaving one line may lead into the next.
        for (let n = 0; n < 4; n++) for (const box of words) bounceOff(b, box);
      }
    }
    function bounceOff(b: Ball, box: Box) {
      const x = Math.max(box.left, Math.min(b.x, box.right)), y = Math.max(box.top, Math.min(b.y, box.bottom));
      let nx = b.x - x, ny = b.y - y;
      const away = Math.hypot(nx, ny);
      if (away >= b.r) return;
      if (away > 0) { nx /= away; ny /= away; b.x = x + nx * b.r; b.y = y + ny * b.r; }
      else { // thrown right into the words: it leaves by the nearest side
        const up = b.y - box.top, down = box.bottom - b.y, out = box.right - b.x, least = Math.min(box.top > 0 ? up : Infinity, box.bottom < floor ? down : Infinity, out);
        nx = least === out ? 1 : 0; ny = least === out ? 0 : least === up ? -1 : 1;
        if (nx) b.x = box.right + b.r; else b.y = ny < 0 ? box.top - b.r : box.bottom + b.r;
      }
      const into = b.vx * nx + b.vy * ny;
      if (into < 0) { b.vx -= 2 * into * nx; b.vy -= 2 * into * ny; }
    }

    function step(dt: number, time: number) {
      live().forEach((b, i) => {
        if (b.held) return;
        b.vx += Math.cos(time * 0.5 + i * 1.7) * 9 * dt;
        b.vy += Math.sin(time * 0.6 + i * 2.3) * 9 * dt;
        const dx = b.x - pointer.x, dy = b.y - pointer.y, away = Math.hypot(dx, dy) || 1;
        if (away > b.r && away < b.r + 70) { b.vx += (dx / away) * 90 * dt; b.vy += (dy / away) * 90 * dt; }
        const speed = Math.hypot(b.vx, b.vy), calm = speed > 34 ? Math.exp(-1.6 * dt) : 1; // a throw slows back to a drift
        b.vx *= calm; b.vy *= calm;
        b.x += b.vx * dt; b.y += b.vy * dt;
      });
      keepApart();
      balls.forEach(place);
    }
    const stop = moving ? animateWhileVisible(field, step) : () => {};

    // Drag and throw
    let grabbed = -1, dragged = false, lastX = 0, lastY = 0, lastTime = 0;
    const at = (e: PointerEvent) => { const box = field.getBoundingClientRect(); return { x: e.clientX - box.left, y: e.clientY - box.top }; };
    const down = (e: PointerEvent) => {
      grabbed = items.findIndex((item) => item.contains(e.target as Node));
      dragged = false; ({ x: lastX, y: lastY } = at(e)); lastTime = e.timeStamp;
    };
    const move = (e: PointerEvent) => {
      const { x, y } = at(e);
      pointer.x = x; pointer.y = y;
      if (grabbed < 0) return;
      const b = balls[grabbed], dx = x - lastX, dy = y - lastY;
      if (!dragged && Math.hypot(dx, dy) < 6) return;
      dragged = b.held = true;
      const dt = Math.max(8, e.timeStamp - lastTime) / 1000;
      b.vx = Math.max(-900, Math.min(900, dx / dt)); b.vy = Math.max(-900, Math.min(900, dy / dt));
      b.x += dx; b.y += dy; lastX = x; lastY = y; lastTime = e.timeStamp;
      if (!moving) { keepApart(); balls.forEach(place); }
    };
    const up = () => { if (grabbed >= 0) balls[grabbed].held = false; grabbed = -1; };
    const click = (e: MouseEvent) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } };
    const noDrag = (e: Event) => e.preventDefault();
    field.addEventListener("pointerdown", down);
    field.addEventListener("click", click, true);
    field.addEventListener("dragstart", noDrag);
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    return () => {
      gone = true; stop(); resize.disconnect();
      field.removeEventListener("pointerdown", down);
      field.removeEventListener("click", click, true);
      field.removeEventListener("dragstart", noDrag);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    };
  }, [moving]);

  return (
    <>
      <ul className="field-live" ref={list} aria-label="Latest market figures">
        {figures.map((figure, i) => <li key={figure.name}><Bubble figure={figure} loud={i === 1} scale={scale} /></li>)}
      </ul>
      <p className="field-note">
        {/* The first sentence only, because there is room for one line. components/Freshness.tsx tells the rest */}
        <span><b>Close of {formatDate(market.latest.date)}.</b> {describeCheck(market, "treasury", now).split(/(?<=\.) /)[0]}</span>
        <span>This week so far: <i className="candle up" />up <i className="candle" />down</span>
      </p>
    </>
  );
}

function Bubble({ figure, loud, scale }: { figure: Figure; loud: boolean; scale: number }) {
  const { name, value, move, href, date, week } = figure, old = useChange(value);
  const about = `${name}, ${formatDate(date)}${week ? `, ${describeWeek(week)}` : ""}`;
  return (
    <Link className={`bubble${loud ? " loud" : ""}`} href={href} title={about}>
      <span>{name.split(/(?= Treasury$)/).map((part, i) => (i ? <span key={part}>{part}</span> : part))}</span>
      <b>{week && <TinyCandle week={week} scale={scale} />}<span className="number"><Roll from={old} to={value} /></span></b>
      {move != null && <em>{describeMove(move)}</em>}
      {week && <span className="unseen">, {describeWeek(week)}</span>}
      {/* A ring draws itself around the figure, once, when its number has changed */}
      {old != null && <svg className="circled" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48.5" pathLength={1} /></svg>}
    </Link>
  );
}
