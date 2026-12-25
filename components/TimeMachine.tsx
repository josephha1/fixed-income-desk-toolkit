"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import DriftCurve, { type CurveHandle } from "./DriftCurve";
import River from "./River";
import SlopeCandles from "./SlopeCandles";
import SlopeChart from "./SlopeChart";
import Term from "./Term";
import TimeStory from "./TimeStory";
import TimeSurface from "./TimeSurface";
import Words from "./Words";
import type { Row } from "@/lib/candles";
import { CHAPTERS, latestChapter } from "@/lib/chapters";
import { useWidth } from "@/lib/chart";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { explainMove } from "@/lib/moves";
import { useMotion } from "@/lib/motion";
import { createTravel, yieldsAt, type Mode, type Travel } from "@/lib/travel";
import type { Curve, Tenor, Week } from "@/lib/types";

const TRAIL = [4, 8, 12, 16]; // weeks behind the picked week
const OPENS_AT = "Deepest inversion"; // where the machine stands before anyone touches it

type Props = { tenors: Tenor[]; latest: Curve; weeks: Week[]; fed: { low: number; high: number }; quarters: Row[] };

export default function TimeMachine({ tenors, latest, weeks, fed, quarters }: Props) {
  const last = weeks.length - 1;
  const chapters = useMemo(() => [...CHAPTERS, latestChapter(weeks, fed)], [weeks, fed]);
  const moments = useMemo(() => chapters.map(({ name, date }) => ({ name, i: weeks.findIndex((w) => w.date === date) })), [chapters, weeks]);
  const told = useMemo(() => moments.map((m) => weeks[m.i]), [moments, weeks]);
  const start = moments.find((m) => m.name === OPENS_AT)!.i;
  const [index, setIndex] = useState(start);
  const [mode, setMode] = useState<Mode>("rest");
  const [lines, setLines] = useState(false); // the slope as weekly lines instead of candles
  const playing = mode === "play";
  const [travel] = useState(() => createTravel({ last, start, slowNear: moments.map((m) => m.i), onIndex: setIndex, onMode: setMode }));

  const moving = useMotion();
  const machine = useRef<HTMLElement>(null), curve = useRef<CurveHandle>(null), chart = useRef<HTMLDivElement>(null);
  const phone = useWidth(chart, 700) < 560;
  useEffect(() => { travel.setMoving(moving, machine.current!.closest("main")!); }, [travel, moving]);
  useEffect(() => () => travel.stop(), [travel]);

  // The picked curve glides. The fainter ones are the real curves 4, 8, 12 and 16 weeks before it.
  useEffect(() => {
    const labels = tenors.map((t) => t.label);
    return travel.watch((at) => curve.current?.draw(
      yieldsAt(weeks, at, labels), TRAIL.filter((back) => at >= back).map((back) => yieldsAt(weeks, at - back, labels)),
    ));
  }, [travel, tenors, weeks]);

  const show = useCallback(() => {
    machine.current!.scrollIntoView({ behavior: moving ? "smooth" : "auto", block: "start" });
    machine.current!.focus({ preventScroll: true });
  }, [moving]);
  const explore = useCallback((chapter: number) => { travel.glideTo(moments[chapter].i, 0.35); show(); }, [travel, moments, show]);
  // The last weekly close in a quarter
  const toQuarter = useCallback((quarter: number) => travel.glideTo(weeks.findLastIndex((w) => w.date <= quarters[quarter][1]), 0.3), [travel, weeks, quarters]);

  const week = weeks[index], move = week.quarter_move;
  // While the river plays, the name of the last stone stays up until the next one, so there is time to read it
  const near = moments.findIndex((m) => m.i === index), passed = near < 0 && playing ? moments.findLastIndex((m) => m.i - index < 8) : near;
  const top = useMemo(() => Math.ceil(Math.max(...weeks.flatMap((w) => Object.values(w.yields) as number[])) - 0.1), [weeks]);
  const quarter = quarters.findLastIndex(([from]) => from <= week.date);
  const [, , open, , , close] = quarters[quarter];

  return (
    <>
      <TimeStory chapters={chapters} weeks={told} tenors={tenors} onExplore={explore} />

      <section className="machine" id="machine" ref={machine} tabIndex={-1} aria-labelledby="machine-title">
        <Words id="machine-title">Go to any week</Words>
        <div className="machine-top">
          <div>
            <p className="machine-date">{formatDate(week.date)}</p>
            <Beam week={week} weeks={weeks} travel={travel} />
            <Shape slope={week.slopes["2s10s"] ?? 0} />
          </div>
          <div ref={chart}>
            <div className="legend">
              <span><i className="now" />{formatDate(week.date)}</span>
              <span><i className="now faint" />4 to 16 weeks earlier</span>
              <span><i className="then" />{formatDate(latest.date)}</span>
            </div>
            <DriftCurve
              ref={curve} tenors={tenors} main={week} still={latest} range={[0, top]} height={phone ? 270 : 350}
              mainName={formatDate(week.date)} stillName={formatDate(latest.date)}
            />
          </div>
        </div>
        <div className="player">
          <button className="btn primary" onClick={() => (playing ? travel.pause() : travel.play())}>{playing ? "Pause" : "Play"}</button>
          <label htmlFor="week">Week</label>
          <input
            id="week" type="range" min={0} max={last} value={index}
            aria-valuetext={formatDate(week.date)} onChange={(e) => travel.glideTo(Number(e.target.value), 0.07)}
          />
        </div>
        <River weeks={weeks} travel={travel} moments={moments} />
        <div className="moments" role="group" aria-label="Go to the week of a chapter">
          {moments.map((m, i) => <button key={m.name} className="btn" aria-pressed={i === near} onClick={() => travel.glideTo(m.i)}>{m.name}</button>)}
        </div>
        <div className="machine-notes">
          <p>
            {passed >= 0 ? <><b>{chapters[passed].name}, {formatDate(chapters[passed].date)}.</b> {chapters[passed].title}.</>
              : <><b>How to read the river.</b> It is wider when the 10-year yield is higher, and hatched during a recession.</>}
            {" "}Drag the river, throw it, or tap a stone. Play slows down near each stone.
          </p>
          {/* Long text stays still while time runs, and comes back when it stops */}
          <p>
            {mode !== "rest" ? "The three months before this week are explained here when you stop."
              : move ? <><b>The three months before: {move.name.toLowerCase()}.</b> The 2-year moved {formatBp(move.short_bp)} and the 10-year {formatBp(move.long_bp)}. {explainMove(move)}</>
                : "The numbers begin in January 2006, so there are no three months before this week to compare."}
          </p>
        </div>
      </section>

      <section className="slope" aria-labelledby="slope-title">
        <Words id="slope-title">Ten years minus two years</Words>
        <p className="say">
          A longer loan usually pays more, so this gap is usually above zero. Desks call it <Term id="2s10s">2s10s</Term>. It fell below zero before both
          recessions here. It did so again from July 2022 to September 2024, and no recession has been dated since.
        </p>
        <div className="switch">
          <button aria-pressed={!lines} onClick={() => setLines(false)}>Candles, by quarter</button>
          <button aria-pressed={lines} onClick={() => setLines(true)}>Lines, by week</button>
        </div>
        <div className="panel pool">
          {lines ? (
            <>
              <div className="legend">
                <span><i className="now" />2s10s: ten years minus two</span>
                <span><i className="then" />5s30s: thirty years minus five</span>
                <span><i className="box tide-key" />Below zero, inverted</span>
              </div>
              <SlopeChart weeks={weeks} index={index} travel={travel} />
            </>
          ) : <SlopeCandles quarters={quarters} picked={quarter} onPick={toQuarter} />}
        </div>
        {!lines && (
          <div className="slope-notes">
            <div>
              <p aria-live={mode === "rest" ? "polite" : "off"}>
                <b>Q{Math.floor((Number(quarters[quarter][0].slice(5, 7)) + 2) / 3)} {quarters[quarter][0].slice(0, 4)}.</b> The gap went from {level(open)} to {level(close)}, so the
                curve {close > open ? "got steeper" : close < open ? "got flatter" : "kept its slope"}. The machine is at {formatDate(week.date)}.
              </p>
              <div className="moments">
                <button className="btn" disabled={quarter === 0} onClick={() => toQuarter(quarter - 1)}>Quarter before</button>
                <button className="btn" disabled={quarter === quarters.length - 1} onClick={() => toQuarter(quarter + 1)}>Quarter after</button>
                <button className="btn primary" onClick={show}>See this week in the machine</button>
              </div>
            </div>
            <p>
              Tap a candle to move the machine to the last week of that quarter. A <Term id="candle">candle</Term> opens at the last daily gap before the quarter and
              closes at the last one in it. Its thin line reaches the widest and the narrowest daily gap. Daily yields are from the US Treasury.
            </p>
          </div>
        )}
      </section>

      <section className="twenty" aria-labelledby="twenty-title">
        <Words id="twenty-title">Twenty years in one shape</Words>
        <p className="say">
          Time runs from left to right, and taller means a higher yield. Each engraved line marks half a percentage point, with a heavier line at every
          whole one. The bright line is the week in the machine. Drag sideways to turn it.
        </p>
        <TimeSurface weeks={weeks} travel={travel} />
      </section>
    </>
  );
}

