"use client";

import { useEffect, useMemo, useRef } from "react";
import Roll, { useChange } from "./Roll";
import TinyCandle, { candleScale } from "./TinyCandle";
import { formatDate } from "@/lib/format";
import { credit, describeMove, describeWeek, readLine, readSofr, type Figure } from "@/lib/live";
import type { Market } from "@/lib/market";
import { animateWhileVisible, useMotion } from "@/lib/motion";
import { useMarket } from "@/lib/useFigures";

const month = new Date(credit.date + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

type Item = { name: string; value: string; move?: number | null; date?: string; week?: Figure["week"] };

function readItems(market: Market): Item[] {
  const { latest, sofr, target } = market;
  const line = (id: string, name: string, unit?: "bp") => {
    const item = readLine(market, id, name, "", unit);
    return { ...item, date: item.date === latest.date ? undefined : formatDate(item.date) }; // the ribbon starts with the date of the close
  };
  return [
    { name: "Treasury close", value: formatDate(latest.date) },
    ...["3M", "2Y", "5Y", "10Y", "30Y"].map((t) => line(t.toLowerCase(), `UST ${t}`)),
    line("2s10s", "2s10s", "bp"), line("5s30s", "5s30s", "bp"),
    line("real10y", "10Y real yield"), line("breakeven10y", "10Y breakeven"),
    { ...readSofr(market), date: formatDate(sofr.date) },
    { name: "Fed target", value: `${target.low.toFixed(2)}–${target.high.toFixed(2)}%`, date: formatDate(target.date) },
    { name: "Corporate spread", value: `${Math.round(credit.spread)} bp`, date: month },
    { name: "Small candles", value: "this week so far", date: "filled is up, hollow is down" },
  ];
}

function say(move: number) {
  return move === 0 ? "unchanged from the trading day before" : `${move > 0 ? "up" : "down"} ${Math.abs(move)} basis points from the trading day before`;
}

// The ribbon is a sine wave. One full wave is LENGTH pixels long and rises HEIGHT pixels each way.
const LENGTH = 640, HEIGHT = 8, WAVES = 9;
const c = (HEIGHT * 4) / 3; // the handle height that makes a curve peak at HEIGHT
const WAVE = `M0 0${`c116.5 ${-c} 203.5 ${-c} 320 0c116.5 ${c} 203.5 ${c} 320 0`.repeat(WAVES)}`;

/** The tape: every number is real, with its change since the previous trading day. It rides a waving banknote ribbon. */
export default function Ticker() {
  const box = useRef<HTMLDivElement>(null);
  const moving = useMotion();
  const market = useMarket(), { latest, before, sofr, target, weeks } = market;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const items = useMemo(() => readItems(market), [latest, before, sofr, target, weeks]), scale = candleScale(items);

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
    <div className="tape" ref={box} role="region" tabIndex={0} aria-label="Latest market levels. Left and right arrow keys move the ribbon.">
      <ul className="unseen">
        {items.map(({ name, value, move, date, week }) => (
          <li key={name}>{name}: {value}{move != null && `, ${say(move)}`}{date && `, ${date}`}{week && `, ${describeWeek(week)}`}</li>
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
        {[0, 1, 2].flatMap((copy) => items.map((item) => <Rider key={copy + item.name} item={item} scale={scale} />))}
      </div>
    </div>
  );
}

/** One figure on the ribbon. A lime panel slides across behind it, once, when its number has changed. */
function Rider({ item: { name, value, move, date, week }, scale }: { item: Item; scale: number }) {
  const old = useChange(value);
  return (
    <span data-new={old != null || undefined}>
      {week && <TinyCandle week={week} scale={scale} />}
      {name} <b><Roll from={old} to={value} /></b>{move != null && <em>{describeMove(move)}</em>}{date && <em>{date}</em>}
    </span>
  );
}
