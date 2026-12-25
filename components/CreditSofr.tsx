"use client";

import { useMemo, useRef, useState } from "react";
import Candles, { CandleLegend, type CandleScales } from "./Candles";
import Freshness from "./Freshness";
import RingLink from "./RingLink";
import Term from "./Term";
import Words from "./Words";
import { formatChange, formatLevel, toCandle, type Row } from "@/lib/candles";
import { useWidth } from "@/lib/chart";
import { MOMENTS, monthTicks, monthYear, placeInBp, placeWords, rangeOn, rangeSteps, recentWeeks, weeksAround, type Range } from "@/lib/credit";
import { formatDate, formatYield } from "@/lib/format";
import { useMarket } from "@/lib/useFigures";

type Props = {
  weeks: Row[]; months: Row[]; ranges: Range[];
  averages: { date: string; days30: number; days90: number };
  /** How many weeks ended with SOFR inside the range. */
  inside: number;
};
const percent = (value: number) => formatLevel(value, "percent");
const change = (from: number, to: number) => formatChange(from, to, "percent");

/** SOFR as candles inside the Fed's target range, which is drawn as a channel behind them. */
export default function CreditSofr({ weeks, months, ranges, averages, inside }: Props) {
  const { sofr, target } = useMarket(); // a newer rate than the chart's, when one has come out
  const [view, setView] = useState<"weeks" | "months" | number>("weeks"); // a number is the place of a moment in MOMENTS
  const box = useRef<HTMLDivElement>(null), width = useWidth(box, 1100), narrow = width < 620;
  const moment = typeof view === "number" ? MOMENTS[view] : null, monthly = view === "months";

  const recent = useMemo(() => recentWeeks(weeks, ranges), [weeks, ranges]);
  const rows = useMemo(() => (view === "months" ? months : view === "weeks" ? recent : weeksAround(weeks, ranges, MOMENTS[view].day)), [view, months, recent, weeks, ranges]);
  const candles = useMemo(() => rows.map((row) => toCandle(row, monthly ? "month" : "week")), [rows, monthly]);
  const steps = useMemo(() => rangeSteps(rows, monthly ? "month" : "week", ranges), [rows, monthly, ranges]);
  const names = useMemo(() => monthTicks(rows, width - 72), [rows, width]);
  const year = (id: string) => (id.slice(5, 7) === "01" && (!narrow || Number(id.slice(0, 4)) % 2 === 0) ? id.slice(0, 4) : null);

  const channel = ({ x, y }: CandleScales) => {
    const edge = (side: "low" | "high") => steps.map((s, i) => `${i ? "V" : `M${x(s.from)} `}${y(s[side]).toFixed(1)}H${x(s.to).toFixed(1)}`).join("");
    return (
      <>
        <g className="cr-channel">
          {steps.map((s) => <rect key={s.from} x={x(s.from)} width={x(s.to) - x(s.from)} y={y(s.high)} height={y(s.low) - y(s.high)} />)}
          <path d={edge("high")} /><path d={edge("low")} />
        </g>
        {MOMENTS.map((m, n) => {
          const i = rows.findIndex((r) => m.day <= r[1]);
          if (i < 0 || m.day < rows[0][0]) return null;
          const top = 14 + (narrow && n % 2 ? 19 : 0), r = narrow ? 9 : 12; // two rows of flags on a phone, so they do not touch
          return (
            <g key={m.day} className={n === view ? "cr-flag on" : "cr-flag"} transform={`translate(${x(i).toFixed(1)} 0)`} onClick={() => setView(n)}>
              <line y1={top + r} y2={Math.max(top + r, y(rows[i][3]) - 5)} /><circle cy={top} r={r} /><text y={top + 4}>{n + 1}</text>
            </g>
          );
        })}
      </>
    );
  };
  const onDay = moment && rangeOn(moment.day, ranges);

  return (
    <>
      <section className="cr-open">
        <Words className="cr-mid">What cash costs overnight</Words>
        <p className="cr-say">
          Borrowing cash overnight costs <b>{formatYield(sofr.value)}</b> a year. That is {placeWords(sofr.value, target.low, target.high)}.
        </p>
        <div className="cr-pair">
          <p>
            Banks, dealers and funds lend each other cash for one night, with US Treasuries as the guarantee. The middle rate of those loans, weighted by size, is <Term id="sofr">SOFR</Term>. Many company loans are priced from it.
            The Fed sets its range for a sister rate, <Term id="fed-funds">fed funds</Term>, so SOFR can leave it.
          </p>
          <p>
            For {formatDate(sofr.date)} it is {placeInBp(sofr.value, target.low, target.high)}. A <Term id="basis-point">basis point</Term>, or bp, is 0.01%.
            The New York Fed&apos;s averages for {formatDate(averages.date)} are {formatYield(averages.days30)} over 30 days and {formatYield(averages.days90)} over 90 days.
          </p>
        </div>
        <Freshness about="sofr" />
      </section>

      <section className="cr-band deep cr-arch">
        <div className="cr-top">
          <Words className="cr-big">The Fed&apos;s channel</Words>
          <div className="switch" role="group" aria-label="What each candle covers">
            <button aria-pressed={view === "weeks"} onClick={() => setView("weeks")}>Weeks since {monthYear(recent[0][0])}</button>
            <button aria-pressed={monthly} onClick={() => setView("months")}>Months since {months[0][0].slice(0, 4)}</button>
          </div>
        </div>
        <p className="cr-lede">
          The pale channel is the Fed&apos;s target range and the candles are SOFR. When they climb over the top, cash is usually scarce.
        </p>
        <h3 className="cr-sub">Four days that stood out. Tap one to jump there.</h3>
        <ol className="cr-moments">
          {MOMENTS.map((m, n) => (
            <li key={m.day}>
              <button aria-pressed={n === view} onClick={() => setView(n === view ? "weeks" : n)}>
                <i aria-hidden="true">{n + 1}</i><span>{narrow ? monthYear(m.day) : formatDate(m.day)}</span><b>{m.name}</b>
              </button>
            </li>
          ))}
        </ol>
        <CandleLegend up="Cash got more expensive" down="Cash got cheaper"><span><i className="cr-key" />The Fed&apos;s target range</span></CandleLegend>
        <div ref={box}>
          <Candles
            label={`SOFR by ${monthly ? "month" : "week"} from ${formatDate(rows[0][0])} to ${formatDate(rows[rows.length - 1][1])}, inside the Fed's target range`}
            candles={candles} format={percent} change={change} height={narrow ? 300 : 430}
            tick={(c, i) => (monthly ? year(c.id) : names.get(i) ?? null)} overlay={channel}
          />
        </div>
        <div className="cr-under">
          <p className="cr-how">
            How to read this: each candle is one {monthly ? "month" : "week"}. It opens at the last rate before the {monthly ? "month" : "week"} and closes at the last rate in it.
            The thin line reaches the highest and lowest daily rate. The chart ends on {formatDate(rows[rows.length - 1][1])}.
          </p>
          <div className="cr-story" aria-live="polite">
            {moment ? (
              <p key={moment.day}>
                <b>{formatDate(moment.day)}.</b> {moment.story} {onDay && <>The Fed&apos;s range was {onDay.low.toFixed(2)} to {onDay.high.toFixed(2)}%. </>}
                <small>
                  Source: {moment.sources.map(([name, address], i) => <span key={address}>{i > 0 && ", "}<a href={address} target="_blank" rel="noreferrer">{name}</a></span>)}. Rates: New York Fed.
                </small>
              </p>
            ) : <p>SOFR ended inside the channel in {inside} of the {weeks.length} weeks since {monthYear(weeks[0][0], "long")}. Each of these days shows a different reason for a sudden move.</p>}
          </div>
        </div>
        <RingLink href={`/charts?line=sofr&period=${monthly ? "month&range=all" : moment ? `week&from=${rows[0][0]}&to=${rows[rows.length - 1][1]}` : "week&range=1y"}`}>Open this on the chart desk</RingLink>
      </section>
    </>
  );
}
