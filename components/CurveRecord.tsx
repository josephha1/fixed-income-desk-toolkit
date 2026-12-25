"use client";

import { useMemo, useRef, useState } from "react";
import Term from "./Term";
import Words from "./Words";
import { useWidth } from "@/lib/chart";
import { percent } from "@/lib/curveWords";
import { formatDate } from "@/lib/format";
import { mixList, useFirstDraw, useGlide } from "@/lib/glide";
import type { Forwards } from "@/lib/types";

const TOP = 26, BOTTOM = 12;
const between0and1 = (v: number) => Math.min(1, Math.max(0, v));

/** What the curve said five years before, and the rate that came, as one body for each year. */
export default function CurveRecord({ record, start, length }: Pick<Forwards, "record" | "start" | "length">) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 1180), phone = W < 620, H = phone ? 320 : 440;
  const { years } = record, n = years.length;
  const [picked, setPicked] = useState(n - 1);
  const drawn = useFirstDraw(box, 1.6) ?? 1;

  const LEFT = phone ? 34 : 58, slot = (W - LEFT) / n, body = Math.min(34, slot * 0.56);
  const most = Math.ceil(Math.max(...years.flatMap((r) => [r.said, r.came])));
  const x = (i: number) => LEFT + slot * (i + 0.5), y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - v / most);
  const target = useMemo(() => [picked], [picked]);
  const [spot] = useGlide<(number | null)[]>(target, mixList, box, { ms: 220 }) as number[];
  const under = (e: React.PointerEvent<SVGSVGElement>) =>
    Math.min(n - 1, Math.max(0, Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT) / slot)));

  const row = years[picked], miss = row.came - row.said;
  return (
    <section className="cl-record" aria-labelledby="curve-record">
      <div className="rt-top">
        <Words id="curve-record" className="rt-title">What the curve said, and what came</Words>
        <p>
          Take the curve of {start} years before, for every month since {monthOf(record.from)}, and read the {start}y{length}y from it. Then look at the {length}-year rate that
          really came. <b>In {record.too_high} of {record.months} months the curve had said too much.</b> The miss was {record.average_miss} points on average, and
          only {record.close} times was it half a point or less.
        </p>
      </div>
      <div className="chart candles" ref={box}>
        <div className="legend">
          <span><i className="said" />What the curve said</span><span><i className="came" />What came</span>
          <span><i className="more" />More came</span><span><i className="less" />Less came</span>
        </div>
        <svg width={W} height={H} role="img" aria-label={`The ${length}-year rate the curve implied ${start} years before, and the rate that came, for the end of each year from ${years[0].date.slice(0, 4)} to ${years[n - 1].date.slice(0, 4)}.`}
          onPointerDown={(e) => setPicked(under(e))} onPointerMove={(e) => { if (e.pointerType === "mouse") setPicked(under(e)); }}>
          {Array.from({ length: most + 1 }, (_, v) => (
            <g key={v}><line className="gridline" x1={LEFT} x2={W} y1={y(v)} y2={y(v)} /><text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{v}%</text></g>
          ))}
          <rect className="lane" x={x(spot) - slot / 2} width={slot} y={0} height={H} rx={Math.min(18, slot / 2)} />
          {years.map(({ date, said, came }, i) => {
            // Each body stretches from what was said to what came, one year after the other
            const at = said + (came - said) * between0and1((drawn * (n + 3) - i) / 3), high = Math.min(y(said), y(at)), tall = Math.abs(y(said) - y(at));
            return (
              <g key={date} className={came > said ? "more" : "less"}>
                <rect x={x(i) - body / 2} width={body} y={high} height={tall} rx={Math.min(body / 2, tall / 2, 10)} />
                <line x1={x(i) - body / 2 - (phone ? 2 : 6)} x2={x(i) + body / 2 + (phone ? 2 : 6)} y1={y(said)} y2={y(said)} />
                <circle cx={x(i)} cy={y(at)} r={phone ? 4.5 : 7} />
              </g>
            );
          })}
        </svg>
        <fieldset className="tenors" style={{ marginLeft: LEFT }}>
          <legend className="unseen">Pick a year to read it</legend>
          {years.map(({ date }, i) => (
            <label key={date}>
              <input className="unseen" type="radio" name="year" checked={i === picked} onChange={() => setPicked(i)} aria-label={date.slice(0, 4)} />
              {phone ? date.slice(2, 4) : date.slice(0, 4)}
            </label>
          ))}
        </fieldset>
      </div>
      <p className="cl-case" aria-live="polite">
        On {formatDate(row.asked)} the curve said that a {length}-year loan starting {start} years later would pay {percent(row.said)}. On {formatDate(row.date)} it
        paid {percent(row.came)}. <b>The curve was {Math.abs(miss).toFixed(2)} points too {miss < 0 ? "high" : "low"}.</b>
      </p>
      <p className="cl-lesson">
        A forward rate is the even point between two plans, not a forecast. It can also hold extra pay for lending long, which desks call the <Term id="term-premium">term premium</Term>.
        The chart shows the last curve of each year. Both rates are zero rates, worked out from Treasury&apos;s curves.
      </p>
    </section>
  );
}

const monthOf = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
