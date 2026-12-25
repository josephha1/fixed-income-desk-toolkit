// Run with: npm run test:site
// Draws thousands of questions for the three games on /trainer and works out every answer again from public/daily.csv,
// with its own code. A question whose marked answer is wrong cannot reach the site.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bars, CANDLE_KINDS, CANDLE_SKILLS, candleQuestion, LINE_KEYS } from "../lib/candleQuiz.ts";
import { KINDS, makeSum } from "../lib/deskMath.ts";
import { clearWeeks, MOVE_SKILLS, moveQuestion, MOVES } from "../lib/moves.ts";
import { arrange, deal, ROUND, weakest } from "../lib/quiz.ts";

const EACH = 3000; // questions of every kind
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const { weeks } = JSON.parse(read("data/history.json"));
const sofr = JSON.parse(read("data/markets.json")).funding.map((f) => ({ date: f.date, rate: Math.round(f.sofr * 100) }));
const facts = { closes: weeks.map((w) => ({ date: w.date, two: Math.round(w.yields["2Y"] * 100), ten: Math.round(w.yields["10Y"] * 100) })), sofr };

const [names, ...rows] = read("public/daily.csv").trim().split("\n").map((line) => line.split(","));
const days = rows.map((row) => Object.fromEntries(names.map((name, i) => [name, i ? (row[i] === "" ? null : Number(row[i])) : row[i]])));
const on = new Map(days.map((d) => [d.date, d]));

/** The same numbers every time the tests run. */
function dice(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** "Nov 6, 2026" as 2026-11-06. */
const iso = (text) => new Date(`${text} UTC`).toISOString().slice(0, 10);
const DATE = "([A-Z][a-z]{2} \\d{1,2}, \\d{4})";
const match = (text, pattern) => { const m = text.match(new RegExp(pattern)); assert.ok(m, `${text}  does not fit  ${pattern}`); return m.slice(1); };
/** The number in an answer: "−$31,500" is -31500, "+23 bp" is 23, "4.98%" is 4.98. */
const value = (text) => Number(text.replace("−", "-").replace(/[^\d.-]/g, ""));
const close = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-6, `${message}: ${a} is not ${b}`);
const yieldOn = (date, tenor) => { const v = on.get(date)?.[tenor]; assert.ok(v != null, `no ${tenor} on ${date}`); return v; };
/** Basis points between two days. */
const change = (tenor, from, to) => Math.round((yieldOn(to, tenor) - yieldOn(from, tenor)) * 100);
const gapOn = (date) => Math.round((yieldOn(date, "10Y") - yieldOn(date, "2Y")) * 100);
const monday = (date) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const lastBefore = (date, tenor) => days.findLast((d) => d.date < date && d[tenor] != null);

/** Four different answers, one of them right, and one short sentence for each of the others. */
function wellMade(q) {
  assert.equal(q.answers.length, 4);
  assert.equal(new Set(q.answers.map((a) => a.text)).size, 4, q.ask);
  q.answers.forEach((a, i) => {
    assert.equal(a.slip === "", i === q.right, q.ask);
    if (i !== q.right) assert.ok(a.slip.endsWith(".") && a.slip.length < 170, a.slip);
  });
  const text = [q.ask, q.source, ...q.working, ...q.answers.flatMap((a) => [a.text, a.slip])].join(" ");
  assert.doesNotMatch(text, /NaN|undefined|null|Infinity|[\u2013\u2014\u2190-\u21ff]/, text);
  assert.match(q.source, /real/i);
}

