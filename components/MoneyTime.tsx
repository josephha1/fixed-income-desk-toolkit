"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useWidth } from "./BondGlide";
import Glide from "./Glide";
import Slider from "./Slider";
import { formatDate, formatYield } from "@/lib/format";
import { useFirstDraw, useGlide } from "@/lib/glide";
import { animateWhileVisible, useMotion } from "@/lib/motion";
import { quietFocus } from "@/lib/quiet";
import { cash, dateAfter, kind, points, wait, type MoneyResult } from "@/lib/savings";

const LEFT = 62, RIGHT = 22, TOP = 26, BOTTOM = 74;
const LIMIT = 300;  // the largest yield change to try, in basis points
const TILT = 30;    // degrees of the beam at that limit

type Row = [part: number, still: number, moved: number];
type Shape = { low: number; high: number; put: number; rows: Row[] };

/** Reads a line at any point of its life, from 0 (bought) to 1 (paid back). */
function read(rows: Row[], part: number, line: 1 | 2): number {
  const at = part * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(at));
  return rows[i][line] + (rows[i + 1][line] - rows[i][line]) * (at - i);
}
/** Moves one chart into another, even when they have a different number of points. */
function mix(a: Shape, b: Shape, t: number): Shape {
  const go = (from: number, to: number) => from + (to - from) * t;
  return {
    low: go(a.low, b.low), high: go(a.high, b.high), put: go(a.put, b.put),
    rows: b.rows.map(([part, still, moved]) => [part, go(read(a.rows, part, 1), still), go(read(a.rows, part, 2), moved)]),
  };
}
const nice = (span: number) => {
  const rough = span / 5, power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
};

type Props = {
  r: MoneyResult; ready: boolean;
  part: number; onPart: (part: number) => void;
  shift: number; onShift: (bp: number) => void;
};

