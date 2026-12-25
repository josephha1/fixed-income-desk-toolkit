"use client";

import { useState } from "react";
import Glide from "./Glide";
import MoneyBars from "./MoneyBars";
import MoneyDial from "./MoneyDial";
import MoneyTime from "./MoneyTime";
import RingLink from "./RingLink";
import Slider from "./Slider";
import Term from "./Term";
import Words from "./Words";
import { usePython } from "@/lib/engine";
import { formatDate, formatYield } from "@/lib/format";
import { cash, dateAfter, kind, length, round, span, type MoneyResult } from "@/lib/savings";
import type { Yields } from "@/lib/types";

type Market = { date: string; yields: Yields; breakeven: Yields };

// Round amounts from $100 to $1 million. The slider moves from one to the next.
const steps = (from: number, to: number, by: number) => Array.from({ length: (to - from) / by }, (_, i) => from + i * by);
const AMOUNTS = [...steps(100, 1000, 100), ...steps(1000, 10_000, 500), ...steps(10_000, 100_000, 5000), ...steps(100_000, 1_000_000, 50_000), 1_000_000];
const fit = (value: number) => Math.min(1_000_000, Math.max(100, Math.round(value / 100) * 100)); // Treasuries come in pieces of $100

export default function YourMoney({ market, yearAgo, opening }: { market: Market; yearAgo: { date: string; yields: Yields }; opening: MoneyResult }) {
  const [amount, setAmount] = useState(opening.amount);
  const [tenor, setTenor] = useState(opening.tenor);
  const [shift, setShift] = useState(opening.shift);
  const [inflation, setInflation] = useState<number | null>(null); // null is the market's own number
  const [reinvest, setReinvest] = useState(false);
  const [part, setPart] = useState(0.1); // how far through its life, from 0 to 1
  const { result: r, error, ready } = usePython<MoneyResult>("your_money", {
    amount, tenor, shift_bp: shift, inflation, reinvest, market, year_ago: yearAgo,
  }, opening);

  // Every maturity is in the last answer, and each figure grows in step with the amount.
  // So the dial and the amount show the right result at once, without waiting for Python.
  const scale = amount / r.amount;
  const rows = r.compare.map((row) => ({
    ...row, total: row.total * scale, interest: row.interest * scale, real_total: row.real_total * scale,
    one_year: row.one_year * scale, sale_now: row.sale_now * scale,
  }));
  const held = rows.find((row) => row.tenor === tenor)!;
  const ends = formatDate(dateAfter(market.date, held.years)), thing = kind(held.years);
  const case_ = r.last_year, ahead = held.real_total - amount;
  const most = Math.max(held.total, held.real_total), across = (value: number) => 196 * Math.sqrt(value / most);

  return (
    <>
      {error && <p className="problem" role="alert">{error}</p>}
      <section className="mo-bench">
        <div className="mo-ask">
          <label htmlFor="mo-amount">You lend the US government</label>
          <Amount value={amount} onChange={setAmount} />
          <input
            type="range" className="mo-range" aria-label="Amount" aria-valuetext={round(amount)} min={0} max={AMOUNTS.length - 1} step={1}
            value={AMOUNTS.reduce((best, v, i) => (Math.abs(v - amount) < Math.abs(AMOUNTS[best] - amount) ? i : best), 0)}
            onChange={(e) => setAmount(AMOUNTS[Number(e.target.value)])}
          />
          <p className="mo-ends"><span>$100</span><span>$1 million</span></p>
          <div className="mo-answer">
            <p>After {span(tenor)} you have</p>
            <b style={{ "--n": cash(held.total).length } as React.CSSProperties}><Glide value={held.total} format={cash} /></b>
            <p><strong>{cash(held.interest)}</strong> of it is interest, at a <Term id="yield">yield</Term> of {formatYield(held.yield)}</p>
          </div>
          <p className="mo-pay">
            {held.bill
              ? <>It all arrives in one payment, on {ends}.</>
              : <>You get <b>{cash(held.one_year / 2)}</b> every six months, {held.years * 2} times. Each one is a <Term id="coupon">coupon</Term>. Your {round(amount)} comes back with the last one, on {ends}.</>}
          </p>
          {!held.bill && (
            <div className="switch" role="group" aria-label="What you do with each payment">
              <span>What you do with each payment</span>
              <button aria-pressed={!reinvest} disabled={!ready} onClick={() => setReinvest(false)}>Keep it as cash</button>
              <button aria-pressed={reinvest} disabled={!ready} onClick={() => setReinvest(true)}>Lend it again at the same yield</button>
            </div>
          )}
        </div>
        <div className="mo-turn">
          <p>Turn the dial to choose how long</p>
          <MoneyDial
            tenors={rows.map((row) => row.tenor)} tenor={tenor} onTurn={setTenor} amount={amount}
            growth={held.total / amount} largest={Math.max(...rows.map((row) => row.total / amount))}
          />
          <p className="mo-how">The dark circle is what you put in and the lime ring is the interest. Their areas are to scale.</p>
        </div>
      </section>

      <section className="mo-band deep">
        <Words className="mo-big">Leave early and the price decides</Words>
        <p className="mo-lede">
          The US government is seen as one of the safest borrowers there is, and people still lose money on its bonds. The payments are fixed, but the price you can sell at is not.
          Drag the lime handle to move through time, and pull the seesaw to move yields.
        </p>
        <MoneyTime r={r} ready={ready} part={part} onPart={setPart} shift={shift} onShift={setShift} />
        {r.even_after != null && r.even_after > 0 && r.sale_now < r.amount && (
          <p className="mo-fact">After this rise in yields, it takes until about <b>{formatDate(dateAfter(r.date, r.even_after))}</b> before selling gets back all you put in.</p>
        )}
        <div className="mo-true">
          <h3>A real case from the past year</h3>
          {case_ ? (
            <p>
              On {formatDate(case_.from)} a new {length(r.tenor)} {kind(r.years)} paid {formatYield(case_.bought_at)}. By {formatDate(case_.to)} yields for the time it had left were {formatYield(case_.sold_at)}.
              Someone who put in {round(r.amount)} and then sold had {cash(case_.collected)} of interest and {cash(case_.price)} for the {kind(r.years)}. <b>That is {cash(Math.abs(case_.total - r.amount))} {case_.total < r.amount ? "less" : "more"} than they put in.</b>
            </p>
          ) : <p>A {length(r.tenor)} bill bought on {formatDate(yearAgo.date)} has already been paid back in full. Turn the dial to two years or longer to see what a sale would have brought.</p>}
          <p className="mo-small">Worked out from Treasury&apos;s own yields on both days. The yield for the time left is read between two published maturities.</p>
        </div>
      </section>

      <section className="mo-band lime">
        <div className="mo-buys">
          <div>
            <Words className="mo-big">What will it buy?</Words>
            <p className="mo-lede">
              Prices rise while you wait. If they rise {held.inflation.toFixed(2)}% every year, your {cash(held.total)} will buy what <b>{cash(held.real_total)}</b> buys today.
              That leaves you {cash(Math.abs(ahead))} {ahead < 0 ? "behind" : "ahead"} after inflation.
            </p>
            <Slider label="Prices rise each year by" unit="%" value={inflation ?? Number(held.inflation.toFixed(2))} min={0} max={10} step={0.05} disabled={!ready} onChange={setInflation} />
            <p className="mo-small">
              {inflation == null
                ? <>This is the market&apos;s own number: the {length(held.inflation_from ?? "10Y")} <Term id="breakeven">breakeven</Term>.{held.years < 5 && " None is published for less than five years."}</>
                : <button className="btn" onClick={() => setInflation(null)}>Use the market&apos;s number</button>}
            </p>
          </div>
          <svg viewBox="0 0 420 420" role="img" aria-label={`${cash(held.total)} paid to you buys what ${cash(held.real_total)} buys today`}>
            <circle className="mo-paid" cx="210" cy="210" r={across(held.total)} />
            <circle className="mo-worth" cx="210" cy="210" r={across(held.real_total)} />
            <circle className="mo-start" cx="210" cy="210" r={across(amount)} />
            <circle className="mo-start on-lime" cx="210" cy="210" r={across(amount)} />
            <text x="210" y="188">Buys what</text>
            <text className="mo-figure" x="210" y="226" style={{ fontSize: Math.min(40, (across(held.real_total) * 1.7) / (cash(held.real_total).length * 0.55)) }}>{cash(held.real_total)}</text>
            <text x="210" y="256">buys today</text>
          </svg>
        </div>
        <p className="mo-small mo-key-line">The outer line is the money paid to you. The dark disc is what it buys in today&apos;s prices. The dashed line is what you put in. Areas are to scale.</p>
      </section>

      <section className="mo-band deep last">
        <Words className="mo-big">Every maturity, side by side</Words>
        <p className="mo-lede">
          Longer loans to the government swing more in price when yields move. The lime bar is what waiting pays. The hollow bar is what the price does if yields move the day you buy. Tap one to choose it.
        </p>
        <MoneyBars rows={rows} amount={amount} tenor={tenor} shift={shift} onPick={setTenor} />
        <details>
          <summary>See the numbers</summary>
          <div className="scroll"><table>
            <thead><tr><th>Time</th><th>Yield</th><th>Total back</th><th>Interest</th><th>In today&apos;s money</th><th>Sale price if yields move today</th></tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.tenor}><td>{span(row.tenor)}</td><td>{formatYield(row.yield)}</td><td>{cash(row.total)}</td><td>{cash(row.interest)}</td><td>{cash(row.real_total)}</td><td>{cash(row.sale_now)}</td></tr>
            ))}</tbody>
          </table></div>
        </details>
      </section>

      <section className="mo-notes">
        <div>
          <Words className="mo-mid">What this page assumes</Words>
          <ul>
            <li>Yields are the US Treasury&apos;s <Term id="par">par</Term> yields for {formatDate(market.date)}. They come from quotes, usually taken around 3:30 pm New York time, so a real purchase would get a slightly different rate.</li>
            <li>You buy at face value. Notes and bonds pay half of their yearly interest every six months.</li>
            <li>You keep each payment as cash that earns nothing, unless you choose to lend it again. Then it earns the same yield.</li>
            <li>A real bill is sold below its face value and pays the face value at the end. Here you put in your amount and get it back with interest. The return is the same.</li>
            <li>When yields move, they all move by the same amount right after you buy, and then stay there. They never go below zero.</li>
            <li>No fees and no taxes, and the government pays on time.</li>
          </ul>
          <p>This page is arithmetic for learning. It is not advice, and it does not know what you need your money for.</p>
        </div>
        <div>
          <Words className="mo-mid">How people buy them</Words>
          <dl>
            <dt>Smallest amount</dt>
            <dd>$100, in steps of $100 <Source href="https://home.treasury.gov/news/press-releases/hp883">US Treasury, Mar 21, 2008</Source></dd>
            <dt>Where</dt>
            <dd>From the US Treasury through a TreasuryDirect account, or through a broker or dealer <Source href="https://home.treasury.gov/news/press-releases/hp883">US Treasury, Mar 21, 2008</Source></dd>
            <dt>State and local income tax</dt>
            <dd>Treasury interest is exempt <Source href="https://www.newyorkfed.org/medialibrary/media/cfcbsweb/Treasuries_and_agencies">New York Fed</Source></dd>
            <dt>Federal income tax</dt>
            <dd>Still applies <Source href="https://www.irs.gov/taxtopics/tc403">IRS, Topic 403</Source></dd>
          </dl>
          <RingLink href="https://home.treasury.gov/services/bonds-and-securities">The US Treasury on its securities</RingLink>
          <RingLink href="/bond-lab">Try any bond in the Bond lab</RingLink>
          <RingLink href="/glossary">Look up a word</RingLink>
        </div>
      </section>
    </>
  );
}

const Source = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <small>Source: <a href={href} target="_blank" rel="noreferrer">{children}</a></small>
);

/** The amount as one very large number that you can type over. */
function Amount({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const [text, setText] = useState<string | null>(null); // what is being typed, or null when nobody is typing
  const digits = (t: string) => Number(t.replace(/[^0-9]/g, ""));
  const shown = text ?? value.toLocaleString("en-US");
  return (
    <span className="mo-amount" style={{ "--n": Math.max(5, shown.length) + 1 } as React.CSSProperties}>
      <span><span aria-hidden="true">$</span>
        <input
          id="mo-amount" type="text" inputMode="numeric" autoComplete="off" value={shown}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => { setText(e.target.value); const n = digits(e.target.value); if (n >= 100 && n <= 1_000_000) onChange(fit(n)); }}
          onBlur={() => { if (text != null && digits(text)) onChange(fit(digits(text))); setText(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        />
      </span>
    </span>
  );
}