// Each function works out the right answer from the question's own words and the daily file.
const SUMS = {
  points(ask) {
    const [years, from, a, to, b] = match(ask, `The (\\d+)-year yield went from ([\\d.]+)% on ${DATE} to ([\\d.]+)% on ${DATE}`);
    close(yieldOn(iso(a), `${years}Y`), Number(from), ask); close(yieldOn(iso(b), `${years}Y`), Number(to), ask);
    return change(`${years}Y`, iso(a), iso(b));
  },
  slope(ask) {
    const [date, two, ten] = match(ask, `On ${DATE} the 2-year yield was ([\\d.]+)% and the 10-year ([\\d.]+)%`);
    close(yieldOn(iso(date), "2Y"), Number(two), ask); close(yieldOn(iso(date), "10Y"), Number(ten), ask);
    return gapOn(iso(date));
  },
  dv01(ask) {
    const [years, way, bp, date, dv01] = match(ask, `The (\\d+)-year yield (rose|fell) (\\d+) bp in the week to ${DATE}.*DV01 of \\$([\\d,]+)`);
    const tenor = `${years}Y`, moved = change(tenor, lastBefore(monday(iso(date)), tenor).date, iso(date));
    assert.equal(moved, Number(bp) * (way === "rose" ? 1 : -1), ask);
    return -moved * value(dv01);
  },
  duration(ask) {
    const [years, way, bp, a, b, duration] = match(ask, `The (\\d+)-year yield (rose|fell) (\\d+) bp between ${DATE} and ${DATE}.*duration of ([\\d.]+) `);
    const moved = change(`${years}Y`, iso(a), iso(b));
    assert.equal(moved, Number(bp) * (way === "rose" ? 1 : -1), ask);
    return (-Number(duration) * moved) / 100;
  },
  loan(ask) {
    const [rate, date, margin] = match(ask, `SOFR was ([\\d.]+)% on ${DATE}. A loan pays SOFR plus (\\d+) bp`);
    close(yieldOn(iso(date), "SOFR"), Number(rate), ask);
    return Number(rate) + Number(margin) / 100;
  },
  spread(ask) {
    const [company, treasury, date] = match(ask, `company bond yields ([\\d.]+)%. The 10-year Treasury yielded ([\\d.]+)% on ${DATE}`);
    close(yieldOn(iso(date), "10Y"), Number(treasury), ask);
    return Math.round((Number(company) - Number(treasury)) * 100);
  },
  hedge(ask, source) {
    const [mine, each] = match(ask, "have a DV01 of \\$([\\d,]+). \\$1 million of a new 10-year Treasury has a DV01 of \\$([\\d,]+)");
    const [rate, date] = match(source, `the real ([\\d.]+)% yield on ${DATE}`);
    close(yieldOn(iso(date), "10Y"), Number(rate), source);
    // The DV01 again, by pricing the bond half a basis point higher and lower
    const y = Number(rate) / 100, price = (at) => Array.from({ length: 20 }, (_, i) => ((y / 2 + (i === 19 ? 1 : 0)) * 1e6) / (1 + at / 2) ** (i + 1)).reduce((a, b) => a + b);
    assert.ok(Math.abs(price(y - 0.00005) - price(y + 0.00005) - value(each)) < 0.6, source);
    return Number((value(mine) / value(each)).toFixed(1));
  },
  steepener(ask) {
    const [dv01, before, a, after, b] = match(ask, `DV01 of \\$([\\d,]+) on each side. 2s10s went from (\\S+) bp on ${DATE} to (\\S+) bp on ${DATE}`);
    assert.equal(gapOn(iso(a)), value(before), ask); assert.equal(gapOn(iso(b)), value(after), ask);
    return (gapOn(iso(b)) - gapOn(iso(a))) * value(dv01);
  },
  ticks(ask) {
    const [a, was, now, b, whole, ticks] = match(ask, `sold at 100 on ${DATE}, when it yielded ([\\d.]+)%. At ([\\d.]+)%, the yield on ${DATE}, it is worth about (\\d+)-(\\d+)`);
    close(yieldOn(iso(a), "10Y"), Number(was), ask); close(yieldOn(iso(b), "10Y"), Number(now), ask);
    let price = 100 / (1 + now / 200) ** 20;
    for (let half = 1; half <= 20; half++) price += Number(was) / 2 / (1 + now / 200) ** half;
    assert.ok(Math.abs(price - (Number(whole) + Number(ticks) / 32)) < 1 / 64, `${ask} is really ${price}`);
    return Number(whole) + Number(ticks) / 32;
  },
  interest(ask) {
    const [way, bp, a, b, millions] = match(ask, `SOFR (rose|fell) (\\d+) bp between ${DATE} and ${DATE}. A company owes \\$(\\d+) million`);
    assert.equal(change("SOFR", iso(a), iso(b)), Number(bp) * (way === "rose" ? 1 : -1), ask);
    assert.ok(ask.includes(way === "rose" ? "How much more" : "How much less"), ask);
    return (Number(millions) * 1e6 * Number(bp)) / 10_000;
  },
};

for (const kind of KINDS) test(`desk math, ${kind}: ${EACH} answers worked out again`, () => {
  const random = dice(KINDS.indexOf(kind) + 1);
  for (let n = 0; n < EACH; n++) {
    const q = makeSum(kind, facts, random), right = SUMS[kind](q.ask, q.source);
    wellMade(q);
    close(value(q.answers[q.right].text), right, `${q.ask} ${q.answers[q.right].text}`);
    q.answers.forEach((a, i) => { if (i !== q.right) assert.ok(Math.abs(value(a.text) - right) > 1e-6, `two right answers: ${q.ask}`); });
  }
});

