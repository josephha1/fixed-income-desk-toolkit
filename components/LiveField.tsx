"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { describeMove } from "@/lib/live";
import { formatDate } from "@/lib/format";
import { animateWhileVisible, useMotion, useReveal } from "@/lib/motion";
import { useFigures } from "@/lib/useFigures";

type Ball = { x: number; y: number; vx: number; vy: number; r: number; held: boolean };

/** Real market figures that drift, bump into each other and can be thrown. A click opens the page behind the number. */
export default function LiveField() {
  const list = useRef<HTMLUListElement>(null);
  const moving = useMotion();
  const figures = useFigures();
  useReveal(list);

  useEffect(() => {
    const field = list.current!, items = [...field.children] as HTMLElement[];
    const title = field.parentElement!.querySelector<HTMLElement>(".wrap")!;
    const balls: Ball[] = [];
    let width = 0, height = 0, wall = { right: 0, bottom: 0, side: true };
    const pointer = { x: -999, y: -999 };

    function place(ball: Ball, i: number) {
      items[i].style.transform = `translate(${ball.x - ball.r}px, ${ball.y - ball.r}px)`;
    }
    function measure() {
      width = field.clientWidth; height = field.clientHeight;
      const phone = width < 960;
      // Keep the figures off the words: right of the title on a computer, below it on a phone.
      const words = [...title.children].map((c) => (c as HTMLElement));
      const range = document.createRange();
      let right = 0;
      for (const w of words) { range.selectNodeContents(w); right = Math.max(right, range.getBoundingClientRect().right - field.getBoundingClientRect().left); }
      wall = phone ? { right: 0, bottom: title.offsetTop + title.offsetHeight + 12, side: false } : { right: Math.min(right + 16, width * 0.7), bottom: 0, side: true };
      const shown = phone ? 6 : items.length;
      const roomX = width - wall.right, roomY = height - wall.bottom;
      const size = Math.max(40, Math.min(74, Math.sqrt((roomX * roomY * 0.42) / (shown * Math.PI))));
      items.forEach((item, i) => {
        item.hidden = i >= shown;
        const r = size * [1.18, 1.3, 0.95, 0.9, 0.85, 1.05, 0.95, 1.1, 1.05, 0.95][i % 10];
        const ball = balls[i] ??= { x: 0, y: 0, vx: Math.cos(i * 2.4) * 16, vy: Math.sin(i * 2.4) * 16, r, held: false };
        const columns = Math.max(2, Math.round(Math.sqrt((shown * roomX) / roomY)));
        ball.r = r;
        ball.x = wall.right + ((i % columns) + 0.5) * (roomX / columns);
        ball.y = wall.bottom + (Math.floor(i / columns) + 0.5) * (roomY / Math.ceil(shown / columns));
        item.style.width = item.style.height = `${r * 2}px`;
        place(ball, i);
      });
      balls.length = items.length;
    }
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(field);

    const live = () => balls.filter((_, i) => !items[i].hidden);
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
        if (b.x < wall.right + b.r) { b.x = wall.right + b.r; b.vx = Math.abs(b.vx); }
        if (b.x > width - b.r) { b.x = width - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y < wall.bottom + b.r) { b.y = wall.bottom + b.r; b.vy = Math.abs(b.vy); }
        if (b.y > height - b.r - 24) { b.y = height - b.r - 24; b.vy = -Math.abs(b.vy); }
      }
    }
    // Settle any overlap before the first frame, so the still version is tidy too.
    for (let n = 0; n < 60; n++) keepApart();
    balls.forEach(place);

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
      stop(); resize.disconnect();
      field.removeEventListener("pointerdown", down);
      field.removeEventListener("click", click, true);
      field.removeEventListener("dragstart", noDrag);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    };
  }, [moving]);

  return (
    <ul className="field-live" ref={list} aria-label="Latest market figures">
      {figures.map((f, i) => (
        <li key={f.name}>
          <Link className={`bubble${i === 1 ? " loud" : ""}`} href={f.href} title={`${f.name}, ${formatDate(f.date)}`}>
            <span>{f.name}</span><b>{f.value}</b>{f.move != null && <em>{describeMove(f.move)}</em>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
