"use client";

import { useMemo, useRef, useState } from "react";
import Candles, { CandleLegend, type CandleScales } from "./Candles";
import type { SpreadMark } from "./CreditBuilder";
import RingLink from "./RingLink";
import Term from "./Term";
import Words from "./Words";
import { formatChange, formatLevel, toCandle, type Row } from "@/lib/candles";
import { useWidth } from "@/lib/chart";
import { monthYear, placeOf } from "@/lib/credit";
import { formatBp } from "@/lib/format";
import { RECESSION_SOURCE, RECESSIONS } from "@/lib/recessions";

const bp = (value: number) => formatLevel(value, "bp");
const change = (from: number, to: number) => formatChange(from, to, "bp");

/** Recessions as pale bands behind a row of candles. */
export function Recessions({ rows, period, scales: { x, bottom } }: { rows: Row[]; period: "year" | "quarter"; scales: CandleScales }) {
  return (
    <g className="cr-channel">
      {RECESSIONS.map(([from, to]) => {
        const a = Math.max(-0.5, placeOf(from, rows[0][0], period)), b = Math.min(rows.length - 0.5, placeOf(to, rows[0][0], period));
        return b > a && <rect key={from} x={x(a)} width={Math.max(2, x(b) - x(a))} y={14} height={bottom - 14} />;
      })}
    </g>
  );
}
export const RecessionKey = () => <span><i className="cr-key" />Recession (<a href={RECESSION_SOURCE} target="_blank" rel="noreferrer">NBER</a>)</span>;

/** Names the highest candle, on the side of it that has more room. */
function Peak({ x, y, gap, middle, children }: { x: number; y: number; gap: number; middle: number; children: React.ReactNode }) {
  const left = x > middle;
  return <text className="cr-peak" textAnchor={left ? "end" : "start"} x={left ? x - gap : x + gap} y={y}>{children}</text>;
}

type Props = {
  years: Row[]; quarters: Row[]; now: SpreadMark; widest: SpreadMark;
  /** The average spread in recession months and in all other months. */
  times: { recession: number; other: number };
  premium: number;
};

/** The average corporate spread since 1973, as candles. */
export default function CreditSpread({ years, quarters, now, widest, times, premium }: Props) {
  const [period, setPeriod] = useState<"year" | "quarter">("year");
  const box = useRef<HTMLDivElement>(null), width = useWidth(box, 1100), narrow = width < 620;
  const lately = useMemo(() => (narrow ? quarters.slice(-88) : quarters), [narrow, quarters]); // a phone has room for 22 years of quarters
  const rows = period === "year" ? years : lately;
  const candles = useMemo(() => rows.map((row) => toCandle(row, period)), [rows, period]);
  const peak = rows.findIndex((r) => widest.date >= r[0] && widest.date <= r[1]);
  const every = period === "quarter" && narrow ? 5 : 10;

  return (
    <section className="cr-band deep cr-bend">
      <div className="cr-top">
        <Words className="cr-big">The spread since 1973</Words>
        <div className="switch" role="group" aria-label="What each candle covers">
          <button aria-pressed={period === "year"} onClick={() => setPeriod("year")}>Years since {years[0][0].slice(0, 4)}</button>
          <button aria-pressed={period === "quarter"} onClick={() => setPeriod("quarter")}>Quarters since {lately[0][0].slice(0, 4)}</button>
        </div>
      </div>
      <p className="cr-say">
        A wide spread has meant trouble. It averaged <b>{Math.round(times.recession)} bp</b> in recession months and <b>{Math.round(times.other)} bp</b> in all the others.
      </p>
      <CandleLegend up="Spread widened" down="Spread narrowed"><RecessionKey /></CandleLegend>
      <div ref={box}>
        <Candles
          label={`Average corporate bond spread by ${period} since ${rows[0][0].slice(0, 4)}, with recessions shaded`}
          candles={candles} format={bp} change={change} height={narrow ? 320 : 450}
          tick={(c) => (Number(c.id.slice(0, 4)) % every === 0 && Number(c.id.slice(5, 7)) <= 3 ? c.id.slice(0, 4) : null)}
          overlay={(scales) => (
            <>
              <Recessions rows={rows} period={period} scales={scales} />
              {peak >= 0 && <Peak x={scales.x(peak)} gap={scales.width / 2 + 8} middle={scales.x((rows.length - 1) / 2)} y={scales.y(widest.spread) + 12}>{bp(widest.spread)}, {monthYear(widest.date)}</Peak>}
            </>
          )}
        />
      </div>
      <p className="cr-how">
        How to read this: each candle is one {period}, made of one average a month. Up means that investors asked companies for more extra <Term id="yield">yield</Term>, so company bonds lost value against Treasuries.
        The newest month is {monthYear(now.date, "long")}, at {bp(now.spread)}.
      </p>
      <div className="cr-pair">
        <p>
          <b>How much of it is nerves?</b> Fed staff also work out the part of the spread that the risk of <Term id="default">default</Term> does not explain. It is called the excess bond premium.
        </p>
        <p>
          In {monthYear(now.date, "long")} it was {formatBp(premium)}. {premium < 0 ? "Below zero, investors are accepting less than usual for the risk." : "Above zero, investors are asking for more than usual for the risk."}
        </p>
      </div>
      <RingLink href="/charts?line=spread&period=year&range=all">Open the spread on the chart desk</RingLink>
    </section>
  );
}
