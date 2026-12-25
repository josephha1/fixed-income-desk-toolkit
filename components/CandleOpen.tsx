"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatLevel, type Period, type Unit } from "@/lib/candles";
import { useWidth } from "@/lib/chart";
import type { LineInfo } from "@/lib/chartLines";
import { type Candle, dayName, forming, inside, markOn, type Point } from "@/lib/chartMath";
import { sizeText } from "@/lib/chartPaint";
import { useFirstDraw, useRun } from "@/lib/glide";
import Words from "./Words";

type Props = {
  info: LineInfo; unit: Unit; period: Period; name: string;
  candle: Candle; points: Point[];
  /** The neighbours, when there are any. */
  onBack?: () => void; onNext?: () => void;
  onDay: (day: string) => void;
  onShow: () => void;
};

const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

/** One candle taken apart: every number inside it, and lines from the four that shaped it. */
export default function CandleOpen({ info, unit, period, name, candle, points, onBack, onNext, onDay, onShow }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 1100), phone = W < 700, H = phone ? 380 : 460;
  const [pointed, setPointed] = useState<number | null>(null), [typed, setTyped] = useState<string | null>(null);
  const first = useFirstDraw(box, 1.8), [again, play] = useRun(box, 1.8), run = again ?? first; // it forms when it is first seen, and on request
  const from = points[0].date, until = points[points.length - 1].date;
  const seen = useRef(candle);
  useEffect(() => { // opening another candle lets it form again, day by day
    if (seen.current !== candle) play();
    seen.current = candle; setPointed(null);
  }, [candle, play]);

  const { before, numbers } = useMemo(() => inside(points, candle), [points, candle]);
  const days = useMemo(() => (before ? [before, ...numbers] : numbers), [before, numbers]);
  const n = days.length, level = (value: number) => formatLevel(value, unit), named = (iso: string) => dayName(iso, info.each);

  // The scale: the whole candle, with room above and below
  const room = (candle.high - candle.low || 0.1) * 0.12, top = 30, bottom = H - 54;
  const y = (value: number) => bottom - ((value - candle.low + room) / (candle.high - candle.low + 2 * room)) * (bottom - top);
  const middle = phone ? 34 : 130, body = phone ? 44 : 112, start = phone ? 172 : 400, end = W - (phone ? 16 : 44);
  const x = (i: number) => (n > 1 ? start + ((end - start) * i) / (n - 1) : (start + end) / 2);

  // While it runs, days arrive one by one and the candle forms. After that the lines are drawn.
  const t = run == null ? 1 : Math.min(1, run / 0.72), lines = run == null ? 1 : Math.max(0, (run - 0.72) / 0.28);
  const now = t < 1 ? forming(candle.open, numbers.map((p) => p.value), t) : candle, shown = Math.ceil(t * numbers.length) + (n - numbers.length);
  const up = now.close >= now.open, high = y(Math.max(now.open, now.close)), size = Math.max(2, Math.abs(y(now.open) - y(now.close)));

  // The four numbers that shaped it. Two of them can be the same day.
  const parts = (["open", "high", "low", "close"] as const).map((part) => {
    const day = part === "open" ? (before ?? numbers[0]).date : markOn(points, candle, part).date;
    return { part, day, value: candle[part], i: Math.max(0, days.findIndex((p) => p.date === day)) };
  });
  const labels = parts.reduce<{ words: string[]; value: number; at: number; i: number }[]>((list, { part, value, i }) => {
    const same = list.find((l) => l.value === value);
    if (same) { same.words.push(part); same.i = Math.max(same.i, i); } else list.push({ words: [part], value, at: y(value), i });
    return list;
  }, []).sort((a, b) => a.at - b.at);
  // Words sit above their line. Where two lines are close, the words move apart, and the lines stay where they are.
  const spots = labels.map((l) => l.at - 9);
  for (let i = 1; i < spots.length; i++) spots[i] = Math.max(spots[i], spots[i - 1] + 19);
  for (let i = spots.length - 1; i >= 0; i--) spots[i] = Math.min(spots[i], bottom + 14 - (spots.length - 1 - i) * 19);

  const key = new Set(parts.map((p) => p.i));
  const dot = n > 80 ? 0 : n > 30 ? 2.5 : phone ? 3 : 4.5;
  const what = info.each === "day" ? "daily number" : info.each === "week" ? "weekly number" : "monthly number";
  const every = Math.max(1, Math.ceil(n / Math.floor((end - start) / 24)));
  const read = pointed == null ? null : days[pointed];
  const [open, highest, lowest, close] = parts;

  return (
    <section className="opened" id="open">
      <div className="heading">
        <Words>Open a candle</Words>
        <p>A candle is a summary. Here are the numbers inside one, in the order they were published.</p>
      </div>
      <div className="opened-top">
        <h3><strong>{name}</strong>{info.name}</h3>
        <div className="steps">
          <button className="btn" onClick={onBack} disabled={!onBack}>{`Earlier ${period}`}</button>
          <button className="btn" onClick={onNext} disabled={!onNext}>{`Later ${period}`}</button>
          {/* While someone types, the field keeps their text, even when it is not a day in this history yet. */}
          <label>Find a day <input type="date" min={from} max={until} value={typed ?? candle.end} onBlur={() => setTyped(null)}
            onChange={(e) => { const day = e.target.value; setTyped(day); if (day >= from && day <= until) onDay(day); }} /></label>
        </div>
      </div>
      <div className="taken-apart" ref={box}>
        <svg width={W} height={H} role="img" aria-label={`${name}. Open ${level(candle.open)}, high ${level(candle.high)}, low ${level(candle.low)}, close ${level(candle.close)}. The list below has every number inside.`}
          onPointerMove={(e) => { const at = e.clientX - e.currentTarget.getBoundingClientRect().left; setPointed(at < start - 24 ? null : Math.max(0, Math.min(n - 1, Math.round(((at - start) / (end - start)) * (n - 1))))); }}
          onPointerLeave={() => setPointed(null)}>
          {before && n > 1 && <g className="eve"><rect x={x(0) - (phone ? 14 : 34)} y={top - 14} width={phone ? 22 : 68} height={bottom - top + 48} rx={phone ? 11 : 30} /></g>}
          {labels.map(({ value, i, at }) => <line key={value} className="lead" x1={middle + (value === candle.open || value === candle.close ? body / 2 : 0)} x2={middle + (x(i) - middle) * lines} y1={at} y2={at} />)}
          <path className="days" d={`M${days.slice(0, Math.max(1, shown)).map((p, i) => `${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join("L")}`} />
          {days.slice(0, shown).map((p, i) => (key.has(i) || dot > 0) && <circle key={p.date} className={key.has(i) && (lines || !i) ? "key" : ""} cx={x(i)} cy={y(p.value)} r={key.has(i) && (lines || !i) ? (phone ? 6 : 9) : dot} />)}
          <g className={up ? "candle rose" : "candle fell"}>
            <line x1={middle} x2={middle} y1={y(now.high)} y2={y(now.low)} />
            <rect x={middle - body / 2} y={high} width={body} height={size} rx={Math.min(size / 2, phone ? 10 : 20)} />
          </g>
          {lines > 0 && labels.map(({ words, value }, i) => (
            <text key={value} className="part" x={middle + body / 2 + (phone ? 8 : 22)} y={spots[i]} opacity={lines}>
              <tspan>{words.join(phone ? "+" : " and ").replace(/^./, (c) => c.toUpperCase())}</tspan><tspan dx="8" className="number">{phone && words.length > 1 ? "" : level(value)}</tspan>
            </text>
          ))}
          {days.map((p, i) => {
            if (!i && before) return <text key={p.date} x={x(0) - (phone ? 3 : 0)} y={H - 6} textAnchor="middle">{phone ? month(p.date) : `${month(p.date)} ${Number(p.date.slice(8))}`}</text>;
            const long = n > 80, first = long ? days[i - 1] && days[i - 1].date.slice(0, 7) !== p.date.slice(0, 7) : (n - 1 - i) % every === 0;
            return first && (!before || x(i) - x(0) > (phone ? 24 : 46)) && <text key={p.date} x={x(i)} y={H - 6} textAnchor="middle">{long ? month(p.date) : n <= 7 && !phone ? `${weekday(p.date)} ${Number(p.date.slice(8))}` : Number(p.date.slice(8))}</text>;
          })}
          {read && <><line className="aim" x1={x(pointed!)} x2={x(pointed!)} y1={top - 14} y2={bottom + 28} /><circle className="aimed" cx={x(pointed!)} cy={y(read.value)} r={phone ? 6 : 8} /></>}
        </svg>
      </div>
      <p className="pointed">{read
        ? <><b>{named(read.date)}: {level(read.value)}</b>{pointed! > 0 ? `, ${sizeText(days[pointed! - 1].value, read.value, unit)} from the number before.` : before ? `. The last number before this ${period} began.` : "."}</>
        : "Point at a day, or slide a finger over them, to read its number."}</p>
      <div className="tale">
        <p>
          {before
            ? <>It <b>opened at {level(candle.open)}</b>. That is the last number before the {period}, from {named(open.day)}, so the body shows the whole change since then. </>
            : <>It <b>opened at {level(candle.open)}</b>, the first number in this history. </>}
          The <b>high was {level(candle.high)}</b>{highest.i === 0 && before ? ", which was the open itself" : ` on ${named(highest.day)}`}, and the <b>low was {level(candle.low)}</b>{lowest.i === 0 && before ? ", which was the open itself" : ` on ${named(lowest.day)}`}.
          It <b>closed at {level(candle.close)}</b> on {named(close.day)}: {sizeText(candle.open, candle.close, unit)}. {candle.close > candle.open ? info.up : candle.close < candle.open ? info.down : "No change"}.
        </p>
        <div>
          <button className="btn primary" onClick={onShow}>Show it on the chart</button>
          <button className="btn" onClick={play}>Build it again</button>
        </div>
      </div>
      <details>
        <summary>Every {what} inside, as a list</summary>
        <ol>{days.map((p, i) => <li key={p.date} className={key.has(i) ? "key" : ""}><span>{named(p.date)}{i === 0 && before ? ", before" : ""}</span><b>{level(p.value)}</b></li>)}</ol>
      </details>
    </section>
  );
}