const TENOR = { "2y": "2Y", "10y": "10Y", "30y": "30Y" };
const all = LINE_KEYS.flatMap((line) => bars(JSON.parse(read(`data/candles/${line}.json`))));
/** The four numbers of a candle, straight from the daily file. */
function again({ line, period, start, end }) {
  const number = (d) => (line === "2s10s" ? (d["2Y"] == null || d["10Y"] == null ? null : Math.round((d["10Y"] - d["2Y"]) * 100)) : d[TENOR[line]] == null ? null : Math.round(d[TENOR[line]] * 100));
  const first = period === "month" ? `${start.slice(0, 7)}-01` : monday(start);
  const inside = days.filter((d) => d.date >= first && d.date <= end && number(d) != null).map(number);
  const open = number(days.findLast((d) => d.date < first && number(d) != null));
  return { open, close: inside.at(-1), high: Math.max(open, ...inside), low: Math.min(open, ...inside) };
}
const CANDLES = {
  change: (c, text) => close(value(text), c.close - c.open, text),
  range: (c, text) => close(value(text), c.high - c.low, text),
  level(c, text, q) {
    const part = /just before/.test(q.ask) ? "open" : /at the end of/.test(q.ask) ? "close" : /highest/.test(q.ask) ? "high" : "low";
    close(text.includes("bp") ? value(text) : value(text) * 100, c[part], q.ask);
  },
  price: (c, text) => assert.equal(text, c.close > c.open ? "It fell, because the yield rose" : "It rose, because the yield fell"),
  curve: (c, text) => assert.equal(text, c.close > c.open ? "2s10s rose, so it got steeper" : "2s10s fell, so it got flatter"),
};
for (const kind of CANDLE_KINDS) test(`read the candle, ${kind}: ${EACH} answers worked out again`, () => {
  const random = dice(100 + CANDLE_KINDS.indexOf(kind));
  for (let n = 0; n < EACH; n++) {
    const q = candleQuestion(kind, all, arrange, random), { open, high, low, close: last } = q.bar, c = again(q.bar);
    wellMade(q);
    assert.deepEqual({ open, close: last, high, low }, c, JSON.stringify(q.bar));
    CANDLES[kind](c, q.answers[q.right].text, q);
    for (const a of q.answers) if (a.slip) assert.ok(CANDLE_SKILLS[a.skill], a.skill);
    if (kind === "price") assert.notEqual(q.bar.line, "2s10s");
  }
});

test("name the move: every clear example, worked out again", () => {
  let seen = 0;
  for (const name of MOVES) for (const i of clearWeeks(weeks, name)) {
    const q = moveQuestion(weeks, i), [a, b] = match(q.source, `${DATE} and ${DATE}`).map(iso);
    const two = change("2Y", a, b), ten = change("10Y", a, b);
    wellMade(q); seen++;
    assert.ok(two * ten > 0 && Math.abs(ten - two) >= 14, q.source); // the gap is rounded once, the two yields once each
    assert.equal(q.answers[q.right].text, `${two > 0 ? "Bear" : "Bull"} ${ten > two ? "steepener" : "flattener"}`, q.source);
    assert.ok(Date.parse(b) - Date.parse(a) < 100 * 86_400_000, "three months");
    for (const x of q.answers) if (x.slip) assert.ok(MOVE_SKILLS[x.skill]);
  }
  assert.ok(seen > 200, `${seen} examples`);
});

test("a round has ten questions, and every kind gets a turn", () => {
  for (const kinds of [KINDS, CANDLE_KINDS, MOVES]) {
    const round = deal(kinds, dice(7));
    assert.equal(round.length, ROUND);
    for (const kind of kinds) assert.ok(round.filter((k) => k === kind).length >= Math.floor(ROUND / kinds.length), kind);
  }
});

test("the end of a round names what went wrong most often", () => {
  const question = { kind: "sum", right: 0, answers: [{ text: "a", slip: "" }, { text: "b", slip: "x.", skill: "wick" }, { text: "c", slip: "x.", skill: "body" }, { text: "d", slip: "x." }] };
  const results = (...picks) => picks.map((picked) => ({ question, picked }));
  assert.equal(weakest(results(0, 0)), null);
  assert.deepEqual(weakest(results(1, 2, 2)), { skill: "body", missed: 2 });
  assert.deepEqual(weakest(results(1, 2)), { skill: "wick", missed: 1 });
  assert.deepEqual(weakest(results(3)), { skill: "sum", missed: 1 });
});