/** What you would have if you sold on any day before the end. Time runs left to right. */
export default function MoneyTime({ r, ready, part, onPart, shift, onShift }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 760), H = W < 520 ? 350 : 450;
  const n = r.path.length, i = Math.round(part * (n - 1));
  const [after, , , have, paid] = r.path[i];
  const thing = kind(r.years), gain = have - r.amount;

  const target = useMemo<Shape>(() => {
    const all = r.path.flatMap(([, still, , moved]) => [still, moved]).concat(r.amount);
    const step = nice(Math.max(...all) - Math.min(...all) || 1);
    return {
      low: Math.floor(Math.min(...all) / step - 0.15) * step, high: Math.ceil(Math.max(...all) / step + 0.05) * step, put: r.amount,
      rows: r.path.map(([t, still, , moved]) => [t / r.years, still, moved]),
    };
  }, [r]);
  const shown = useGlide(target, mix, box, { ms: 450 });
  const drawn = useFirstDraw(box, 1.5) ?? 1;

  const x = (p: number) => LEFT + p * (W - LEFT - RIGHT);
  const y = (v: number) => TOP + (1 - (v - shown.low) / (shown.high - shown.low)) * (H - TOP - BOTTOM);
  const line = (k: 1 | 2) => shown.rows.map((row, j) => `${j ? "L" : "M"}${x(row[0]).toFixed(1)} ${y(row[k]).toFixed(1)}`).join("");
  const step = nice(target.high - target.low);
  const levels = Array.from({ length: Math.floor((target.high - Math.ceil(target.low / step) * step) / step + 1e-6) + 1 }, (_, j) => Math.ceil(target.low / step) * step + j * step);
  const floor = H - BOTTOM, beads = H - BOTTOM + 24;
  const spot = r.schedule.length > 1 ? (W - LEFT - RIGHT) / r.schedule.length : 30;

  // Years under the chart, or dates when it is all over within a year. The last label is always the end.
  const every = r.years > 10 ? (W < 520 ? 10 : 5) : r.years > 7 ? (W < 520 ? 5 : 2) : r.years === 7 && W < 520 ? 2 : 1;
  const years = r.years <= 1 ? [0, 0.5, 1] : [...Array.from({ length: Math.ceil(r.years / every) }, (_, j) => (j * every) / r.years), 1];
  const label = (p: number) => (p === 0 ? "Bought" : r.years <= 1 ? formatDate(dateAfter(r.date, p * r.years)).split(",")[0] : String(Number(r.date.slice(0, 4)) + Math.round(p * r.years)));

  const { playing, play, stop } = usePlay(box, part, onPart);
  function point(e: React.PointerEvent<SVGSVGElement>) {
    stop();
    const at = (e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT) / (W - LEFT - RIGHT);
    onPart(Math.min(1, Math.max(0, at)));
  }
  const days = r.years < 1 ? r.years : 30;
  const says = i === 0 ? "If you sell right after you buy" : i === n - 1 ? "If you wait until the end" : `If you sell after ${wait(after, days)}`;

  return (
    <div className="mo-time">
      <Seesaw r={r} shift={shift} onShift={onShift} ready={ready} />
      <div className="mo-clock">
        <div className="mo-have">
          <p>{says}, {formatDate(dateAfter(r.date, after))}</p>
          <b>{cash(have)}</b>
          <p>
            {Math.abs(gain) < 0.005 ? "Exactly what you put in." : <><em className={gain < 0 ? "loss" : "gain"}>{cash(Math.abs(gain))} {gain < 0 ? "less" : "more"}</em> than you put in.</>}{" "}
            {i === n - 1 ? (r.reinvest && r.shift ? "All of it has been paid to you. What you lent again earned the new yield." : "All of it has been paid to you, whatever yields did on the way.") : `${cash(paid)} paid to you so far, and ${cash(have - paid)} for the ${thing}.`}
          </p>
        </div>
        <div className="chart" ref={box}>
          <svg
            {...quietFocus} width={W} height={H} role="slider" tabIndex={0} aria-label="Time since you bought. Drag it, or use the arrow keys"
            aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={i} aria-valuetext={`${says}: ${cash(have)}`}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); point(e); }}
            onPointerMove={(e) => { if (e.buttons) point(e); }}
            onKeyDown={(e) => {
              const to = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: n - 1 }[e.key];
              if (to == null) return;
              e.preventDefault(); stop();
              onPart(Math.min(n - 1, Math.max(0, to)) / (n - 1));
            }}
          >
            <defs>
              <pattern id="mo-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="#a9c6b6" strokeWidth="1.6" /></pattern>
              <clipPath id="mo-below"><rect x="0" y={y(shown.put)} width={x(drawn)} height={Math.max(0, floor - y(shown.put))} /></clipPath>
              <clipPath id="mo-drawn"><rect x="0" y="0" width={x(drawn) + (drawn === 1 ? RIGHT : 0)} height={H} /></clipPath>
            </defs>
            {levels.map((v) => <g key={v}><line className="gridline" x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} /><text x={LEFT - 10} y={y(v) + 4} textAnchor="end">{v >= 10_000 ? `$${Number((v / 1000).toFixed(1))}k` : `$${v.toLocaleString("en-US")}`}</text></g>)}
            <path clipPath="url(#mo-below)" fill="url(#mo-hatch)" d={`${line(2)}L${x(1)} ${y(shown.put)}L${x(0)} ${y(shown.put)}Z`} />
            <line className="mo-put" x1={LEFT} x2={W - RIGHT} y1={y(shown.put)} y2={y(shown.put)} />
            <g clipPath="url(#mo-drawn)">
              <path className="line then" d={line(1)} />
              <path className="line now" d={line(2)} />
            </g>
            {r.schedule.map(([t, day, interest], j) => {
              const end = j === r.schedule.length - 1, done = t <= after + 1e-6;
              return <circle key={day} className={done ? "mo-bead paid" : "mo-bead"} cx={x(t / r.years)} cy={beads} r={end ? 10 : Math.max(1.6, Math.min(6, spot * 0.36))}><title>{`${formatDate(day)}: ${cash(interest + (end ? r.amount : 0))}`}</title></circle>;
            })}
            {years.filter((p) => p === 0 || p === 1 || (x(p) > LEFT + 72 && x(p) < W - RIGHT - 52)).map((p) => <text key={p} x={x(p)} y={H - 10} textAnchor={p === 0 ? "start" : p === 1 ? "end" : "middle"}>{label(p)}</text>)}
            <line className="mo-hand" x1={x(i / (n - 1))} x2={x(i / (n - 1))} y1={TOP - 14} y2={beads} />
            <circle className="mo-ghost" cx={x(i / (n - 1))} cy={y(read(shown.rows, i / (n - 1), 1))} r={6} />
            <g className="mo-grip" style={{ transform: `translate(${x(i / (n - 1))}px, ${y(read(shown.rows, i / (n - 1), 2))}px)` }}><circle r={17} /><path d="M-4 -5L-9 0L-4 5M4 -5L9 0L4 5" /></g>
          </svg>
        </div>
        <div className="mo-under">
          <button className="btn" onClick={playing ? stop : play}>{playing ? "Stop" : "Let time run"}</button>
          <div className="legend">
            <span><i className="now" />If yields {shift ? `${shift > 0 ? "rise" : "fall"} ${points(shift)}` : "do not move"}</span>
            <span><i className="then" />If yields stay where they are</span>
            <span><i className="mo-key bead" />A payment. The large one returns your money</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Runs the time hand from where it is to the end in a few seconds. */
