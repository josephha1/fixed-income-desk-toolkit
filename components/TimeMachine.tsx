"use client";

import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import DriftCurve, { type CurveHandle } from "./DriftCurve";
import Hero from "./Hero";
import River, { type Moment } from "./River";
import SlopeChart from "./SlopeChart";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { explainMove } from "@/lib/moves";
import { useMotion } from "@/lib/motion";
import { createTravel, yieldsAt, type Mode, type Travel } from "@/lib/travel";
import type { Curve, Tenor, Week } from "@/lib/types";

const YieldSurface = dynamic(() => import("./YieldSurface"), {
  ssr: false,
  loading: () => <div className="surface" />,
});

const MOMENTS: Moment[] = [
  { date: "2006-11-17", name: "Pre-crisis inversion", story: "The 2-year paid more than the 10-year. Investors expected the Fed's next moves to be cuts. The recession began about a year later, in December 2007." },
  { date: "2008-09-19", name: "Lehman week", story: "Lehman Brothers filed for bankruptcy on Monday, September 15. Money ran to the safest, shortest Treasuries, so look at the far left of the curve." },
  { date: "2011-02-04", name: "Steepest curve", story: "The widest weekly 2s10s here. The Fed held short rates near zero while long yields rose on hopes of recovery and worries about inflation." },
  { date: "2020-03-20", name: "Covid crash", story: "The Fed had just cut its target range to 0–0.25% on March 15. Short yields fell almost to zero within weeks." },
  { date: "2022-10-21", name: "Rate shock", story: "The Fed was raising rates in steps of 0.75%. Two-year yields jumped faster than ten-year yields, and the curve inverted." },
  { date: "2023-06-30", name: "Deepest inversion", story: "The lowest weekly 2s10s here. Markets priced a high Fed rate now and lower rates later." },
];
const TRAIL = [4, 8, 12, 16]; // weeks behind the picked week

type Props = { tenors: Tenor[]; latest: Curve; weeks: Week[] };

const OPENING = (
  <Hero title="Curve time machine" image="floor">
    Twenty years of the Treasury curve. Press play, throw the river, or jump straight to a crisis.
  </Hero>
);

