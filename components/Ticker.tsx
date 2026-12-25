"use client";

import { useEffect, useRef } from "react";
import { comparisons, latest } from "@/lib/data";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { animateWhileVisible, useMotion } from "@/lib/motion";
import markets from "@/data/markets.json";

const before = comparisons[0].curve;
const funding = markets.funding[markets.funding.length - 1];
const credit = markets.premium[markets.premium.length - 1];
const month = new Date(credit.date + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

type Item = { name: string; value: string; move?: number; date?: string };
const ITEMS: Item[] = [
  { name: "Treasury close", value: formatDate(latest.date) },
  ...["3M", "2Y", "5Y", "10Y", "30Y"].map((t) => ({
    name: `UST ${t}`, value: formatYield(latest.yields[t]),
    move: ((latest.yields[t] ?? 0) - (before.yields[t] ?? 0)) * 100,
  })),
  ...["2s10s", "5s30s"].map((s) => ({
    name: s, value: formatBp(latest.slopes[s] ?? 0), move: (latest.slopes[s] ?? 0) - (before.slopes[s] ?? 0),
  })),
  { name: "SOFR", value: formatYield(funding.sofr), date: formatDate(funding.date) },
  { name: "Fed target", value: `${funding.low.toFixed(2)}–${funding.high.toFixed(2)}%`, date: formatDate(funding.date) },
  { name: "Corporate spread", value: `${credit.spread} bp`, date: month },
];

function describe(move: number) {
  const size = Math.abs(Math.round(move));
  return size === 0 ? "unch" : `${move > 0 ? "▲" : "▼"} ${size} bp`;
}
function say(move: number) {
  const size = Math.abs(Math.round(move));
  return size === 0 ? "unchanged from the trading day before" : `${move > 0 ? "up" : "down"} ${size} basis points from the trading day before`;
}

// The ribbon is a sine wave. One full wave is LENGTH pixels long and rises HEIGHT pixels each way.
const LENGTH = 640, HEIGHT = 8, WAVES = 9;
const c = (HEIGHT * 4) / 3; // the handle height that makes a curve peak at HEIGHT
const WAVE = `M0 0${`c116.5 ${-c} 203.5 ${-c} 320 0c116.5 ${c} 203.5 ${c} 320 0`.repeat(WAVES)}`;

/** The tape: every number is real, with its change since the previous trading day. It rides a waving banknote ribbon. */
export default function Ticker() {
  const box = useRef<HTMLDivElement>(null);
  const moving = useMotion();

  useEffect(() => {
    const tape = box.current!, ribbon = tape.querySelector<SVGGElement>(".ribbon g")!;
    const items = [...tape.querySelectorAll<HTMLElement>(".riders > span")];
    let places: number[] = [], widths: number[] = [], total = 1;
    let along = 0, phase = 0, speed = 1, resting = false, drag: { x: number } | null = null;

    function draw() {
      ribbon.setAttribute("transform", `translate(${-(((phase % LENGTH) + LENGTH) % LENGTH)} 36)`);
      items.forEach((item, i) => {
        // Items that leave on the left come back on the right.
        const x = ((((places[i] + along) % total) + total) % total) - 260;
        const angle = ((x + widths[i] / 2 + phase) * 2 * Math.PI) / LENGTH;
        const y = -HEIGHT * Math.sin(angle), tilt = Math.atan((-HEIGHT * 2 * Math.PI * Math.cos(angle)) / LENGTH);
        item.style.transform = `translate(${(x - places[i]).toFixed(2)}px, ${y.toFixed(2)}px) rotate(${tilt.toFixed(4)}rad)`;
      });
    }
    function measure() {
      places = items.map((item) => item.offsetLeft);
      widths = items.map((item) => item.offsetWidth);
      total = places[places.length - 1] + widths[widths.length - 1];
      draw();
    }
    const resize = new ResizeObserver(measure);
    resize.observe(tape.querySelector(".riders")!);

    // It slows to a stop under the pointer or with keyboard focus, so the figures can be read.
    const stop = moving ? animateWhileVisible(tape, (dt) => {
      speed += ((resting || drag ? 0 : 1) - speed) * (1 - Math.exp(-dt * 6));
      if (speed < 0.002) return;
      along -= 30 * speed * dt; phase += 60 * speed * dt;
      draw();
    }) : () => {};

    const listen = new AbortController(), options = { signal: listen.signal };
    tape.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") resting = true; }, options);
    tape.addEventListener("pointerleave", () => { resting = tape.matches(":focus-visible"); }, options);
    tape.addEventListener("focus", () => { resting ||= tape.matches(":focus-visible"); }, options);
    tape.addEventListener("blur", () => { resting = false; }, options);
    tape.addEventListener("pointerdown", (e) => { drag = { x: e.clientX }; }, options);
    addEventListener("pointermove", (e) => {
      if (!drag) return;
      along += e.clientX - drag.x; drag.x = e.clientX; draw();
    }, options);
    addEventListener("pointerup", () => { drag = null; }, options);
    addEventListener("pointercancel", () => { drag = null; }, options);
    tape.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault(); along += e.key === "ArrowLeft" ? 80 : -80; draw();
    }, options);
    return () => { stop(); resize.disconnect(); listen.abort(); };
  }, [moving]);

  return (
    <div className="tape" ref={box} role="group" tabIndex={0} aria-label="Latest market levels. Left and right arrow keys move the ribbon.">
      <ul className="unseen">
        {ITEMS.map(({ name, value, move, date }) => (
          <li key={name}>{name}: {value}{move != null && `, ${say(move)}`}{date && `, ${date}`}</li>
        ))}
      </ul>
      {/* The same curve drawn five times, each a little thinner, makes the printed border */}
      <svg className="ribbon" aria-hidden="true" width={LENGTH * WAVES} height="72">
        <defs><path id="tape-wave" d={WAVE} /></defs>
        <g transform="translate(0 36)">
          <use href="#tape-wave" stroke="#b7e32e" strokeWidth="44" />
          <use href="#tape-wave" stroke="#06291c" strokeWidth="41" />
          <use href="#tape-wave" stroke="#e6eee1" strokeWidth="39" />
          <use href="#tape-wave" stroke="#06291c" strokeWidth="36" strokeDasharray="1 3" />
          <use href="#tape-wave" stroke="#e6eee1" strokeWidth="29" />
        </g>
      </svg>
      <div className="riders" aria-hidden="true">
        {[0, 1, 2].flatMap((copy) => ITEMS.map(({ name, value, move, date }) => (
          <span key={copy + name}>
            {name} <b>{value}</b>{move != null && <em>{describe(move)}</em>}{date && <em>{date}</em>}
          </span>
        )))}
      </div>
    </div>
  );
}
