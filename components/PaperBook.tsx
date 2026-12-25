"use client";

import { useMemo } from "react";
import Glide from "./BondGlide";
import Freshness from "./Freshness";
import Words from "./Words";
import { usePython } from "@/lib/engine";
import { formatDate, formatYield } from "@/lib/format";
import { dollars } from "@/lib/money";
import { addMonths, closeOn, lineOf, type Day, type Trade, type TradeWeek } from "@/lib/paper";
import { remove, takeOff, type BookTrade } from "@/lib/paperBook";

const signed = (v: number) => (v > 0.5 ? "+" : "") + dollars(v);

type Props = { book: BookTrade[]; days: Day[] | null; onLook: (trade: BookTrade) => void };

/** The trades this visitor has put on, each valued at the newest close. */
export default function PaperBook({ book, days, onLook }: Props) {
  const newest = days?.[days.length - 1][0];
  const question = useMemo(() => {
    // A trade can be newer than the closes on this page, when an older copy of the site is open. It waits.
    const trades = book.filter((t) => newest && t.from <= newest);
    return days && trades.length ? { trades, days: days.slice(closeOn(days, trades.map((t) => t.from).sort()[0])) } : null;
  }, [book, days, newest]);
  const { result } = usePython<(Trade & { id: number })[]>("paper_book", question, []);
  const values = new Map(result.map((r) => [r.id, r]));

  const isOpen = (t: BookTrade) => !t.to && (!newest || addMonths(t.from, 12) > newest);
  const sum = (list: BookTrade[], key: "total" | "change") => list.reduce((all, t) => all + (values.get(t.id)?.[key] ?? 0), 0);
  const open = book.filter(isOpen), total = sum(book, "total"), change = sum(open, "change");

  return (
    <section className="pd-book" id="book" aria-labelledby="book-title">
      <div className="pd-top">
        <div>
          <Words id="book-title">Your book</Words>
          <p className="lab-look">A book is the list of trades that a desk holds. This one lives in your browser, and nothing is sent anywhere.</p>
        </div>
        {book.length > 0 && <p className="pd-total"><span>{total < -0.5 ? "Down" : "Up"}</span><b><Glide value={Math.abs(total)} format={dollars} /></b><span>{signed(change)} at the newest close</span></p>}
      </div>

      {book.length ? (
        <ul>
          {book.map((t) => {
            const line = lineOf(t.line), words = line[t.view], r = values.get(t.id), live = isOpen(t);
            const level = (v: number) => (line.gap ? `${v < 0 ? "−" : ""}${Math.abs(Math.round(v))} bp` : formatYield(v));
            return (
              <li key={t.id} data-open={live || undefined}>
                <Strip weeks={r?.weeks ?? []} />
                <div><h3>{line.short} {words.button.toLowerCase()}</h3><p>{words.desk[0].toUpperCase() + words.desk.slice(1)}, {dollars(t.size)} a basis point</p></div>
                <p>{!r ? `Put on ${formatDate(t.from)}. Waiting for its closes.` : r.from === r.to && live ? `Put on ${formatDate(r.from)} at ${level(r.level[0])}. The next close moves it.` : `${level(r.level[0])} on ${formatDate(r.from)}, ${level(r.level[1])} on ${formatDate(r.to)}`}{r && !live && (t.to ? ". You closed it." : ". A year is over, so it ended.")}</p>
                <p className="pd-sum"><b>{r ? <Glide value={r.total} format={signed} /> : "–"}</b>{r && live && r.from !== r.to && <span>{signed(r.change)} at the newest close</span>}</p>
                <div className="pd-do">
                  <button className="btn" onClick={() => onLook(t)}>Look closer</button>
                  {live ? <button className="btn" disabled={!newest} onClick={() => takeOff(t.id, newest! > t.from ? newest! : t.from)}>Close it</button> : <button className="btn" onClick={() => remove(t.id)}>Remove</button>}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="pd-empty">
          <b>It is empty.</b> Set a view above and press &ldquo;Put it in your book now&rdquo;. The trade starts at $0, and every close after that moves it. Come back tomorrow and see.
          A trade can only go in at the newest close, because everybody wins with hindsight.
        </p>
      )}
      <Freshness />
    </section>
  );
}

const WIDE = 190, TALL = 58;
/** The weeks of one trade as small candles, with a line at zero. Before the first close there is one empty candle. */
function Strip({ weeks }: { weeks: TradeWeek[] }) {
  const high = Math.max(0, ...weeks.map((w) => w[3])), low = Math.min(0, ...weeks.map((w) => w[4]));
  const y = (v: number) => 4 + (TALL - 8) * (1 - (v - low) / (high - low || 1)), slot = Math.min(16, WIDE / Math.max(1, weeks.length)), body = Math.max(1.5, slot * 0.62);
  return (
    <svg className="pd-strip" width={WIDE} height={TALL} viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true">
      <line x1="0" x2={WIDE} y1={weeks.length ? y(0) : TALL / 2} y2={weeks.length ? y(0) : TALL / 2} />
      {weeks.length === 0 && <rect className="next" x="1" y={TALL / 2 - 17} width="12" height="34" rx="4" />}
      {weeks.map(([start, , open, top, bottom, close], i) => {
        const x = slot * (i + 0.5), at = y(Math.max(open, close)), tall = Math.max(1.5, y(Math.min(open, close)) - at);
        return <g key={start} className={close >= open ? "up" : "down"}><line x1={x} x2={x} y1={y(top)} y2={y(bottom)} /><rect x={x - body / 2} y={at} width={body} height={tall} rx={Math.min(3, body / 3, tall / 2)} /></g>;
      })}
    </svg>
  );
}
