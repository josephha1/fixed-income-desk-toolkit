"use client";

import { useRef } from "react";
import facts from "@/data/line_facts.json";
import { formatLevel, type Unit } from "@/lib/candles";
import type { LineInfo } from "@/lib/chartLines";
import { dayName, type Facts, type Move, type Standing } from "@/lib/chartMath";
import { formatBp, formatDate } from "@/lib/format";
import { useGlide } from "@/lib/glide";
import Words from "./Words";

type Props = { info: LineInfo; unit: Unit; onPick: (day: string) => void };

/** Where the newest number stands, how much the line usually moves, and its largest moves. The sums are in analytics/line_facts.py. */
export default function LineFacts({ info, unit, onPick }: Props) {
  const { newest: [day, newest], period, year, all, usual_move, largest_up, largest_down } = (facts as unknown as Record<string, Facts>)[info.id];
  const named = (iso: string) => dayName(iso, info.each);
  const size = (value: number) => (unit === "index" ? `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(2)}` : formatBp(value));
  const longest = Math.max(...[...largest_up, ...largest_down].map((move) => Math.abs(move[2])));
  const each = { day: "daily", week: "weekly", month: "monthly" }[info.each];
  const name = ([start, end]: Move) => period === "week" ? `Week to ${formatDate(end)}`
    : new Date(start).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) + (period === "quarter" ? ` to ${new Date(end).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" })}` : "");

  const list = (title: string, moves: Move[], kind: "rose" | "fell") => (
    <div>
      <h3>{title}</h3>
      <ol>{moves.map((move) => (
        <li key={move[0]}><button onClick={() => onPick(move[1])} aria-label={`${name(move)}: ${size(move[2])}. Show it on the chart`}>
          <span>{name(move)}</span><b>{size(move[2])}</b><i className={kind} style={{ transform: `scaleX(${Math.abs(move[2]) / longest})` }} />
        </button></li>
      ))}</ol>
    </div>
  );

  return (
    <section className="facts">
      <div className="heading">
        <Words key={info.id}>{`Is ${formatLevel(newest, unit)} high or low?`}</Words>
        <p>{info.name} on {named(day)}, next to its own past.</p>
      </div>
      <div className="arcs">
        <Arc title="Past 52 weeks" place={year} unit={unit} named={named} />
        <Arc title={`Since ${named(all.since)}`} place={all} unit={unit} named={named} />
      </div>
      <p className="rank">
        {all.rank > 99 ? `Almost every ${each} number` : all.rank < 1 ? `Fewer than 1 in 100 ${each} numbers` : `Out of every 100 ${each} numbers`} since {named(all.since)}
        {all.rank > 99 || all.rank < 1 ? " " : <>, <b>{all.rank}</b> </>}
        {all.rank > 99 ? "was" : "were"} at or below this level.
      </p>
      <div className="usual">
        <h3>A usual {period}</h3>
        <b>{unit === "index" ? usual_move.toFixed(2) : `${usual_move} bp`}</b>
        <p>About half of all {period}s moved more than this, up or down, and about half moved less.{unit === "index" ? " The index runs from 0 to 1." : " One bp, or basis point, is 0.01%."}</p>
      </div>
      <div className="largest">
        {list(`Five largest ${period}s up`, largest_up, "rose")}
        {list(`Five largest ${period}s down`, largest_down, "fell")}
        <p>Pick one to see it on the chart. The first {period} is left out, because no number came before it.</p>
      </div>
    </section>
  );
}

/** A curve from the lowest number to the highest, with the newest one resting on it. */
function Arc({ title, place, unit, named }: { title: string; place: Standing; unit: Unit; named: (iso: string) => string }) {
  const box = useRef<SVGSVGElement>(null);
  const share = useGlide((place.share ?? 50) / 100, (a, b, t) => a + (b - a) * t, box, { ms: 700 });
  const y = (t: number) => 24 + 230 * t * (1 - t);
  return (
    <figure>
      <h3>{title}</h3>
      <svg ref={box} viewBox="0 0 520 112" role="img" aria-label={place.share == null ? `${title}: the line has not moved.` : `${title}: ${place.share}% of the way from the low to the high.`}>
        <path className="curve" d="M20 24Q260 139 500 24" /><circle cx="20" cy="24" r="6" /><circle cx="500" cy="24" r="6" />
        {place.share != null && <g transform={`translate(${20 + 480 * share} ${y(share)})`}><circle className="here" r="22" /><text textAnchor="middle" y="5">{Math.round(share * 100)}%</text></g>}
      </svg>
      <figcaption><span>Low<b>{formatLevel(place.low[1], unit)}</b>{named(place.low[0])}</span><span>High<b>{formatLevel(place.high[1], unit)}</b>{named(place.high[0])}</span></figcaption>
    </figure>
  );
}