/** A gap in basis points, without a plus sign. */
const level = (bp: number) => formatBp(bp).replace("+", "");

/** What the two yields say about the shape of the curve, in words. */
function Shape({ slope }: { slope: number }) {
  if (slope > 0) return <p className="machine-shape">Ten years pay more than two. That is the usual shape: <Term id="yield-curve">the curve</Term> slopes up.</p>;
  if (slope < 0) return <p className="machine-shape">Two years pay more than ten. That is unusual, and desks call it an <Term id="inversion">inverted</Term> curve.</p>;
  return <p className="machine-shape">Two and ten years pay the same, so <Term id="yield-curve">the curve</Term> is flat between them.</p>;
}

/** The 2-year and 10-year yields. The higher one rides higher. The heights glide, but the numbers are always those of the date on show. */
function Beam({ week, weeks, travel }: { week: Week; weeks: Week[]; travel: Travel }) {
  const box = useRef<HTMLDListElement>(null);
  useLayoutEffect(() => travel.watch((at) => {
    const [short, long] = yieldsAt(weeks, at, ["2Y", "10Y"]);
    if (short == null || long == null) return;
    const tilt = Math.max(-34, Math.min(34, (long - short) * 14)); // pixels for each percentage point
    box.current!.style.setProperty("--tilt", `${tilt.toFixed(1)}px`);
  }), [travel, weeks]);
  return (
    <dl className="beam" ref={box}>
      <div><dt>Two years pay</dt><dd>{formatYield(week.yields["2Y"])}</dd></div>
      <div><dt>The gap</dt><dd>{formatBp(week.slopes["2s10s"] ?? 0)}</dd></div>
      <div><dt>Ten years pay</dt><dd>{formatYield(week.yields["10Y"])}</dd></div>
    </dl>
  );
}
