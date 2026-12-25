"use client";

import { useMemo, useRef, useState } from "react";
import Candles, { CandleLegend } from "./Candles";
import { Dial } from "./CreditInstruments";
import { RecessionKey, Recessions } from "./CreditSpread";
import Glide from "./Glide";
import Term from "./Term";
import Words from "./Words";
import { formatChange, formatLevel, toCandle, type Row } from "@/lib/candles";
import { useWidth } from "@/lib/chart";
import { strainWords } from "@/lib/credit";
import { formatDate } from "@/lib/format";

type Week = { date: string; value: number };
export type Health = { quarters: Row[]; now: Week; rank: number; calmest: Week; worst: Week };
type Props = { ig: Health; hy: Health; weeks: number; since: string };

const level = (value: number) => formatLevel(value, "index");
const change = (from: number, to: number) => formatChange(from, to, "index");

/** The New York Fed's distress index: today's reading in plain words, then its history as candles. */
export default function CreditHealth({ ig, hy, weeks, since }: Props) {
  const [safer, setSafer] = useState(false);
  const box = useRef<HTMLDivElement>(null), narrow = useWidth(box, 1100) < 620;
  const { quarters, now, rank, calmest, worst } = safer ? ig : hy, who = safer ? "safer" : "riskier";
  const candles = useMemo(() => quarters.map((row) => toCandle(row, "quarter")), [quarters]);

  return (
    <section className="cr-band paper cr-arch">
      <div className="cr-health">
        <div>
          <Words className="cr-big">Is the bond market working?</Words>
          <div className="switch" role="group" aria-label="Which companies">
            <button aria-pressed={!safer} onClick={() => setSafer(false)}>Riskier companies</button>
            <button aria-pressed={safer} onClick={() => setSafer(true)}>Safer companies</button>
          </div>
          <p className="cr-say" aria-live="polite">{strainWords(rank)}</p>
          <p className="cr-lede">
            For {safer ? <Term id="investment-grade">investment grade</Term> : <Term id="high-yield">high yield</Term>} bonds, which come from {who} companies, the reading for the week to {formatDate(now.date)} was {level(now.value)}.
            Of every 100 weeks since {since}, about {rank} were this calm or calmer. &quot;Usual&quot; here means the middle half of all {weeks.toLocaleString("en-US")} weeks.
          </p>
        </div>
        <Dial value={now.value} calmest={calmest.value} worst={worst.value}>
          <b><Glide value={now.value} format={level} /></b>
          <span>{safer ? "Investment grade" : "High yield"}</span>
        </Dial>
      </div>
      <p className="cr-lede">
        The index puts many signs together: how many new bonds are sold, how easily old ones trade, and at what prices. It rises when many of them get worse at once.
        The small ticks beside the dial mark the calmest week ({level(calmest.value)}, {formatDate(calmest.date)}) and the worst one ({level(worst.value)}, {formatDate(worst.date)}).
      </p>
      <div className="cr-screen deep">
        <CandleLegend up="More strain" down="Less strain"><RecessionKey /></CandleLegend>
        <div ref={box}>
          <Candles
            label={`Distress index for bonds of ${who} companies by quarter since ${since}, with recessions shaded`}
            candles={candles} format={level} change={change} height={narrow ? 300 : 400}
            tick={(c) => (Number(c.id.slice(0, 4)) % 5 === 0 && Number(c.id.slice(5, 7)) <= 3 ? c.id.slice(0, 4) : null)}
            overlay={(scales) => <Recessions rows={quarters} period="quarter" scales={scales} />}
          />
        </div>
        <p className="cr-how">How to read this: each candle is one quarter, made of one reading a week. Up means that company bonds became harder to sell and to trade. The New York Fed publishes the weeks once a month.</p>
      </div>
    </section>
  );
}
