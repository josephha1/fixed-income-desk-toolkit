"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatDate, formatYield } from "@/lib/format";
import { animateWhileVisible, useMotion } from "@/lib/motion";

type Funding = { date: string; sofr: number; low: number; high: number };
type Premium = { date: string; spread: number };
type Distress = { date: string; ig: number; hy: number };

const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const bp = (v: number) => `${Math.round(v * 10) / 10} bp`;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
function ordinal(n: number) {
  const end = n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${end}`;
}
/** The share of all readings at or below this one, from 0 to 100. Same rule as percentile() in analytics/money_and_credit.py. */
const percentile = (all: number[], value: number) => Math.round((100 * all.filter((v) => v <= value).length) / all.length);
/** Position of the row that scores highest. */
const most = <T,>(rows: T[], score: (row: T) => number) => rows.reduce((best, row, i) => (score(row) > score(rows[best]) ? i : best), 0);

/** Moves a list of numbers smoothly to new targets and calls draw with them. It ends exactly on the targets.
    Set always for a drawing that keeps moving after the numbers have arrived. */
function useGlide(targets: number[], draw: (values: number[], dt: number, time: number) => void, always = false) {
  const box = useRef<HTMLDivElement>(null), values = useRef(targets), clock = useRef(0);
  const moving = useMotion();
  const painter = useRef(draw);
  painter.current = draw;
  const key = targets.join();
  useEffect(() => {
    if (!moving) { values.current = targets; painter.current(targets, 0, clock.current); return; }
    const from = values.current, began = performance.now();
    let arrived = false;
    return animateWhileVisible(box.current!, (dt) => {
      if (arrived && !always) return;
      clock.current += dt; // kept between dates, so a wave does not jump when you pick another one
      // Measured on the clock and not in frames, so a slow computer also arrives in under a second.
      const seconds = (performance.now() - began) / 1000, left = seconds > 0.9 ? 0 : Math.exp(-9 * seconds);
      arrived = left === 0;
      values.current = targets.map((target, i) => target + (from[i] - target) * left);
      painter.current(values.current, dt, clock.current);
    });
    // key stands for the targets
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, moving, always]);
  return box;
}

/** A date slider with shortcuts. It works with a mouse, a finger or the arrow keys. */
function Dates({ label, count, at, set, text, jumps, latest }: {
  label: string; count: number; at: number; set: (i: number) => void; text: string; jumps: [string, number][]; latest: string;
}) {
  const buttons: [string, number][] = [...jumps, [`Latest: ${latest}`, count - 1]];
  return (
    <div className="dates">
      <input type="range" min={0} max={count - 1} value={at} aria-label={label} aria-valuetext={text} onChange={(e) => set(Number(e.target.value))} />
      <div className="switch">
        {buttons.map(([name, i]) => <button key={name} aria-pressed={i === at} onClick={() => set(i)}>{name}</button>)}
      </div>
    </div>
  );
}

const TUBE = 320; // height in pixels

/** Heights in the channel. The view is 44 bp tall, and zooms out when SOFR leaves the range. */
function channel(sofr: number, low: number, high: number) {
  const middle = (low + high) / 2, half = Math.max(0.22, Math.abs(sofr - middle) + 0.07);
  const y = (rate: number) => (TUBE / 2) * (1 - (rate - middle) / half);
  return { top: `translateY(${y(high) - TUBE}px)`, bottom: `translateY(${y(low)}px)`, level: `translateY(${y(sofr)}px)`, height: y(sofr) };
}

/** SOFR as a bead. The two shores are the Fed's target range, and height is the rate. */
export function SofrChannel({ rows }: { rows: Funding[] }) {
  const [at, setAt] = useState(rows.length - 1);
  const row = rows[at], newest = rows[rows.length - 1];
  const over = useMemo(() => most(rows, (r) => r.sofr - r.high), [rows]);
  const toTop = Math.round((row.high - row.sofr) * 100), toBottom = Math.round((row.sofr - row.low) * 100);
  const place = toTop < 0 ? `${-toTop} bp over the top of the range` : toBottom < 0 ? `${-toBottom} bp under the bottom of the range`
    : toTop === 0 ? "exactly at the top of the range" : `${toTop} bp under the top of the range`;

  const [start] = useState(() => channel(newest.sofr, newest.low, newest.high)); // the first picture, before any script runs
  const top = useRef<HTMLDivElement>(null), bottom = useRef<HTMLDivElement>(null), level = useRef<HTMLDivElement>(null), bead = useRef<HTMLDivElement>(null);
  const pull = useRef({ x: 0, y: 0, vx: 0, vy: 0, held: false, lastX: 0, lastY: 0 });
  const moving = useMotion();
  const box = useGlide([row.sofr, row.low, row.high], ([sofr, low, high], dt, time) => {
    const now = channel(sofr, low, high), p = pull.current;
    top.current!.style.transform = now.top;
    bottom.current!.style.transform = now.bottom;
    level.current!.style.transform = now.level;
    // Left alone, the bead drifts only sideways, so its height is always the true rate. After a pull, a spring takes it back.
    if (!dt) p.x = p.y = p.vx = p.vy = 0;
    else if (!p.held) {
      p.vx += (-22 * p.x - 4 * p.vx) * dt; p.vy += (-60 * p.y - 5 * p.vy) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (Math.abs(p.y) < 0.2 && Math.abs(p.vy) < 2) p.y = p.vy = 0;
    }
    const width = box.current!.clientWidth, sway = width * (width < 500 ? 0.08 : 0.15) * Math.sin(time * 0.35);
    bead.current!.style.transform = `translate(${sway + p.x}px, ${now.height + p.y}px)`;
  }, true);

  const grab = (e: React.PointerEvent) => {
    if (!moving) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    Object.assign(pull.current, { held: true, lastX: e.clientX, lastY: e.clientY, vx: 0, vy: 0 });
  };
  const drag = (e: React.PointerEvent) => {
    const p = pull.current;
    if (!p.held) return;
    const reach = box.current!.clientWidth / 2 - 90;
    p.x = clamp(p.x + e.clientX - p.lastX, -reach, reach); p.lastX = e.clientX;
    if (e.pointerType !== "touch") p.y = clamp(p.y + e.clientY - p.lastY, -110, 110); // a finger moving up or down scrolls the page
    p.lastY = e.clientY;
  };
  const drop = () => { pull.current.held = false; };

  return (
    <section className="instrument channel">
      <div className="reading">
        <h2>SOFR floats in the Fed&apos;s channel</h2>
        <p className="figure"><b>{formatYield(row.sofr)}</b><span>{formatDate(row.date)}</span></p>
        <p aria-live="polite">It is {place}. The Fed&apos;s target range is {row.low.toFixed(2)}–{row.high.toFixed(2)}%.</p>
        <p className="lead">The two shores are the ends of the range that the Federal Reserve sets. Near the top shore, overnight cash is expensive. Near the bottom, it is plentiful. The view zooms out when SOFR leaves the range.</p>
      </div>
      <div className="tube" ref={box} style={{ height: TUBE }}>
        <div className="shore" ref={top} style={{ transform: start.top }}><span>Top {row.high.toFixed(2)}%</span></div>
        <div className="shore low" ref={bottom} style={{ transform: start.bottom }}><span>Bottom {row.low.toFixed(2)}%</span></div>
        <div className="level" ref={level} style={{ transform: start.level }} />
        <div className={moving ? "bead free" : "bead"} ref={bead} style={{ transform: start.level }}
          onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
          <i /><b>{row.sofr.toFixed(2)}</b>
        </div>
      </div>
      <Dates label="Week for SOFR" count={rows.length} at={at} set={setAt} text={`${formatDate(row.date)}, SOFR ${formatYield(row.sofr)}`}
        jumps={[["First week", 0], ["Furthest over the top", over]]} latest={`${formatYield(newest.sofr)}, ${formatDate(newest.date)}`} />
    </section>
  );
}

const BAND = 240; // height in pixels

/** Corporate spreads as a band. Its thickness in each month is the spread. */
export function SpreadBand({ rows, latestRank }: { rows: Premium[]; latestRank: number }) {
  const last = rows.length - 1;
  const [at, setAt] = useState(last);
  const [hover, setHover] = useState<number | null>(null); // a mouse only looks. A click or the slider stays.
  const shown = hover ?? at, row = rows[shown];
  const all = useMemo(() => rows.map((r) => r.spread), [rows]);
  const widest = useMemo(() => most(rows, (r) => r.spread), [rows]), tightest = useMemo(() => most(rows, (r) => -r.spread), [rows]);
  const rank = shown === last ? latestRank : percentile(all, row.spread);
  const first = rows[0].date.slice(0, 4);
  const half = (spread: number) => (spread / all[widest]) * (BAND / 2 - 8);
  const shape = useMemo(() => {
    const edge = (side: number) => rows.map((r, i) => `${((i / last) * 1000).toFixed(1)},${(BAND / 2 + side * half(r.spread)).toFixed(1)}`);
    return `M${edge(-1).join("L")}L${edge(1).reverse().join("L")}Z`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  // The marks are as wide as the band, so a shift in percent is a place on the band.
  const marks = (across: number, thick: number, rank: number) => [`translate(${across}%, ${BAND / 2 - thick}px)`, `translate(${across}%, ${BAND / 2 + thick}px)`, `translateX(${rank}%)`];
  const [start] = useState(() => marks(100, half(rows[last].spread), latestRank));
  const upper = useRef<HTMLDivElement>(null), lower = useRef<HTMLDivElement>(null), pin = useRef<HTMLDivElement>(null);
  const box = useGlide([(shown / last) * 100, half(row.spread), rank], ([across, thick, place]) => {
    [upper, lower, pin].forEach((mark, i) => { mark.current!.style.transform = marks(across, thick, place)[i]; });
  });
  const monthAt = (e: React.PointerEvent<HTMLDivElement>) => {
    const area = e.currentTarget.getBoundingClientRect();
    return Math.round(clamp((e.clientX - area.left) / area.width, 0, 1) * last);
  };
  const [from, to] = [Date.parse(rows[0].date), Date.parse(rows[last].date)];

  return (
    <section className="instrument spread" ref={box}>
      <div className="reading">
        <h2>Corporate spreads widen and tighten</h2>
        <p className="figure"><b>{bp(row.spread)}</b><span>{month(row.date)}</span></p>
        <p aria-live="polite">{ordinal(rank)} percentile since {first}. {shown === widest ? "No month was wider." : shown === tightest ? "No month was tighter."
          : `About ${rank} of every 100 months were this tight or tighter.`}</p>
      </div>
      <div className="band" style={{ height: BAND }} onPointerLeave={() => setHover(null)}
        onPointerDown={(e) => { setAt(monthAt(e)); setHover(null); }}
        onPointerMove={(e) => (e.pointerType === "mouse" && !e.buttons ? setHover(monthAt(e)) : setAt(monthAt(e)))}>
        <svg viewBox={`0 0 1000 ${BAND}`} preserveAspectRatio="none" aria-hidden="true"><path d={shape} /></svg>
        <div className="caliper" ref={upper} style={{ transform: start[0] }}><i /></div>
        <div className="caliper under" ref={lower} style={{ transform: start[1] }}><i /></div>
      </div>
      <div className="years" aria-hidden="true">
        {[1980, 1990, 2000, 2010, 2020].map((y) => <span key={y} style={{ left: `${((Date.parse(`${y}-01-01`) - from) / (to - from)) * 100}%` }}>{y}</span>)}
      </div>
      <Dates label="Month for the corporate spread" count={rows.length} at={shown} set={(i) => { setAt(i); setHover(null); }} text={`${month(row.date)}, ${bp(row.spread)}`}
        jumps={[["Tightest", tightest], ["Widest", widest]]} latest={`${bp(all[last])}, ${month(rows[last].date)}`} />
      <div className="rank">
        <span>Tightest<br />{bp(all[tightest])}, {month(rows[tightest].date)}</span>
        <div className="rail"><div ref={pin} style={{ transform: start[2] }}><b>{ordinal(rank)}</b></div></div>
        <span>Widest<br />{bp(all[widest])}, {month(rows[widest].date)}</span>
      </div>
      <p className="lead">The thickness of the band is the spread in that month. Point at the band or move the slider to go back in time. The bead shows the percentile, which is where that month ranks among all of them.</p>
    </section>
  );
}

const BASIN = 400, SEA = 340, TALL = 280; // drawing units: size, height of zero, and distance from zero to one

/** A wave that runs between zero and the value, so its crests carry the reading. Time moves it sideways and never higher. */
function wave(value: number, length: number, phase: number) {
  let path = `M0,${BASIN}`;
  for (let x = 0; x <= BASIN; x += 8) path += `L${x},${(SEA - value * TALL * (0.5 + 0.5 * Math.sin((x / length) * 2 * Math.PI + phase))).toFixed(1)}`;
  return `${path}L${BASIN},${BASIN}Z`;
}
const swells = (ig: number, hy: number, time: number) => [wave(ig, 230, time * 0.7 + 2), wave(hy, 170, -time)];

/** Distress as a sea. The crests of each swell reach the index value. */
export function DistressSwell({ rows, latestRank }: { rows: Distress[]; latestRank: number }) {
  const last = rows.length - 1;
  const [at, setAt] = useState(last);
  const row = rows[at];
  const worst = useMemo(() => most(rows, (r) => r.hy), [rows]), calmest = useMemo(() => most(rows, (r) => -r.hy), [rows]);
  const rank = at === last ? latestRank : percentile(rows.map((r) => r.hy), row.hy);
  const [start] = useState(() => swells(rows[last].ig, rows[last].hy, 0));
  const back = useRef<SVGPathElement>(null), front = useRef<SVGPathElement>(null), crest = useRef<SVGGElement>(null);
  const box = useGlide([row.ig, row.hy], ([ig, hy], _dt, time) => {
    const [first, second] = swells(ig, hy, time);
    back.current!.setAttribute("d", first);
    front.current!.setAttribute("d", second);
    crest.current!.setAttribute("transform", `translate(0 ${SEA - hy * TALL})`);
  }, true);

  return (
    <section className="instrument swell">
      <div className="basin" ref={box}>
        <svg viewBox={`0 0 ${BASIN} ${BASIN}`} role="img" aria-label={`High yield distress ${row.hy.toFixed(2)} and investment grade distress ${row.ig.toFixed(2)} on ${formatDate(row.date)}. Zero is calm and one is severe distress.`}>
          {[0.25, 0.5, 0.75, 1].map((v) => <line key={v} className="depth" x1="0" x2={BASIN} y1={SEA - v * TALL} y2={SEA - v * TALL} />)}
          <path className="ig" ref={back} d={start[0]} /><path className="hy" ref={front} d={start[1]} />
          <g ref={crest} transform={`translate(0 ${SEA - rows[last].hy * TALL})`}><line className="crest" x1="0" x2={BASIN} /></g>
          {/* The scale sits on dark chips, so a high wave cannot hide it */}
          {[0.25, 0.5, 0.75, 1].map((v) => (
            <g key={v} transform={`translate(${BASIN / 2} ${SEA - v * TALL})`}>
              <rect x={v === 1 ? -44 : -26} y="-12" width={v === 1 ? 88 : 52} height="24" rx="12" />
              <text y="5" textAnchor="middle">{v === 1 ? "1 severe" : v}</text>
            </g>
          ))}
          <text className="calm" x={BASIN / 2} y={SEA + 28} textAnchor="middle">0 calm</text>
        </svg>
      </div>
      <div className="reading">
        <h2>Bond market distress as a swell</h2>
        <p className="figure"><b>{row.hy.toFixed(2)}</b><span>High yield, {formatDate(row.date)}</span></p>
        <p aria-live="polite">{ordinal(rank)} percentile since {rows[0].date.slice(0, 4)}. Investment grade is {row.ig.toFixed(2)} in the same week.</p>
        <p className="legend"><span><i className="now" />High yield</span><span><i className="s1" />Investment grade</span></p>
        <p className="lead">The crests of each wave reach the index value. The dashed line marks the high yield reading. The waves roll sideways to look like water, and that movement is not data.</p>
        <Dates label="Week for the distress index" count={rows.length} at={at} set={setAt} text={`${formatDate(row.date)}, high yield ${row.hy.toFixed(2)}, investment grade ${row.ig.toFixed(2)}`}
          jumps={[["Calmest week", calmest], ["Worst week", worst]]} latest={`${rows[last].hy.toFixed(2)}, ${formatDate(rows[last].date)}`} />
      </div>
    </section>
  );
}
