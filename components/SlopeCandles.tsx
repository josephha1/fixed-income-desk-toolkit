"use client";

import { memo, useMemo, useRef } from "react";
import Candles, { CandleLegend, type CandleScales } from "./Candles";
import { formatChange, formatLevel, toCandle, type Row } from "@/lib/candles";
import { useWidth } from "@/lib/chart";
import { RECESSIONS } from "@/lib/recessions";

const TOP = 14; // where the plot of components/Candles.tsx begins, in pixels

type Props = {
  quarters: Row[];
  /** The quarter that the machine stands in. */
  picked: number;
  onPick: (quarter: number) => void;
};

/** The gap between the 10-year and the 2-year, one candle for each quarter. A tap on a candle moves the time machine. */
export default memo(function SlopeCandles({ quarters, picked, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null), aimed = useRef<number | null>(null);
  const phone = useWidth(box, 1180) < 640;
  const candles = useMemo(() => quarters.map((row) => toCandle(row, "quarter")), [quarters]);
  const first = Number(quarters[0][0].slice(0, 4)), last = Number(quarters[quarters.length - 1][0].slice(0, 4));

  /** Where a date falls on the row of candles. 8 is the middle of the ninth candle, 8.5 the line between it and the next. */
  const place = (iso: string) => {
    const [year, month, day] = iso.split("-").map(Number);
    return (year - first) * 4 + (month - 1 + day / 31) / 3 - 0.5;
  };

  const marks = ({ x, y, width, bottom }: CandleScales) => {
    const { high, low } = candles[picked], ring = Math.max(width + 5, 12);
    return (
      <>
        {RECESSIONS.filter(([from]) => from >= quarters[0][0]).map(([from, to]) => (
          <g key={from} className="slump">
            <rect x={x(place(from))} width={x(place(to)) - x(place(from))} y={TOP} height={bottom - TOP} />
            <text x={x(place(from)) + (phone ? 0 : 6)} y={TOP + 12}>Recession</text>
          </g>
        ))}
        {/* The name of the zero line goes where the candles are far above it */}
        <text className="tideline" x={x(place("2009-10-01"))} y={y(0) + 18}>
          {(phone ? ["Below this line,", "two years pay", "more than ten"] : ["Below this line, two years pay more than ten"]).map((part, i) => <tspan key={part} x={x(place("2009-10-01"))} dy={i && 15}>{part}</tspan>)}
        </text>
        <rect className="here" x={x(picked) - ring / 2} width={ring} y={y(high) - 7} height={y(low) - y(high) + 14} rx={ring / 2} />
      </>
    );
  };

  return (
    <>
      <CandleLegend up="The gap grew: a steeper curve" down="The gap shrank: a flatter curve">
        <span><i className="box" />Recession (<a href="https://www.nber.org/research/data/us-business-cycle-expansions-and-contractions">NBER</a>)</span>
        <span><i className="here-key" />Where the machine is</span>
      </CandleLegend>
      <div
        className="slope-candles" ref={box}
        onClick={() => { if (aimed.current != null) onPick(aimed.current); }}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && aimed.current != null) { e.preventDefault(); onPick(aimed.current); } }}
      >
        <Candles
          label="The 10-year yield minus the 2-year yield, one candle for each quarter since 2006. Press Enter to move the time machine to a quarter"
          candles={candles} height={phone ? 340 : 420} overlay={marks}
          format={(v) => formatLevel(v, "bp")} change={(from, to) => formatChange(from, to, "bp")}
          tick={(c) => { const year = Number(c.id.slice(0, 4)); return c.name.startsWith("Q1") && (last - year) % (phone ? 5 : 2) === 0 ? String(year) : null; }}
          onRead={(i) => { if (i != null) aimed.current = i; }}
        />
      </div>
    </>
  );
});
