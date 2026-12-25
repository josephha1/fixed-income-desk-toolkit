"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Glide, { useWidth } from "./BondGlide";
import Candles, { CandleLegend } from "./Candles";
import EveryStart from "./EveryStart";
import Hero from "./Hero";
import LabBridge, { type Step } from "./LabBridge";
import LabCase, { LabNumber, LabSay } from "./LabCase";
import PaperBook from "./PaperBook";
import Slider from "./Slider";
import Term from "./Term";
import Words from "./Words";
import { usePython } from "@/lib/engine";
import { formatDate, formatYield } from "@/lib/format";
import { dollars } from "@/lib/money";
import { addMonths, daysOf, levelOf, LINES, lineOf, loadPaper, nameOfNote, shortDollars, withNewest, type PaperFile, type Trade, type View } from "@/lib/paper";
import { MOST, putOn, SIZE, useBook, type BookTrade } from "@/lib/paperBook";
import { saveCsv, useCase, type Rules } from "@/lib/share";
import { longDate } from "@/lib/stories";
import { useMarket } from "@/lib/useFigures";

type Inputs = { line: string; view: string; size: number; start: string; months: string };

const OPENING: Inputs = { line: "10y", view: "up", size: 1000, start: "2021-11-05", months: "12" }; // scripts/build_paper.py saves this trade
const HOLD: [months: string, name: string, later: string][] = [
  ["1", "1 month", "A month later"], ["3", "3 months", "Three months later"], ["6", "6 months", "Six months later"], ["12", "1 year", "A year later"],
];
const RULES: Rules<Inputs> = {
  line: { name: "l", options: LINES.map((l) => l.id) }, view: { name: "v", options: ["up", "down"] },
  size: { name: "s", ...SIZE }, start: { name: "d", day: true }, months: { name: "m", options: HOLD.map(([months]) => months) },
};
const signed = (v: number) => (v > 0.5 ? "+" : "") + dollars(v);
const monthName = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

