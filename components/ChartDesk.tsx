"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatLevel, loadCandles, periodName, type LineId, type Period, type Unit } from "@/lib/candles";
import type { DeskData } from "@/lib/chartData";
import { type Event, EVENTS, GROUPS, type LineInfo, LINES, MISSING } from "@/lib/chartLines";
import { A_YEAR, average, AVERAGES, candleOn, type Candle, clearest, dayAt, dayName, daysBetween, lasting, type Mark, PERIODS, placeOf, type Point, readPoints, toCandles } from "@/lib/chartMath";
import { sizeText } from "@/lib/chartPaint";
import { createReplay, createView, FEWEST, newestOf, type Span, widthOf } from "@/lib/chartView";
import { formatDate } from "@/lib/format";
import { useMotion } from "@/lib/motion";
import CandleCanvas, { flagsFor } from "./CandleCanvas";
import CandleLesson from "./CandleLesson";
import CandleOpen from "./CandleOpen";
import ChartRiver from "./ChartRiver";
import LineFacts from "./LineFacts";
import LineWall from "./LineWall";

const RANGES = [{ id: "6m", name: "6 months", years: 0.5 }, { id: "1y", name: "1 year", years: 1 }, { id: "5y", name: "5 years", years: 5 }, { id: "all", name: "All", years: 999 }] as const;
type RangeId = (typeof RANGES)[number]["id"];
const SPEEDS = [{ name: "Slow", rate: 1.5 }, { name: "Normal", rate: 5 }, { name: "Fast", rate: 15 }]; // candles a second

type Line = { info: LineInfo; unit: Unit; points: Point[]; periods: Partial<Record<Period, Candle[]>> };
type Shown = { line: Line; period: Period; candles: Candle[]; span: Span };
/** A part of the history: a named range, or two days. Without a last day it runs to the newest candle. */
type Stretch = { range: RangeId } | { from: string; to?: string };

const inRange = (id: RangeId, period: Period) => RANGES.find((r) => r.id === id)!.years * A_YEAR[period];
function spanOf(candles: Candle[], period: Period, part: Stretch): Span {
  if ("range" in part) return newestOf(candles.length, Math.min(candles.length, inRange(part.range, period)));
  const from = placeOf(candles, part.from);
  return part.to ? { from, to: placeOf(candles, part.to) } : newestOf(candles.length, candles.length - from);
}