export default function TimeMachine({ tenors, latest, weeks }: Props) {
  const last = weeks.length - 1;
  const moments = useMemo(() => MOMENTS.map((m) => ({ ...m, i: Math.max(0, weeks.findIndex((w) => w.date >= m.date)) })), [weeks]);
  const start = moments[moments.length - 1].i;
  const [index, setIndex] = useState(start);
  const [mode, setMode] = useState<Mode>("rest");
  const playing = mode === "play";
  const [travel] = useState(() => createTravel({ last, start, slowNear: moments.map((m) => m.i), onIndex: setIndex, onMode: setMode }));

  const moving = useMotion();
  const page = useRef<HTMLElement>(null), curve = useRef<CurveHandle>(null);
  useEffect(() => { travel.setMoving(moving, page.current!.closest("main")!); }, [travel, moving]);
  useEffect(() => () => travel.stop(), [travel]);

  // The picked curve glides. The fainter ones are the real curves 4, 8, 12 and 16 weeks before it.
  useEffect(() => {
    const labels = tenors.map((t) => t.label);
    return travel.watch((at) => curve.current?.draw(
      yieldsAt(weeks, at, labels), TRAIL.filter((back) => at >= back).map((back) => yieldsAt(weeks, at - back, labels)),
    ));
  }, [travel, tenors, weeks]);

  const week = weeks[index], move = week.quarter_move;
  const moment = moments.find((m) => m.i === index);
  // While the river plays, the story of the last stone stays up until the next one, so there is time to read it
  const story = moment ?? (playing ? moments.findLast((m) => m.i - index < 8) : undefined);
  const top = useMemo(() => Math.ceil(Math.max(...weeks.flatMap((w) => Object.values(w.yields) as number[])) - 0.1), [weeks]);

  return (
    <>
      {OPENING}
      <section className="voyage" ref={page} aria-label="Pick a week">
        <River weeks={weeks} travel={travel} moments={moments} />
        <div className="player">
          <button className="btn primary" onClick={() => (playing ? travel.pause() : travel.play())}>{playing ? "Pause" : "Play"}</button>
          <input
            type="range" min={0} max={last} value={index} aria-label="Week"
            aria-valuetext={formatDate(week.date)} onChange={(e) => travel.glideTo(Number(e.target.value), 0.07)}
          />
          <output aria-live={mode === "rest" ? "polite" : "off"}>{formatDate(week.date)}</output>
        </div>
        <div className="moments">
          {moments.map((m) => (
            <button key={m.date} className="btn" aria-pressed={m === moment} onClick={() => travel.glideTo(m.i)}>{m.name}</button>
          ))}
        </div>
        <p className="story">
          {story ? <><b>{story.name}, {formatDate(weeks[story.i].date)}.</b> {story.story}</>
            : <>Drag or throw the river, tap a stone, or use the slider. The river is wider when the <span>10-year</span> yield is higher, and hatched during a recession. Play slows down near each stone.</>}
        </p>
      </section>

      <div className="grid">
        <section className="panel pool">
          <div className="legend">
            <span><i className="now" />{formatDate(week.date)}</span>
            <span><i className="now faint" />4 to 16 weeks earlier</span>
            <span><i className="then" />{formatDate(latest.date)}</span>
          </div>
          <DriftCurve
            ref={curve} tenors={tenors} main={week} still={latest} range={[0, top]}
            mainName={formatDate(week.date)} stillName={formatDate(latest.date)}
          />
        </section>
        <aside className="panel">
          <h2>{formatDate(week.date)}</h2>
          <Beam weeks={weeks} travel={travel} slope={week.slopes["2s10s"] ?? 0} />
          {/* Long text stays still while time runs, and comes back when it stops */}
          <div className="quarter">
            {mode !== "rest" ? <p className="lead">The move over the prior 3 months is explained here when you stop.</p> : move && (
              <>
                <h3>Prior 3 months: {move.name.toLowerCase()}</h3>
                <p>2Y {formatBp(move.short_bp)}, 10Y {formatBp(move.long_bp)}. {explainMove(move)}</p>
              </>
            )}
          </div>
        </aside>
      </div>

      <section className="panel pool other">
        <h2>Slope of the curve</h2>
        <p className="lead">
          Think of zero as the tide line. When a slope goes under water, the curve is inverted: the shorter bond pays more than the longer one.
          Drag across the chart to travel through time.
        </p>
        <div className="legend">
          <span><i className="now" />2s10s</span>
          <span><i className="then" />5s30s</span>
          <span><i className="box tide-key" />Below zero, inverted</span>
          <span><i className="box" />Recession (<a href="https://www.nber.org/research/data/us-business-cycle-expansions-and-contractions">NBER</a>)</span>
        </div>
        <SlopeChart weeks={weeks} index={index} travel={travel} />
      </section>

      <section className="panel pool">
        <h2>Two decades of yields in one shape</h2>
        <p className="lead">
          Taller and lighter mean higher yields. Each contour line marks half a percentage point, with a heavier line at every whole one.
          The bright lime line is the week you picked. Drag sideways to turn it.
        </p>
        <YieldSurface weeks={weeks} travel={travel} />
      </section>
    </>
  );
}

/** The 2-year and 10-year yields at the two ends of a beam. The higher yield rides higher. */
function Beam({ weeks, travel, slope }: { weeks: Week[]; travel: Travel; slope: number }) {
  const box = useRef<HTMLDListElement>(null);
  useLayoutEffect(() => travel.watch((at) => {
    const [short, long] = yieldsAt(weeks, at, ["2Y", "10Y"]);
    if (short == null || long == null) return;
    const [two, ten, gap] = box.current!.querySelectorAll("dd");
    const tilt = Math.max(-45, Math.min(45, (long - short) * 16)); // pixels for each percentage point
    box.current!.style.setProperty("--tilt", `${tilt.toFixed(1)}px`);
    box.current!.style.setProperty("--lean", (-tilt / 96).toFixed(3)); // the circles are 192 pixels apart
    two.textContent = formatYield(short); ten.textContent = formatYield(long);
    gap.textContent = formatBp(Math.round((long - short) * 100));
  }), [travel, weeks]);
  return (
    <>
      <dl className="beam" ref={box}>
        <div><dt>2Y yield</dt><dd /></div>
        <div><dt>10Y yield</dt><dd /></div>
        <div><dt>2s10s</dt><dd /></div>
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="0" x2="100" y1="50" y2="50" /></svg>
      </dl>
      <p>{slope > 0 ? "The 10-year pays more than the 2-year, so this slope is normal." : slope < 0 ? "The 2-year pays more than the 10-year, so the curve is inverted." : "The 2-year and 10-year pay the same, so the curve is flat."}</p>
    </>
  );
}