export default function PaperDesk({ opening }: { opening: Trade }) {
  const { inputs, aim, set, go, link } = useCase(RULES, OPENING);
  const { size, months } = inputs, line = lineOf(inputs.line), view = inputs.view as View, words = line[view];
  const [file, setFile] = useState<PaperFile | null>(null);
  const [lost, setLost] = useState(false); // the file with the closes did not arrive
  const [week, setWeek] = useState<number | null>(null); // the candle that is being read
  const { latest, before, sofr } = useMarket(), book = useBook();
  useEffect(() => { loadPaper().then(setFile, () => setLost(true)); }, []);

  const days = useMemo(() => file && withNewest(file, { latest, before, sofr }), [file, latest, before, sofr]);
  // The 30-year was not sold for some years, and came back in February 2006. No trade starts before that.
  const first = file?.starts[0] ?? "2006-02-10", start = inputs.start < first ? first : inputs.start;
  const held = useMemo(() => days && daysOf(days, start, Number(months)), [days, start, months]);
  const { result: r, error, ready } = usePython<Trade>("paper_trade", held && { line: line.id, view, size, days: held }, opening);

  const newest = days ? days[days.length - 1][0] : latest.date, on = ready && !!file;
  const same = (goal: Inputs) => (Object.keys(goal) as (keyof Inputs)[]).every((key) => goal[key] === aim[key]);
  const waiting = !on && !error && !lost && !same(OPENING);
  const until = addMonths(r.from, Number(months)), over = until <= newest, fresh = r.from === r.to;
  const level = (v: number) => levelOf(line, v);
  const made = r.total < -0.5 ? "lost" : "made";

  const cases: { name: string; hint: string; change: Partial<Inputs>; says: string }[] = [
    { name: "The rate shock", hint: "10-year rises, November 2021", change: {}, says: "The Fed had not raised its rate yet. Its first rise came in March 2022, and the 10-year yield almost tripled within the year." },
    { name: "A crisis begins", hint: "The curve gets steeper, July 2007", change: { line: "2s10s", start: "2007-07-06" }, says: "From September 2007 the Fed cut its rate, from 5.25% to 2% by the next spring. Short yields fell much more than long ones, so the gap opened. Most of the profit came from the loan behind the trade, which got much cheaper." },
    { name: "Right, but too early", hint: "The same bet in July 2022", change: { line: "2s10s", start: "2022-07-08" }, says: "The gap had just gone below zero. It did open again, but more than two years later. In between it went to −108 bp, and waiting cost money as well." },
    { name: "A rough ride", hint: "10-year falls, February 2020", change: { view: "down", start: "2020-02-14", months: "3" }, says: "The pandemic pushed the yield to 0.54%. Seven trading days later it was back at 1.18%, and most of the profit was gone. Then it fell again." },
    { name: "Paid to wait", hint: "10-year falls, January 2012", change: { view: "down", start: "2012-01-06" }, says: "The yield ended the year almost where it began. The trade made money anyway, because the note paid more than the loan cost and rolled down the curve." },
    { name: "The middle moves", hint: "5-year against 2 and 10, January 2021", change: { line: "2s5s10s", start: "2021-01-08" }, says: "All three yields rose that year. The one in the middle rose the most, and this trade gains only from that difference." },
    { name: "Put it on now", hint: "10-year falls, newest close", change: { view: "down", start: newest }, says: "This one has no past to draw. To follow it from here, put it in your book below. It lives in your browser." },
  ];

  const bet = `On ${longDate(r.from)}, you bet that ${words.bet}.`;
  const say = waiting ? <LabSay shape="wait">Python is loading. It works out the trade in your link next.</LabSay>
    : fresh ? <LabSay shape={`new-${line.id}-${view}`}>{bet} No close has come since, so nothing is won or lost yet.</LabSay>
      : <LabSay shape={`${over}-${made}-${line.id}-${view}`}>
          {bet} {over ? `${HOLD.find(([m]) => m === months)![2]} you had ${made} ` : `So far you have ${made} `}<LabNumber value={Math.abs(r.total)} format={dollars} />.
        </LabSay>;

  const [carry, roll, moves, bend] = r.parts;
  const loans = held && held.length > 1 ? ` An overnight loan cost ${formatYield(held[0][2])} a year on the first day and ${formatYield(held[held.length - 1][2])} on the last.` : "";
  const plain = (r.level[1] - r.level[0]) * size * (view === "up" ? 1 : -1); // a gap's move at the size of the first day
  const steps: Step[] = [
    { name: "Carry", desk: "Interest", value: carry, about: `Interest on what you own, less interest on what you owe. ${carry < 0 ? "Over the whole time, holding this trade cost money." : "Over the whole time, holding this trade paid you."} If you sell a note short, you owe its interest, and you earn some on the cash from the sale.${loans}` },
    { name: "Roll-down", desk: "Getting shorter", value: roll, about: "Every note gets shorter with time, so it moves to another point on the curve. This is what that alone was worth, on the curve of the first day." },
    { name: line.gap ? "Yields moved" : "The yield moved", desk: "DV01 × move", value: moves, about: line.gap
      ? `${line.name} went from ${level(r.level[0])} to ${level(r.level[1])}. At ${dollars(size)} a basis point that would be ${signed(plain)}, if both sides had kept their size. But a note reacts less and less to its yield as its end comes closer, and the shortest one feels that first.`
      : `${line.name} went from ${level(r.level[0])} to ${level(r.level[1])}. Each basis point was worth ${dollars(size)} on the first day, and a little less as the note got shorter.` },
    { name: "The bend", desk: "Convexity", value: bend, about: "A price does not follow its yield in a straight line. The bend helps whoever owns a note and costs whoever sold it short, and it grows with the size of the move." },
    { name: made === "lost" ? "Your loss" : "Your profit", desk: formatDate(r.to), value: r.total, whole: true, about: "This is what you would keep, or owe, if you closed the trade at that day's yields, before any fees." },
  ];

  const save = () => saveCsv("paper-desk", [
    ["A paper trade. The yields are real closes, and the money is not."], [`${line.name}, ${words.button.toLowerCase()}`], ["Size, $ for each basis point", size], ["First close", r.from], ["Last close", r.to], [],
    ["Note", "Bought or sold short", "Face value, $", "Coupon, %", "Yield at the end, %", "Profit, $"], ...r.notes.map((n) => [n.tenor, n.face < 0 ? "sold short" : "bought", Math.abs(n.face), n.coupon, n.yield, n.profit]), [],
    ["Week from", "Week to", "Open, $", "High, $", "Low, $", "Close, $", "Carry, $", "Roll-down, $", "Yields moved, $", "The bend, $"], ...r.weeks,
  ]);

  const pick = (change: Partial<Inputs>) => { setWeek(null); set(change); };
  const full = book.length >= MOST;
  const [added, setAdded] = useState(false);
  const add = () => { putOn({ line: line.id, view, size, from: newest }); setAdded(true); };
  const look = (t: BookTrade) => { go({ line: t.line, view: t.view, size: t.size, start: t.from, months: "12" }); document.querySelector(".lab-case")?.scrollIntoView({ block: "start" }); };

  const candles = useMemo(() => r.weeks.map(([from, to, open, high, low, close]) => ({ id: from, name: `Week to ${formatDate(to)}`, open, high, low, close })), [r.weeks]);
  const read = r.weeks[Math.min(week ?? r.weeks.length - 1, r.weeks.length - 1)];
  // The name of a month goes under its first week, as often as there is room for
  const chart = useRef<HTMLDivElement>(null), names = Math.floor(useWidth(chart, 760) / 110);
  const turns = r.weeks.flatMap(([, to], i) => (i > 0 && to.slice(0, 7) !== r.weeks[i - 1][1].slice(0, 7) ? [i] : [])), named = turns.filter((_, n) => n % Math.ceil(turns.length / names) === 0);
  const results = useMemo(() => {
    const list = file?.earned[line.id][file.months.indexOf(Number(months))];
    return list?.map((value) => (value == null ? null : value * size * (view === "up" ? 1 : -1))) ?? null;
  }, [file, line.id, months, size, view]);
  const wait = r.wait.carry + r.wait.roll, room = Math.abs(r.wait.room).toFixed(1), what = line.id === "2s5s10s" ? "the 5-year" : line.gap ? "the gap" : "the yield";

  return (
    <>
      <Hero title={"Take a view.\nPut it on.\nWatch it."} image="floor">
        Bet on the curve with play money. See every week of the trade, and find out what you were really paid for.
      </Hero>
      <div className="lab-made"><p><b>The money is made up. The yields are real.</b> Every trade here is valued at the closing yields that the US Treasury published. You cannot trade at them, and nothing on this page is advice.</p></div>
      {(error || lost) && <p className="problem" role="alert">{error ?? "The list of past closes did not load, so only the opening trade can be shown. Reload the page to try again."}</p>}

      <LabCase
        say={say} now={aim} disabled={!on} link={link} save={save} restart={() => go(OPENING)} own="This is your own trade. Tap a case to compare it with something else."
        choices={cases.map((one) => { const goal = { ...OPENING, ...one.change }; return { name: one.name, hint: one.hint, says: one.says, on: same(goal), pick: () => { setWeek(null); go(goal); } }; })}
      >
        {!waiting && <p>
          A desk calls this {line.gap ? "" : "being "}{words.term ? <Term id={words.term}>{words.desk}</Term> : words.desk}. {fresh ? <>{line.name} stands at {level(r.level[0])}.</> : <>{line.name} went from {level(r.level[0])} to {level(r.level[1])}.{r.fall > 0.5 && <> At its worst, the trade was {dollars(r.fall)} below an earlier high.</>}</>}
        </p>}
      </LabCase>

      <div className="lab-bench bl-bench">
        <section className="pd-set">
          <h2>Your view</h2>
          <label className="field"><span>What will move?</span>
            <select value={line.id} disabled={!on} onChange={(e) => pick({ line: e.target.value })}>{LINES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          </label>
          <div className="switch" role="group" aria-label="Which way will it move?">
            <span>Which way?</span>
            {(["up", "down"] as const).map((v) => <button key={v} aria-pressed={v === view} disabled={!on} onClick={() => pick({ view: v })}>{line[v].button}</button>)}
          </div>
          <Slider label="Size" unit="$ a basis point" value={size} min={SIZE.min} max={SIZE.max} step={SIZE.step} disabled={!on} onChange={(v) => pick({ size: v })} />
          <p className="lead">A <Term id="basis-point">basis point</Term> is 0.01%. This is what one of them is worth to you.</p>
          <h2>When?</h2>
          <label className="field"><span>Put on at the close of</span>
            <input type="date" min={first} max={newest} value={inputs.start} disabled={!on} onChange={(e) => { if (e.target.value) pick({ start: e.target.value }); }} />
          </label>
          {held && inputs.start !== held[0][0] && <p className="lead">There is no close for that day. The trade starts on {formatDate(held[0][0])}.</p>}
          <div className="switch" role="group" aria-label="Held for">
            <span>Held for</span>
            {HOLD.map(([m, name]) => <button key={m} aria-pressed={m === months} disabled={!on} onClick={() => pick({ months: m })}>{name}</button>)}
          </div>
          <button className="btn primary" disabled={!on || full} onClick={add}>Put it in your book now</button>
          <p className="lead" role="status">{full ? <><a href="#book">Your book</a> is full at {MOST} trades. Close one and remove it to make room.</> : added ? <>It is in <a href="#book">your book</a>, from the close of {formatDate(newest)}.</> : `It starts at the newest close, ${formatDate(newest)}.`}</p>
        </section>

        <section className="lab-part deep">
          <Words>Your profit, week by week</Words>
          <p className="lab-look">{read ? "Look at the hollow candles. Those are the weeks in which you would have wanted to give up." : "Every week from here adds one candle. The skyline below shows how the same trade did in the past."}</p>
          <CandleLegend up="You made money" down="You lost money" />
          <div ref={chart}>{read ? (
            <>
              <Candles label={`Weekly candles of the profit, from ${formatDate(r.from)} to ${formatDate(r.to)}`} candles={candles} format={dollars} scale={shortDollars}
                change={(from, to) => signed(to - from)} tick={(_, i) => (named.includes(i) ? monthName(r.weeks[i][1]) : null)} onRead={setWeek} />
              <p className="pd-read"><b>{formatDate(read[1])}: {signed(read[5])}.</b> Carry <span>{signed(read[6])}</span>, roll-down <span>{signed(read[7])}</span>, yields <span>{signed(read[8])}</span>, the bend <span>{signed(read[9])}.</span></p>
            </>
          ) : <p className="pd-none">The first close after {longDate(r.from)} draws the first candle here.</p>}</div>

          {file && results && <EveryStart starts={file.starts} results={results} from={r.from} months={Number(months)} disabled={!on} onStart={(day) => pick({ start: day })} />}
        </section>
      </div>

      <section className="lab-band lime">
        <Words>Your ticket</Words>
        <p className="lab-look">{r.notes.length > 1 ? "Look at how different the amounts are. A shorter note moves less when its yield changes, so you need more of it." : `Look at the amount. It takes that much of the note for one basis point to be worth ${dollars(size)}.`}</p>
        <div className="pd-paper" data-notes={r.notes.length}>
          <div className="pd-ticket">
            <div className="pd-stub"><h3>{line.short} {words.button.toLowerCase()}</h3><p>{formatDate(r.from)}, at the close</p><p>{dollars(size)} a basis point</p></div>
            {r.notes.map((n) => (
              <div key={n.tenor}>
                <h3>{n.face < 0 ? "Sell short" : "Buy"}</h3>
                <b><Glide value={Math.abs(n.face)} format={dollars} /></b>
                <p>of the {nameOfNote(n.tenor)}, with a {formatYield(n.coupon)} coupon</p>
                {!fresh && <p>{n.profit < -0.5 ? "Lost" : "Made"} <Glide value={Math.abs(n.profit)} format={dollars} /> as its yield went to {formatYield(n.yield)}</p>}
              </div>
            ))}
          </div>
          <div className="pd-wait">
            <h3>If nothing moves for three months</h3>
            <b><Glide value={wait} format={signed} /></b>
            <p>
              {wait >= 0 ? `This trade pays you to wait. In that time ${what} can ${words.against} by about ${room} bp before you lose money.`
                : `This trade costs you money to hold. In that time ${what} has to ${words.hope} by about ${room} bp before you make any.`}{" "}
              Desks work this out before they put a trade on. It is <Term id="carry">carry</Term> plus <Term id="roll-down">roll-down</Term>.
            </p>
          </div>
        </div>
        <p className="lead">{r.notes.length === 1 ? <>Your size is the note&apos;s <Term id="dv01">DV01</Term>, what a move of one basis point is worth.</>
          : r.notes.length === 2 ? <>Both sides have the same <Term id="dv01">DV01</Term>. If the whole curve moves by the same amount, one side gains what the other loses.</>
            : <>The two outer notes have half of the size each. If the whole curve moves by the same amount, they gain what the middle one loses.</>} You pay for what you buy with money borrowed overnight.</p>
      </section>

      <section className="lab-band deep">
        <Words>{made === "lost" ? "Where did it go wrong?" : "What were you paid for?"}</Words>
        <p className="lab-look">{fresh ? "Nothing has happened yet, so there is nothing to explain. Pick an older start, or come back after the next close." : "Look for the longest bar. That is what the trade was really about. Each bar opens where the one before it closed. Tap one for the reason."}</p>
        {!fresh && <LabBridge steps={steps} write={dollars} tick={shortDollars} />}
      </section>

      <PaperBook book={book} days={days} onLook={look} />

      <section className="lab-notes">
        <div><h2>No adjusting</h2><p>A real desk trades again when its two sides drift apart in size. Here everything stays as it was on the first day, so a gap trade slowly becomes a bet on one side.</p></div>
        <div><h2>No fees</h2><p>Dealers buy a little below the price they sell at. A note that many people want to sell short can also cost more to borrow. Both are left out, so real results would be a bit worse.</p></div>
        <div><h2>A stand-in before 2018</h2><p>The loan costs <Term id="sofr">SOFR</Term>, which began in April 2018. For earlier days it costs the yield of a one-month Treasury bill, which can be too low when banks are under stress.</p></div>
      </section>
    </>
  );
}
