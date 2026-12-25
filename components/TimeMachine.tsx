"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import CurveChart from "./CurveChart";
import Hero from "./Hero";
import SlopeChart from "./SlopeChart";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { MOVE_MEANING } from "@/lib/moves";
import type { Curve, Tenor, Week } from "@/lib/types";

const YieldSurface = dynamic(() => import("./YieldSurface"), {
  ssr: false,
  loading: () => <div className="surface" />,
});

const MOMENTS = [
  { date: "2006-11-17", name: "Pre-crisis inversion", story: "The 2-year paid more than the 10-year. Investors expected the Fed's next moves to be cuts. The recession began about a year later, in December 2007." },
  { date: "2008-09-19", name: "Lehman week", story: "Lehman Brothers filed for bankruptcy on Monday, September 15. Money ran to the safest, shortest Treasuries, so look at the far left of the curve." },
  { date: "2011-02-04", name: "Steepest curve", story: "The widest weekly 2s10s here. The Fed held short rates near zero while long yields rose on hopes of recovery and worries about inflation." },
  { date: "2020-03-20", name: "Covid crash", story: "The Fed had just cut its target range to 0–0.25% on March 15. Short yields fell almost to zero within weeks." },
  { date: "2022-10-21", name: "Rate shock", story: "The Fed was raising rates in steps of 0.75%. Two-year yields jumped faster than ten-year yields, and the curve inverted." },
  { date: "2023-06-30", name: "Deepest inversion", story: "The lowest weekly 2s10s here. Markets priced a high Fed rate now and lower rates later." },
];
const PLAY_STEP = 2; // weeks per frame
const PLAY_DELAY = 60; // milliseconds

type Props = { tenors: Tenor[]; latest: Curve; weeks: Week[] };

export default function TimeMachine({ tenors, latest, weeks }: Props) {
  const last = weeks.length - 1;
  const find = (date: string) => Math.max(0, weeks.findIndex((w) => w.date >= date));
  const [index, setIndex] = useState(() => find("2023-06-30"));
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setIndex((i) => Math.min(last, i + PLAY_STEP)), PLAY_DELAY);
    return () => clearInterval(timer);
  }, [playing, last]);
  useEffect(() => { if (index === last) setPlaying(false); }, [index, last]);

  function go(i: number) { setPlaying(false); setIndex(i); }
  function togglePlay() {
    if (!playing && index === last) setIndex(0);
    setPlaying(!playing);
  }

  const week = weeks[index], move = week.quarter_move;
  const moment = MOMENTS.find((m) => find(m.date) === index);
  const top = Math.ceil(Math.max(...weeks.flatMap((w) => Object.values(w.yields) as number[])) - 0.1);

  return (
    <>
      <Hero title="Curve time machine" image="floor" petals={16}>
        Twenty years of the Treasury curve. Press play, or jump straight to a crisis.
      </Hero>
      <div className="player">
        <button className="btn primary" onClick={togglePlay}>{playing ? "Pause" : "Play"}</button>
        <input
          type="range" min={0} max={last} value={index} aria-label="Week"
          aria-valuetext={formatDate(week.date)} onChange={(e) => go(Number(e.target.value))}
        />
        <output>{formatDate(week.date)}</output>
      </div>
      <div className="moments">
        {MOMENTS.map((m) => (
          <button key={m.date} className="btn" aria-pressed={m === moment} onClick={() => go(find(m.date))}>{m.name}</button>
        ))}
      </div>

      <div className="grid">
        <section className="panel">
          <div className="legend">
            <span><i className="then" />{formatDate(week.date)}</span>
            <span><i className="now" />{formatDate(latest.date)}</span>
          </div>
          <CurveChart
            tenors={tenors} now={latest} then={week} range={[0, top]}
            nowName={formatDate(latest.date)} thenName={formatDate(week.date)}
          />
        </section>
        <aside className="panel">
          <h2>{moment ? moment.name : formatDate(week.date)}</h2>
          {moment && <p>{moment.story}</p>}
          <dl>
            <dt>2Y yield</dt><dd>{formatYield(week.yields["2Y"])}</dd>
            <dt>10Y yield</dt><dd>{formatYield(week.yields["10Y"])}</dd>
            <dt>2s10s</dt><dd>{formatBp(week.slopes["2s10s"] ?? 0)}</dd>
          </dl>
          {move && (
            <>
              <h3>Prior 3 months: {move.name.toLowerCase()}</h3>
              <p>2Y {formatBp(move.short_bp)}, 10Y {formatBp(move.long_bp)}. {MOVE_MEANING[move.name]}</p>
            </>
          )}
        </aside>
      </div>

      <section className="panel">
        <h2>Slope of the curve</h2>
        <p className="lead">Below zero, the curve is inverted. Drag across the chart to travel through time.</p>
        <div className="legend">
          <span><i className="s1" />2s10s</span>
          <span><i className="s2" />5s30s</span>
          <span><i className="box" />Recession (<a href="https://www.nber.org/research/data/us-business-cycle-expansions-and-contractions">NBER</a>)</span>
        </div>
        <SlopeChart weeks={weeks} index={index} onPick={go} />
      </section>

      <section className="panel">
        <h2>Two decades of yields in one shape</h2>
        <p className="lead">
          Height and brighter green mean higher yields. The orange line is the week you picked. Drag to rotate.
        </p>
        <YieldSurface weeks={weeks} index={index} />
      </section>
    </>
  );
}