export default function ChartDesk({ data }: { data: DeskData }) {
  const [asked, setAsked] = useState<LineId>("10y"); // the line that was picked last, even while it loads
  const [shown, setShown] = useState<Shown | null>(null);
  const [range, setRange] = useState<RangeId | null>("1y");
  const [cursor, setCursor] = useState<number | null>(null);
  const [spoken, setSpoken] = useState("");           // read out by screen readers when the arrow keys move
  const [averaging, setAveraging] = useState(false);
  const [measuring, setMeasuring] = useState(false);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [opened, setOpened] = useState<string | null>(null); // the first day of the candle taken apart below
  const [story, setStory] = useState<Event>(EVENTS[EVENTS.length - 1]);
  const [replaying, setReplaying] = useState<{ count: number; playing: boolean } | null>(null);
  const [rate, setRate] = useState(SPEEDS[1].rate);
  const [copied, setCopied] = useState("");
  const [view] = useState(createView);
  const [replay] = useState(() => createReplay((count, playing) => setReplaying({ count, playing })));
  const lines = useRef(new Map<LineId, Line>()), wanted = useRef<LineId>("10y"), touched = useRef(false);
  const liked = useRef<Period>("week"); // the period the visitor chose, for when a line without it is left again
  const moving = useMotion();

  const load = useCallback(async (id: LineId): Promise<Line> => {
    const file = lines.current.has(id) ? null : await loadCandles(id);
    if (file) lines.current.set(id, {
      info: LINES.find((line) => line.id === id)!, unit: file.unit,
      points: readPoints(file, data.calendars[data.calendarOf[id]], id === "spread" ? data.spread : undefined),
      periods: Object.fromEntries(Object.entries(file.periods).map(([period, rows]) => [period, toCandles(rows)])),
    });
    return lines.current.get(id)!;
  }, [data]);

  /** Put a line on the chart, and point at a day if there is one. Without candles for this period, the shortest ones it has are used. */
  const show = useCallback(async (id: LineId, period: Period, part: Stretch, day?: string) => {
    wanted.current = id; setAsked(id);
    const line = await load(id);
    if (wanted.current !== id) return; // another line was picked while this one loaded
    const has = line.periods[period] ? period : PERIODS.find((p) => line.periods[p])!, candles = line.periods[has]!;
    const named = "range" in part && inRange(part.range, has) < FEWEST ? { from: dayAt(candles, candles.length - FEWEST) } : part;
    replay.stop(); setReplaying(null); setCursor(day ? candleOn(candles, day) : null);
    setRange("range" in named ? named.range : null);
    setShown((old) => { if (old?.line !== line) setMarks([]); return { line, period: has, candles, span: spanOf(candles, has, named) }; });
  }, [load, replay]);

  // The address can ask for a view, such as ?line=2y&period=month&from=2007-01-01&to=2009-12-31
  useEffect(() => {
    const ask = new URLSearchParams(location.search), day = (name: string) => (/^\d{4}-\d\d-\d\d$/.test(ask.get(name) ?? "") ? ask.get(name)! : undefined);
    const from = day("from");
    setAveraging(ask.get("averages") === "on");
    setOpened(day("candle") ?? null);
    liked.current = PERIODS.find((p) => p === ask.get("period")) ?? "week";
    show(LINES.find((line) => line.id === ask.get("line"))?.id ?? "10y", liked.current,
      from ? { from, to: day("to") } : { range: RANGES.find((r) => r.id === ask.get("range"))?.id ?? "1y" });
  }, [show]);
  useLayoutEffect(() => { if (shown) view.reset(shown.candles.length, shown.span); }, [shown, view]);

  /** What is on screen now, so that another period or line can show the same days. */
  const stretch = useCallback((): Stretch => {
    if (range) return { range };
    const { from, to } = view.goal(), { candles } = shown!;
    return { from: dayAt(candles, from), to: view.atEnd() ? undefined : dayAt(candles, to) };
  }, [range, shown, view]);

  // Keep the address in step with the chart, once the visitor has changed something.
  const write = useCallback(() => {
    if (!shown || !touched.current) return;
    const ask = new URLSearchParams({ line: shown.line.info.id, period: shown.period }), part = stretch();
    if ("range" in part) ask.set("range", part.range); else { ask.set("from", part.from); if (part.to) ask.set("to", part.to); }
    if (averaging) ask.set("averages", "on");
    if (opened) ask.set("candle", opened);
    history.replaceState(null, "", `${location.pathname}?${ask}`);
  }, [averaging, opened, shown, stretch]);
  useEffect(() => {
    let later = setTimeout(write, 300);
    const stop = view.watch((_, resting) => { if (!resting) return; clearTimeout(later); later = setTimeout(write, 400); });
    return () => { clearTimeout(later); stop(); };
  }, [view, write]);

  const touch = () => { touched.current = true; };
  const flags = useMemo(() => (shown ? flagsFor(EVENTS.filter((event) => event.only?.includes(shown.line.info.id) ?? true), shown.candles) : []), [shown]);
  const averages = useMemo(() => (shown && averaging ? AVERAGES[shown.period].map((n) => average(shown.candles, n)) : []), [shown, averaging]);

  const info = shown?.line.info ?? LINES.find((line) => line.id === "10y")!;
  const pickLine = useCallback((id: LineId) => { touched.current = true; if (shown) show(id, liked.current, stretch()); }, [show, shown, stretch]);
  const toChart = () => document.getElementById("chart")?.scrollIntoView({ behavior: moving ? "smooth" : "instant", block: "start" });

  if (!shown) return ( // the first line loads in a moment, and this keeps its place
    <>
      <Seals asked={asked} onPick={() => {}} />
      <section className="terminal" id="chart"><div className="plate"><div><h2>{info.name}</h2><p>{info.about}</p></div></div><div className="big-chart" /></section>
    </>
  );

  const { candles, period, line } = shown, { unit, points } = line, level = (value: number) => formatLevel(value, unit), named = (iso: string) => dayName(iso, info.each);
  const total = replaying?.count ?? candles.length, at = Math.min(cursor ?? total - 1, total - 1), now = candles[at];
  const nameOf = (i: number) => periodName([candles[i].start, candles[i].end, 0, 0, 0, 0], period) + (i === candles.length - 1 && period !== "week" ? ", so far" : "");
  const newest = replaying ? { date: candles[total - 1].end, value: candles[total - 1].close } : points[points.length - 1];
  const inside = opened ? candleOn(candles, opened) : candles.indexOf(clearest(candles)), taken = candles[inside];
  const each = info.each === "day" ? "The source publishes one number a day, so a single day has no high or low. That is why the shortest candle is a week." : MISSING[info.each];

  /** Center the chart on a candle and point at it. */
  function goTo(i: number, from: "chart" | "below") {
    touch();
    if (replaying) replay.start(Math.max(10, i + 1));
    const width = Math.min(60, Math.max(24, widthOf(view.goal())), candles.length);
    view.show({ from: i + 0.5 - width / 2, to: i + 0.5 + width / 2 });
    setRange(null); setCursor(i);
    const flag = flags.find((f) => f.i === i);
    if (flag) setStory(flag.event);
    if (from === "below") toChart();
  }
  /** The same for a day, with the shortest candles the line has. */
  function goToDay(day: string) {
    const finest = PERIODS.find((p) => line.periods[p])!;
    if (finest === period) return goTo(candleOn(candles, day), "below");
    const near = line.periods[finest]!, i = candleOn(near, day);
    touch(); liked.current = finest; toChart();
    show(info.id, finest, { from: near[Math.max(0, i - 26)].start, to: near[Math.min(near.length - 1, i + 26)].end }, day);
  }
  const open = (i: number) => { touch(); setOpened(candles[i].start); };
  function startReplay() {
    const { from, to } = view.goal(), width = Math.max(40, Math.min(120, to - from)), count = Math.max(10, Math.min(candles.length - 5, Math.round((from + Math.min(to, candles.length)) / 2)));
    setCursor(null); setRange(null);
    view.reset(count, { from: count - width * 0.8, to: count + width * 0.2 }, 0.2, 40);
    replay.start(count);
  }
  function endReplay() {
    const part = stretch();
    replay.stop(); setReplaying(null); setCursor(null);
    view.reset(candles.length, spanOf(candles, period, part));
  }
  function play() {
    if (replaying!.playing) return replay.pause();
    if (replaying!.count >= candles.length) replay.start(Math.max(10, candles.length - 60));
    setCursor(null); replay.run(candles.length, rate);
  }
  async function copy() {
    touch(); write();
    try { await navigator.clipboard.writeText(location.href); setCopied("Copied"); }
    catch { setCopied("Copy it from the address bar"); }
    setTimeout(() => setCopied(""), 2400);
  }

  const [a, b] = marks.length === 2 && marks[0].date > marks[1].date ? [marks[1], marks[0]] : marks;
  const [short, long] = AVERAGES[period], unitWord = period === "week" ? "weekly" : period === "month" ? "monthly" : period === "quarter" ? "quarterly" : "yearly";

  return (
    <>
      <Seals asked={asked} onPick={pickLine} />

      <section className="terminal" id="chart">
        <div className="plate">
          <div key={info.id}>
            <h2>{info.name}</h2>
            <p>{info.about} <a href="#read">New to candles?</a></p>
          </div>
          <p className="newest"><b>{level(newest.value)}</b>{named(newest.date)}</p>
        </div>

        <div className="tools">
          <div className="pick" role="group" aria-label="One candle covers a"><span>One candle is a</span>
            {PERIODS.map((p) => <button key={p} aria-pressed={p === period} disabled={!line.periods[p]} onClick={() => { touch(); liked.current = p; show(info.id, p, stretch()); }}>{p[0].toUpperCase() + p.slice(1)}</button>)}
          </div>
          <div className="pick" role="group" aria-label="Time on screen"><span>Time on screen</span>
            {RANGES.map((r) => <button key={r.id} aria-pressed={r.id === range} disabled={inRange(r.id, period) < FEWEST} onClick={() => { touch(); setRange(r.id); view.show(view.newest(Math.min(view.count(), inRange(r.id, period)))); }}>{r.name}</button>)}
          </div>
          <div className="pick zoom" role="group" aria-label="Zoom"><span>Zoom</span>
            <button aria-label="Zoom out" onClick={() => { touch(); setRange(null); view.zoom(1 / 0.6, undefined, 0.12); }}>−</button>
            <button aria-label="Zoom in" onClick={() => { touch(); setRange(null); view.zoom(0.6, undefined, 0.12); }}>+</button>
          </div>
          <div className="pick" role="group" aria-label="Tools"><span>Tools</span>
            <button aria-pressed={averaging} onClick={() => { touch(); setAveraging(!averaging); }}>Averages</button>
            <button aria-pressed={measuring} onClick={() => { setMeasuring(!measuring); setMarks([]); }}>Measure</button>
            <button aria-pressed={!!replaying} onClick={replaying ? endReplay : startReplay}>Replay</button>
            <button onClick={copy}><span aria-live="polite">{copied || "Copy link"}</span></button>
          </div>
        </div>
        {!line.periods.week && <p className="aside-note">{MISSING[info.each]}</p>}

        {replaying && (
          <div className="mode">
            <button className="btn primary" onClick={play}>{replaying.playing ? "Pause" : "Play"}</button>
            <button className="btn" aria-label="One candle back" disabled={replaying.count <= 10} onClick={() => replay.start(Math.max(10, replaying.count - 1))}>Back</button>
            <button className="btn" aria-label="One candle on" disabled={replaying.count >= candles.length} onClick={() => replay.run(Math.min(candles.length, replaying.count + 1), 4)}>Next</button>
            <label className="slider"><span>Start from {named(candles[total - 1].end)}</span>
              <input type="range" min={10} max={candles.length} value={replaying.count} style={{ "--filled": (replaying.count - 10) / (candles.length - 10) } as React.CSSProperties} onChange={(e) => { setCursor(null); replay.start(Number(e.target.value)); }} />
            </label>
            <div className="pick" role="group" aria-label="Speed"><span>Speed</span>
              {SPEEDS.map((s) => <button key={s.name} aria-pressed={s.rate === rate} onClick={() => { setRate(s.rate); if (replaying.playing) replay.run(candles.length, s.rate); }}>{s.name}</button>)}
            </div>
          </div>
        )}
        {measuring && (
          <p className="mode" aria-live="polite">
            {b ? <><b>{sizeText(a.value, b.value, unit)} in {lasting(daysBetween(a.date, b.date))}.</b> From {level(a.value)} on {named(a.date)} to {level(b.value)} on {named(b.date)}{info.each !== "month" && `, which is ${daysBetween(a.date, b.date).toLocaleString("en-US")} days`}.</>
              : a ? <><b>First point: {level(a.value)} on {named(a.date)}.</b> Now pick the second one.</>
              : <><b>Pick two points on the chart,</b> or drag from one to the other. Each point jumps to the nearest high, low or close.</>}
          </p>
        )}
        {averaging && (
          <p className="mode averages">
            <span><i className="short" />Last {short}: <b>{averages[0]?.[at] == null ? "not yet" : level(averages[0][at]!)}</b></span>
            <span><i className="long" />Last {long}: <b>{averages[1]?.[at] == null ? "not yet" : level(averages[1][at]!)}</b></span>
            Each is the plain average of the last {short} or {long} {unitWord} closes. It smooths out the noise, so you can see which way the line has been moving. It only looks back, so it turns after the line does, and it cannot tell you what comes next.
          </p>
        )}

        <div className="reading">
          <h3>{nameOf(at)}</h3>
          <dl>{([["Open", now.open], ["High", now.high], ["Low", now.low], ["Close", now.close]] as const).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{level(value)}</dd></div>)}
            <div className="size"><dt>Change</dt><dd>{sizeText(now.open, now.close, unit)}</dd></div></dl>
          <p>{now.close === now.open ? "No change" : <><i className={now.close > now.open ? "candle up" : "candle down"} />{now.close > now.open ? info.up : info.down}</>}</p>
        </div>

        <CandleCanvas
          label={`${info.name}, one candle a ${period}. Left and right arrows read each candle. Plus and minus zoom. Enter opens a candle below the chart.`}
          view={view} replay={replay} candles={candles} points={points} unit={unit} period={period} averages={averages} flags={flags}
          cursor={cursor} measuring={measuring} marks={marks} onMarks={setMarks} onMove={() => { touch(); setRange(null); }} onPick={open}
          onCursor={(i, by) => {
            setCursor(i);
            const flag = i == null ? null : flags.find((f) => f.i === i);
            if (flag) setStory(flag.event);
            if (by === "keys" && i != null) setSpoken(`${nameOf(i)}: open ${level(candles[i].open)}, high ${level(candles[i].high)}, low ${level(candles[i].low)}, close ${level(candles[i].close)}, change ${sizeText(candles[i].open, candles[i].close, unit)}${flag ? `. ${flag.event.name}` : ""}`);
          }}
          onEscape={() => { setCursor(null); setMarks([]); if (!marks.length) setMeasuring(false); }}
        />
        <p className="spoken" aria-live="polite">{spoken}</p>
        <ChartRiver view={view} candles={candles} onMove={() => { touch(); setRange(null); }} />

        <div className="under">
          <p className="hint only-mouse">Drag to move through time. Hold Ctrl or Cmd and scroll to zoom. Click a candle to open it below. Keys: left, right, + and −.</p>
          <p className="hint only-touch">Swipe sideways to move. Pinch to zoom. Tap a candle to read it, or rest a finger and slide.</p>
          <a className="btn" href="#open">Open {nameOf(inside).replace("Week", "week")}</a>
        </div>

        <div className="events">
          <h3>What happened</h3>
          <ol>{flags.map(({ event, i }) => (
            <li key={event.date}><button aria-pressed={event === story} onClick={() => { setStory(event); goTo(i, "chart"); }}><time dateTime={event.date}>{new Date(event.date).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })}</time>{event.name}</button></li>
          ))}</ol>
          <p><b>{story.name}, {formatDate(story.date)}.</b> {story.story} <a href={story.source} target="_blank" rel="noreferrer">Source</a></p>
        </div>

        <div className="made">
          <p><i className="candle up" />{info.up}.<br /><i className="candle down" />{info.down}.</p>
          <p>Each candle covers one {period}. It opens at the last number before the {period} and closes at the last number in it. The thin line reaches the highest and the lowest of those numbers. {each}</p>
          <p>Source: <a href={info.link} target="_blank" rel="noreferrer">{info.source}</a>. {points.length.toLocaleString("en-US")} numbers from {named(points[0].date)} to {named(points[points.length - 1].date)}. Recessions: National Bureau of Economic Research. <a href="/daily.csv" download>Download the daily file</a>, with every Treasury yield, real yield and SOFR since 2006.</p>
        </div>
      </section>

      <CandleOpen info={info} unit={unit} period={period} name={nameOf(inside)} candle={taken} points={points}
        onBack={inside > 0 ? () => open(inside - 1) : undefined} onNext={inside < candles.length - 1 ? () => open(inside + 1) : undefined}
        onDay={(day) => open(candleOn(candles, day))} onShow={() => goTo(inside, "below")} />
      <LineFacts info={info} unit={unit} onPick={goToDay} />
      <LineWall strips={data.strips} picked={asked} onPick={(id) => { pickLine(id); toChart(); }} />
      <CandleLesson lesson={data.lesson} />
    </>
  );
}

/** One round seal for each line, in groups. */
function Seals({ asked, onPick }: { asked: LineId; onPick: (id: LineId) => void }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => { // on a phone the row scrolls sideways, so bring the chosen seal into sight
    const box = row.current!, seal = box.querySelector<HTMLElement>("[aria-pressed=true]")!, by = seal.getBoundingClientRect().left - box.getBoundingClientRect().left;
    if (box.scrollWidth > box.clientWidth && (by < 0 || by > box.clientWidth - 70)) box.scrollTo({ left: box.scrollLeft + by - box.clientWidth / 2 + 30 });
  }, [asked]);
  return (
    <section className="seals" aria-label="Choose a line" ref={row}>
      {GROUPS.map((group) => (
        <div key={group} role="group" aria-label={group}>
          <span>{group}</span>
          <div>{LINES.filter((line) => line.group === group).map((line) => (
            <button key={line.id} aria-pressed={line.id === asked} aria-label={`${line.tag}, ${line.name}`} title={line.name} onClick={() => onPick(line.id)}>{line.tag}</button>
          ))}</div>
        </div>
      ))}
    </section>
  );
}
