"use client";

import { useMemo, useRef, useState } from "react";
import Candles, { CandleLegend } from "./Candles";
import Words from "./Words";
import { formatChange, toCandle, type Row } from "@/lib/candles";
import { useWidth } from "@/lib/chart";
import { percent } from "@/lib/curveWords";
import { formatDate } from "@/lib/format";
import type { Forwards } from "@/lib/types";

const PHONE = 32; // a phone has room for this many candles, which is eight years of quarters

/** Every quarter or year of one forward rate since 2006. */
export default function CurvePast({ periods, start, length }: Pick<Forwards, "periods" | "start" | "length">) {
  const box = useRef<HTMLDivElement>(null);
  const small = useWidth(box, 1180) < 620;
  const [period, setPeriod] = useState<"quarter" | "year">("quarter");
  const candles = useMemo(() => {
    const all = (periods[period] as Row[]).map((row) => toCandle(row, period));
    return small ? all.slice(-PHONE) : all;
  }, [periods, period, small]);

  const years = periods.year, last = years[years.length - 1];
  const top = years.reduce((a, b) => (b[3] > a[3] ? b : a)), bottom = years.reduce((a, b) => (b[4] < a[4] ? b : a));
  const every = period === "year" ? (small ? 4 : 2) : small ? 2 : 3;

  return (
    <section className="cl-past" aria-labelledby="curve-past">
      <div className="rt-top">
        <Words id="curve-past" className="rt-title">{`The ${start}y${length}y since ${years[0][0].slice(0, 4)}`}</Words>
        <p>
          The rate for {length} years, starting in {start}, was {percent(last[5])} on {formatDate(last[1])}. It has been as high as {percent(top[3])} (in {top[0].slice(0, 4)}) and
          as low as {percent(bottom[4])} (in {bottom[0].slice(0, 4)}). It skips the next {start} years, so it says more about the long run than about the next Fed meeting.
        </p>
      </div>
      <div className="cl-screen" ref={box}>
        <div className="cl-bar">
          <CandleLegend up="It rose" down="It fell" />
          <div className="switch" role="group" aria-label="One candle for each">
            <span>One candle for each</span>
            <button aria-pressed={period === "quarter"} onClick={() => setPeriod("quarter")}>Quarter</button>
            <button aria-pressed={period === "year"} onClick={() => setPeriod("year")}>Year</button>
          </div>
        </div>
        <Candles
          label={`The ${start}y${length}y forward rate, one candle for each ${period}`} candles={candles} height={small ? 320 : 420}
          format={(v) => percent(v)} change={(from, to) => formatChange(from, to, "percent")}
          tick={({ id }) => (Number(id.slice(0, 4)) % every === 0 && (period === "year" || id.slice(5, 7) === "01") ? id.slice(0, 4) : null)}
        />
        <p>
          <b>How to read this.</b> Each candle is one {period}, from {candles[0].name} to {candles[candles.length - 1].name}. It opens at the last value before the {period} and
          closes at the last value in it. The thin line reaches the highest and lowest daily values. Each daily value is worked out from the curve that Treasury published that day.
        </p>
      </div>
    </section>
  );
}
