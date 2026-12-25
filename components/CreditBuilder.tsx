"use client";

import { useState } from "react";
import { CoinStack } from "./CreditInstruments";
import Glide from "./Glide";
import Slider from "./Slider";
import Term from "./Term";
import Words from "./Words";
import { companyCost, dollars, exactPercent, monthYear } from "@/lib/credit";
import { formatDate } from "@/lib/format";
import { useMarket } from "@/lib/useFigures";

export type SpreadMark = { date: string; spread: number };
type Props = { now: SpreadMark; narrowest: SpreadMark; widest: SpreadMark; history: number[] };

const LENGTHS = ["2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y"];
const LEAST = 50, MOST = 800; // basis points: the ends of the slider
const inBp = (value: number) => `${Math.round(value * 10) / 10} bp`;

/** Pick a loan, and see the Treasury yield and the spread add up to what a company pays. */
export default function CreditBuilder({ now, narrowest, widest, history }: Props) {
  const { latest } = useMarket();
  const [millions, setMillions] = useState(100), [length, setLength] = useState("10Y"), [spread, setSpread] = useState(now.spread);
  const treasury = latest.yields[length], years = Number(length.slice(0, -1));
  const cost = companyCost(millions * 1_000_000, treasury, spread);
  const marks: [string, SpreadMark][] = [["Narrowest", narrowest], ["Average now", now], ["Widest", widest]];
  const wider = history.filter((v) => v >= spread).length;
  const mark = marks.find(([, m]) => m.spread === spread);

  return (
    <section className="cr-band lime cr-slope">
      <div className="cr-build">
        <div className="cr-ask">
          <Words className="cr-big">What a company pays</Words>
          <p className="cr-lede">
            A company pays what the US government pays, plus something extra for the risk that it may not pay back. That extra is the <Term id="spread">spread</Term>. Build a loan and watch the two add up.
          </p>
          <Slider label="The loan" unit="million dollars" value={millions} min={1} max={1000} step={1} onChange={setMillions} />
          <div className="cr-years" role="group" aria-label="For how many years">
            <span>For how many years</span>
            {LENGTHS.map((l) => <button key={l} aria-pressed={l === length} aria-label={`${l.slice(0, -1)} years`} onClick={() => setLength(l)}>{l.slice(0, -1)}</button>)}
          </div>
          <Slider label="The spread" unit="bp" value={spread} min={LEAST} max={MOST} step={1} onChange={setSpread} />
          <SpreadMarks marks={marks} spread={spread} onPick={setSpread} />
          <p className="cr-rare" aria-live="polite">
            {inBp(spread)} is {exactPercent(spread / 100)}.{" "}
            {mark ? `This is the average of ${monthYear(mark[1].date, "long")}. ` : ""}
            {wider === 0 ? "No month since 1973 had an average this wide." : `The average was this wide or wider in ${wider} of the ${history.length} months since 1973.`}
          </p>
        </div>
        <div>
          <CoinStack base={treasury} extra={cost.extraRate} note={`${years}-year Treasury`} record={{ spread: widest.spread / 100, name: monthYear(widest.date) }} />
          <p className="cr-small">Each coin is a quarter of a percent, and a thin coin is what is left over. The heights are to scale.</p>
        </div>
      </div>
      <p className="cr-bill">
        <b><Glide value={cost.interest} format={dollars} /></b>
        <span>
          of interest every year for {years} years. The government would pay {dollars(cost.base)} a year on the same loan, so being a company costs {dollars(cost.extra)} more.
        </span>
      </p>
      <p className="cr-warn">
        <strong>This is an average and not a quote.</strong> The spread is one average over the bonds of many US companies outside finance, worked out by Federal Reserve staff. It is used here for every number of years.
        A real company gets its own spread, which depends on its <Term id="credit-rating">credit rating</Term>, its business and the length of the loan. Bank fees come on top.
        Treasury yields are for {formatDate(latest.date)}, and the average spread is for {monthYear(now.date, "long")}.
      </p>
    </section>
  );
}

/** Three marks under the slider. A curved line leads from each place on the track to its button. */
function SpreadMarks({ marks, spread, onPick }: { marks: [string, SpreadMark][]; spread: number; onPick: (value: number) => void }) {
  // The middle of the thumb travels from 13 px to 13 px before the end, as in app/styles/shared.css.
  const place = (value: number) => (value - LEAST) / (MOST - LEAST);
  return (
    <div className="cr-marks">
      {marks.map(([name, m], i) => (
        <div key={name} className={place(m.spread) <= (i + 0.5) / marks.length ? "cr-lead" : "cr-lead back"} aria-hidden="true" style={{ "--from": place(m.spread), "--to": (i + 0.5) / marks.length } as React.CSSProperties}>
          <svg viewBox="0 0 100 40" preserveAspectRatio="none"><path d={place(m.spread) <= (i + 0.5) / marks.length ? "M0 0C0 26 100 12 100 40" : "M100 0C100 26 0 12 0 40"} /></svg>
        </div>
      ))}
      {marks.map(([name, m]) => (
        <button key={name} aria-pressed={spread === m.spread} onClick={() => onPick(m.spread)}>
          <span>{name}</span><b>{inBp(m.spread)}</b><span>{monthYear(m.date)}</span>
        </button>
      ))}
    </div>
  );
}