function usePlay(box: React.RefObject<Element | null>, part: number, onPart: (part: number) => void) {
  const moving = useMotion();
  const [playing, setPlaying] = useState(false);
  const halt = useRef<(() => void) | null>(null);
  const stop = () => { halt.current?.(); halt.current = null; setPlaying(false); };
  useEffect(() => () => halt.current?.(), []);
  function play() {
    if (!moving || !box.current) { onPart(1); return; }
    let at = part >= 0.999 ? 0 : part;
    setPlaying(true);
    halt.current = animateWhileVisible(box.current, (dt) => {
      at = Math.min(1, at + dt / 7);
      onPart(at);
      if (at === 1) queueMicrotask(stop);
    });
  }
  return { playing, play, stop };
}

/** Yields on one side, the price on the other. Pull either ball. */
function Seesaw({ r, shift, onShift, ready }: { r: MoneyResult; shift: number; onShift: (bp: number) => void; ready: boolean }) {
  const box = useRef<SVGSVGElement>(null);
  const pull = useRef<{ side: number; y: number; from: number } | null>(null);
  const [held, setHeld] = useState(false);
  const arm = 128, angle = (shift / LIMIT) * TILT, rad = (angle * Math.PI) / 180;
  const set = (bp: number) => { if (ready) onShift(Math.max(-LIMIT, Math.min(LIMIT, Math.abs(bp) < 8 ? 0 : Math.round(bp / 5) * 5))); };
  const ball = (side: number, name: string, figure: string, note: string) => (
    <g
      className={`mo-ball ${name}`} style={{ transform: `translate(${200 + side * arm * Math.cos(rad)}px, ${150 + side * arm * Math.sin(rad)}px)` }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pull.current = { side, y: e.clientY, from: shift }; setHeld(true); }}
      onPointerMove={(e) => {
        if (!pull.current || !box.current) return;
        const scale = 400 / box.current.getBoundingClientRect().width, reach = arm * Math.sin((TILT * Math.PI) / 180);
        set(pull.current.from + (pull.current.side * (e.clientY - pull.current.y) * scale * LIMIT) / reach);
      }}
      onPointerUp={() => { pull.current = null; setHeld(false); }} onPointerCancel={() => { pull.current = null; setHeld(false); }}
    >
      <circle r={62} />
      <text y={-20}>{note}</text>
      <text className="mo-figure" y={10} style={{ fontSize: Math.min(25, 112 / (figure.length * 0.56)) }}>{figure}</text>
    </g>
  );
  return (
    <div className="mo-lever">
      <svg
        {...quietFocus} ref={box} viewBox="0 0 400 300" className={held ? "held" : ""} role="slider" tabIndex={0} aria-disabled={!ready}
        aria-label="Change in yields right after you buy" aria-valuemin={-LIMIT / 100} aria-valuemax={LIMIT / 100} aria-valuenow={shift / 100}
        aria-valuetext={`${(shift / 100).toFixed(2)} points, so the ${kind(r.years)} sells for ${cash(r.sale_now)}`}
        onKeyDown={(e) => {
          const by = { ArrowUp: 25, ArrowRight: 25, ArrowDown: -25, ArrowLeft: -25 }[e.key];
          if (!by) return;
          e.preventDefault(); set(shift + by);
        }}
      >
        <path className="mo-foot" d="M200 158Q206 158 210 168L240 262Q244 276 230 276H170Q156 276 160 262L190 168Q194 158 200 158Z" />
        <line className="mo-beam" x1={200 - arm * Math.cos(rad)} y1={150 - arm * Math.sin(rad)} x2={200 + arm * Math.cos(rad)} y2={150 + arm * Math.sin(rad)} />
        {ball(-1, "yields", formatYield(Math.max(0, r.yield + shift / 100)), "Yield")}
        {ball(1, "price", cash(r.sale_now), "Sale price")}
        <circle className="mo-pin" cx={200} cy={150} r={7} />
      </svg>
      <Slider label="Yields change by" unit="points" value={shift / 100} min={-LIMIT / 100} max={LIMIT / 100} step={0.05} disabled={!ready} onChange={(v) => onShift(Math.round(v * 100))} />
      <p>Pull a ball up or down. When yields go up, new Treasuries pay more, so a buyer gives you less for yours. Sold the same day, yours would {r.sale_now < r.amount - 0.005 ? "lose" : "gain"} <b><Glide value={Math.abs(r.sale_now - r.amount)} format={cash} /></b>.</p>
    </div>
  );
}
