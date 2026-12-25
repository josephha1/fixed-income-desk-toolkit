"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { startEngine } from "@/lib/engine";
import { animateWhileVisible, openSite, useMotion } from "@/lib/motion";

const LONGEST = 9000; // never keep anyone waiting longer than this
const PATIENCE = 2500; // after this many milliseconds the seal hurries, so it never adds to a long wait
const RING_TIME = 0.55; // seconds to weave one ring of the seal, or half that once Python is ready
const OPEN_TIME = 0.8; // seconds for the seal to open into the page

// The real stages, in the same words as lib/engine.ts. Each one weaves a ring of the seal.
const STAGES = ["Fetching the pricing models", "Starting Python in your browser", "Loading the bond math"];
// Each ring: its middle and wave height as a share of the seal, number of petals, strands and color.
const RINGS = [
  { middle: 0.83, wave: 0.14, petals: 24, strands: 14, color: "#6fae92" },
  { middle: 0.58, wave: 0.17, petals: 12, strands: 18, color: "#ffffff" },
  { middle: 0.3, wave: 0.15, petals: 8, strands: 16, color: "#b7e32e" },
];

// Private browsing can block storage. The site should still open.
function seen() { try { return sessionStorage.getItem("opened") != null; } catch { return false; } }
function remember() { try { sessionStorage.setItem("opened", "yes"); } catch { /* it will show again next time */ } }

/** A dark sheet with a flower-shaped hole. The hole starts closed and grows until the sheet is gone. */
function sheet(hole: number) {
  const width = innerWidth, height = innerHeight, x = width / 2, y = height * 0.44;
  let path = `M0 0H${width}V${height}H0Z`;
  for (let i = 0; hole > 0 && i <= 144; i++) {
    const angle = (i / 144) * Math.PI * 2, r = hole * (1 + 0.09 * Math.sin(12 * angle));
    path += `${i ? "L" : "M"}${(x + r * Math.cos(angle)).toFixed(1)} ${(y + r * Math.sin(angle)).toFixed(1)}`;
  }
  return path + "Z";
}

/** Opening screen. It warms up Python once per visit, so every tool is ready afterwards. */
export default function Loader() {
  const [stage, setStage] = useState(-1);
  const [woven, setWoven] = useState(false);
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);
  const moving = useMotion();
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(stage);
  latest.current = ready ? STAGES.length : stage;
  const started = useRef(0);
  const late = () => performance.now() - started.current > PATIENCE;

  // Later pages of a visit have no opening screen, so what is on screen stays put.
  useLayoutEffect(() => { if (seen()) openSite({ plain: true }); }, []);
  useEffect(() => { if (done) openSite(); }, [done]);

  // Warm up Python and keep count of the stages.
  useEffect(() => {
    if (seen()) { setGone(true); void startEngine().catch(() => {}); return; }
    let active = true;
    started.current = performance.now();
    const finish = () => {
      if (!active) return;
      active = false;
      remember();
      setDone(true);
    };
    const limit = setTimeout(finish, LONGEST);
    startEngine((text) => active && setStage(STAGES.indexOf(text))).then(() => active && setReady(true), finish);
    addEventListener("keydown", finish, { once: true });
    return () => { active = false; clearTimeout(limit); removeEventListener("keydown", finish); };
  }, []);

  // Weave the seal. A ring starts only when its loading stage has started.
  useEffect(() => {
    if (gone) return;
    const canvas = box.current!.querySelector("canvas")!, pen = canvas.getContext("2d")!;
    const steps = 480, progress = RINGS.map(() => 0);
    let size = 0;
    const stop = animateWhileVisible(box.current!, (dt) => {
      if (!size) {
        size = canvas.width = canvas.height = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio));
        pen.lineWidth = Math.max(0.7, size / 1000);
      }
      const n = progress.findIndex((p) => p < 1);
      if (n < 0) { stop(); setWoven(true); return; }
      if (moving && n > latest.current) return; // wait for the next real stage
      const { middle, wave, petals, strands, color } = RINGS[n];
      const from = Math.round(progress[n] * steps);
      progress[n] = moving ? Math.min(1, progress[n] + (dt / RING_TIME) * (latest.current < STAGES.length ? 1 : late() ? 8 : 2)) : 1;
      const until = Math.round(progress[n] * steps);
      pen.strokeStyle = color;
      for (let s = 0; s < strands; s++) {
        const shift = (s / strands) * Math.PI * 2;
        pen.beginPath();
        // Every strand starts at its own angle, so the ring closes from all sides at once.
        for (let i = from; i <= until; i++) {
          const angle = (i / steps) * Math.PI * 2 + shift;
          const r = (size / 2) * (middle + wave * (0.8 * Math.sin(petals * angle + shift) + 0.2 * Math.sin(2 * petals * angle - shift)));
          pen.lineTo(size / 2 + r * Math.cos(angle), size / 2 + r * Math.sin(angle));
        }
        pen.stroke();
      }
    });
    return stop;
  }, [moving, gone]);

  // Python is ready and the seal is whole, so open.
  useEffect(() => {
    if (!ready || (moving && !woven)) return;
    const pause = setTimeout(() => { remember(); setDone(true); }, moving && !late() ? 250 : 0);
    return () => clearTimeout(pause);
  }, [ready, woven, moving]);

  // The seal opens into the page.
  useEffect(() => {
    if (!done || gone) return;
    if (!moving) { setGone(true); return; }
    const path = box.current!.querySelector("path")!, reach = Math.hypot(innerWidth, innerHeight);
    const late = setTimeout(() => setGone(true), OPEN_TIME * 1000 + 700); // in case frames stop coming
    const stop = animateWhileVisible(box.current!, (_, time) => {
      const t = Math.min(1, time / OPEN_TIME);
      path.setAttribute("d", sheet(reach * t * t * t + 40 * t));
      if (t === 1) { stop(); setGone(true); }
    });
    return () => { stop(); clearTimeout(late); };
  }, [done, gone, moving]);

  if (gone) return null;
  const now = Math.max(0, stage);
  return (
    <div className={`loader${done ? " done" : ""}`} ref={box}>
      {/* A huge plain sheet until the hole opens, so it fits any window */}
      <svg className="sheet" aria-hidden="true"><path d="M0 0H9999V9999H0Z" fillRule="evenodd" /></svg>
      <div className="seal"><canvas aria-hidden="true" /></div>
      <strong>Desk Toolkit</strong>
      <ol aria-hidden="true">
        {STAGES.map((text, i) => (
          <li key={text} className={ready || i < now ? "past" : i === now ? "now" : ""}>{text}</li>
        ))}
      </ol>
      <p className="unseen" role="status">{ready ? "Ready" : STAGES[now]}</p>
      <button type="button" onClick={() => { remember(); openSite(); setGone(true); }}>Skip</button>
    </div>
  );
}
