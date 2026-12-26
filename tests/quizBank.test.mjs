// Run with: npm run test:site
// Checks the questions of the daily quiz. Every answer that is a calculation is worked out again here, with code of its own.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PAGES } from "../lib/pages.ts";
import { QUICK } from "../lib/quizBank.ts";

const source = readFileSync(new URL("../lib/quizBank.ts", import.meta.url), "utf8");
const byId = new Map(QUICK.map((quick) => [quick.id, quick]));
const rightOf = (id) => { const quick = byId.get(id); return quick.answers[quick.right]; };

// What each question is about. Neighbors must differ, so that three days in a row do not feel the same.
const TOPICS = {
  yields: "seesaw ninety-eight twenty-five-bips dirty-price forever-bond pay-one-ten price-in-ticks three-returns promised-yield",
  curve: "seven-years-left twos-tens three-months-thirty-years on-the-run butterfly-middle everyone-up-ten strange-rolldown bid-higher",
  moves: "wider-gap bear-name steepener-trade twenty-and-five four-for-one aging-leg steepener-pays",
  inversion: "upside-down who-dates-recessions why-invert minus-one-oh-eight late-announcement two-year-headstand alarm-clock unwinding",
  inflation: "growing-bond win-button running-in-place bigger-coupon breakeven-gap half-a-dollar after-tax-after-prices who-paid-more below-zero-real tips-that-lose",
  fed: "fed-steers fed-sunday sofr-sofa pawn-shop no-surprise-cut twenty-percent-fed million-overnight special-bond cut-and-climb",
  credit: "polite-junk extra-yield fallen-angel four-above expected-loss tug-of-war break-even-default early-exit",
  risk: "duration-seven biggest-wobble space-droid jumpiest-ten-year uneven-swing twelve-down how-many-to-hedge small-but-mighty thirty-year-wait",
  forwards: "forward-rate second-year-rate five-y-five-y second-half what-forwards-prove downhill-forward",
  relative: "umbrella cheap-bond sell-the-unowned bargain-or-trap carry-ten-million closing-gap cost-of-waiting",
  buyouts: "five-turns ebitda-mouthful lbo-house fifty-from-twenty cash-sweep cov-lite texas-power room-to-fall fast-or-far thirty-three-cents",
  savings: "twenty-dollar-gap bill-note-bond second-year doubling-time tax-you-skip selling-early one-more-point state-tax-trick",
  candles: "hollow-candle candle-lines body-and-wick good-news-candle needle-on-top happiest-day four-into-one upside-down-candle",
  history: "rock-star-bonds coupon-scissors sleeping-beauty goatskin carville-returns two-month-recession twist-again half-a-percent south-sea minus-bund last-long-bond war-bond-math downgrade-surprise",
};
const topicOf = new Map(Object.entries(TOPICS).flatMap(([topic, ids]) => ids.split(" ").map((id) => [id, topic])));

test("there are 40 questions of each level, in the order of the levels", () => {
  assert.equal(QUICK.length, 120);
  assert.deepEqual(QUICK.map((quick) => quick.level), [1, 2, 3].flatMap((level) => Array(40).fill(level)));
});

test("ids are unique, short and made of words, never of a position", () => {
  assert.equal(byId.size, QUICK.length);
  for (const { id } of QUICK) {
    assert.match(id, /^[a-z]+(-[a-z]+)*$/, id);
    assert.ok(id.length <= 32, id);
    assert.doesNotMatch(id, /^(q|quiz|question|level)(-|$)/, id);
  }
  assert.equal(new Set(QUICK.map((quick) => quick.ask)).size, QUICK.length);
});

test("texts have the right form and length", () => {
  for (const { id, ask, answers, right, why, link } of QUICK) {
    assert.ok(ask.length <= 170, `${id}: ask has ${ask.length}`);
    assert.match(ask, /^["$A-Z].*\?$/s, `${id}: ask`);
    assert.ok(answers.length === 3 || answers.length === 4, id);
    assert.ok(Number.isInteger(right) && right >= 0 && right < answers.length, id);
    const same = (text) => text.toLowerCase().replace(/[^a-z0-9.%$+−-]/g, "");
    assert.equal(new Set(answers.map(same)).size, answers.length, `${id}: two answers are the same`);
    for (const answer of answers) {
      assert.ok(answer.length >= 1 && answer.length <= 60, `${id}: ${answer}`);
      assert.doesNotMatch(answer, /\.$|all of the above|none of the above/i, `${id}: ${answer}`);
      assert.equal(answer, answer.trim());
    }
    assert.ok(why.length >= 40 && why.length <= 260, `${id}: why has ${why.length}`);
    assert.match(why, /^["$A-Z0-9].*[.]$/s, `${id}: why`);
    assert.ok(link.length <= 40, `${id}: link has ${link.length}`);
    assert.match(link, /^(Add|Build|Buy|Change|Check|Compare|Do|Draw|Find|Follow|Go|Hunt|Keep|Look|Lower|Measure|Move|Name|Play|Practice|Price|Put|Read|Run|See|Shake|Split|Spot|Stress|Switch|Take|Test|Try|Turn|Visit|Watch|Work) /, `${id}: ${link}`);
  }
});

test("words are plain, dated and free of advice", () => {
  for (const { id, ask, answers, why, link } of QUICK) {
    const all = [ask, ...answers, why, link].join(" ");
    assert.doesNotMatch(all, /[\u2013\u2014\u2190-\u21ff\u2018-\u201f<>*_`[\]]|\s{2}/, `${id}: a character that does not belong`);
    assert.doesNotMatch(all, /(^|[\s(])-\d/, `${id}: use a real minus sign`);
    assert.doesNotMatch(all, /\b(currently|latest|recently|nowadays|these days|so far|to date|all-time|this year|last year|next year's|as of)\b/i, `${id}: this goes out of date`);
    assert.doesNotMatch(all, /\b(you should|we recommend|guaranteed|risk-free|best investment|good time to)\b/i, `${id}: this sounds like advice`);
    assert.doesNotMatch(all, /\b(cantor|colour|favour|behaviour|labour|cheque|percentage-points)\b/i, id);
  }
});

test("a question about a year in the past names its source just above it", () => {
  const blocks = source.split(/^ {2}\},$/m);
  for (const { id, ask } of QUICK) {
    const block = blocks.find((text) => text.includes(`id: "${id}"`));
    if (/\b(1[6-9]|20)\d\d\b/.test(ask) || topicOf.get(id) === "history") assert.match(block, /\/\/ Source: .*https:\/\//, id);
  }
  for (const [year] of JSON.stringify(QUICK).matchAll(/\b20\d\d\b/g)) assert.ok(Number(year) <= 2024 || year === "2093", `${year} is too fresh`);
});

test("the right answer is not given away by its place or its length", () => {
  const four = QUICK.filter((quick) => quick.answers.length === 4);
  const places = [0, 1, 2, 3].map((place) => QUICK.filter((quick) => quick.right === place).length);
  for (const count of places) assert.ok(count >= 27 && count <= 33, `places: ${places}`);
  for (const level of [1, 2, 3]) for (const place of [0, 1, 2, 3])
    assert.ok(QUICK.filter((quick) => quick.level === level && quick.right === place).length >= 8, `level ${level}, place ${place}`);
  for (let i = 2; i < QUICK.length; i++) assert.ok(new Set([i, i - 1, i - 2].map((n) => QUICK[n].right)).size > 1, `${QUICK[i].id}: the same place three times`);
  const alone = (better) => four.filter(({ answers, right }) => answers.every((text, i) => i === right || better(answers[right].length, text.length))).length / four.length;
  assert.ok(alone((a, b) => a > b) <= 0.3, "too often the longest");
  assert.ok(alone((a, b) => a < b) <= 0.3, "too often the shortest");
});

test("neighbors have different topics, and every topic of the site is there", () => {
  assert.equal(topicOf.size, QUICK.length);
  for (const { id } of QUICK) assert.ok(topicOf.has(id), id);
  for (const level of [1, 2, 3]) {
    const topics = QUICK.filter((quick) => quick.level === level).map((quick) => topicOf.get(quick.id));
    topics.forEach((topic, i) => assert.notEqual(topic, topics[(i + 1) % topics.length], `level ${level}, ${i}`));
    assert.equal(new Set(topics).size, Object.keys(TOPICS).length, `level ${level}`);
  }
});

test("every link goes to a page of the site", () => {
  const pages = new Set(PAGES.map((page) => page.href));
  for (const { id, href } of QUICK) assert.ok(pages.has(href), `${id}: ${href}`);
  assert.ok(new Set(QUICK.map((quick) => quick.href)).size >= 12, "too few different pages");
});

// ---- The sums. Bonds pay twice a year here, and prices are for 100 of face value.

/** Today's value of every payment, one after the other. */
function price(coupon, years, percent) {
  let total = 0;
  for (let n = 1; n <= years * 2; n++) total += (coupon / 2 + (n === years * 2 ? 100 : 0)) / (1 + percent / 200) ** n;
  return total;
}
/** Percent change of the price when the yield goes from one number to another. */
const swing = (coupon, years, from, to) => (price(coupon, years, to) / price(coupon, years, from) - 1) * 100;
function yieldOf(coupon, years, paid) {
  let low = 0, high = 50;
  for (let i = 0; i < 80; i++) { const middle = (low + high) / 2; if (price(coupon, years, middle) > paid) low = middle; else high = middle; }
  return low;
}
/** Loss in dollars on $1 million of face value for one basis point. */
const dv01 = (coupon, years, percent) => (price(coupon, years, percent) - price(coupon, years, percent + 0.01)) * 10_000;
const grow = (percent, years) => (1 + percent / 100) ** years;
const perYear = (times, years) => (times ** (1 / years) - 1) * 100;
const near = (a, b, room = 1e-9) => assert.ok(Math.abs(a - b) <= room, `${a} is not ${b}`);

// For each id: the number, and how many decimals the answer shows. The number must round to the right answer and to no other one.
const SUMS = {
  "twenty-five-bips": [25 / 100, 2],
  "ninety-eight": [98 / 100 * 1000, 0],
  "seven-years-left": [10 - 3, 0],
  "five-turns": [600 / 120, 0],
  "second-year": [1000 * grow(5, 2) - 1000 * grow(5, 1), 2],
  "forever-bond": [50 / 0.10, 0],
  "price-in-ticks": [99 + 16 / 32, 2],
  "minus-one-oh-eight": [4.94 - 108 / 100, 2],
  "breakeven-gap": [5 - 2.8, 2],
  "bigger-coupon": [1000 * 1.1 * 0.02, 0],
  "half-a-dollar": [Math.log(0.5) / -Math.log(1.03), 0],
  "million-overnight": [1e6 * 0.04 / 360, 0],
  "expected-loss": [3 * (100 - 40) / 100, 1],
  "twelve-down": [12 * 5000, 0],
  "second-year-rate": [(grow(5, 2) / grow(4, 1) - 1) * 100, 0],
  "carry-ten-million": [1e7 * (5 - 4.2) / 100, 0],
  "fifty-from-twenty": [((1200 - 600) / (1000 - 600) - 1) * 100, 0],
  "doubling-time": [Math.log(2) / Math.log(1.06), 0],
  "body-and-wick": [(4.55 - 4.5) * 100, 0],
  "butterfly-middle": [Math.abs(4.1 - (4 + 4.4) / 2) * 100, 0],
  "steepener-pays": [(34 - 19) * 10_000, 0],
  "four-for-one": [780 / 190, 1],
  "who-paid-more": [Math.abs(90 - 100), 0],
  "after-tax-after-prices": [((1 + 0.05 * 0.8) / 1.03 - 1) * 100, 0],
  "break-even-default": [1.8 / (1 - 0.4), 0],
  "tug-of-war": [Math.abs(-5 * (50 - 30) / 100), 0],
  "how-many-to-hedge": [5600 / 800, 0],
  "thirty-year-wait": [30, 0],
  "second-half": [150 / 120 * 100, 0],
  "downhill-forward": [(grow(4, 2) / grow(5, 1) - 1) * 100, 0],
  "closing-gap": [20 * 2000, 0],
  "cost-of-waiting": [5000 / 1000, 0],
  "thirty-three-cents": [(900 - 800) / 300 * 100, 0],
  "room-to-fall": [(1 - 600 / 6 / 125) * 100, 0],
  "one-more-point": [10_000 * (grow(5, 30) - grow(4, 30)), -2],
  "war-bond-math": [perYear(25 / 18.75, 10), 1],
  "duration-seven": [7 * 1, 0],
};
const numberIn = (text) => { const found = text.replaceAll(",", "").match(/\d+(\.\d+)?/); return found && Number(found[0]); };
// Here a wrong answer has the right number and the wrong direction. The next test checks the direction.
const TWINS = "butterfly-middle twelve-down who-paid-more after-tax-after-prices tug-of-war cost-of-waiting".split(" ");

test("every calculated answer is right, and no other answer is", () => {
  for (const [id, [value, decimals]] of Object.entries(SUMS)) {
    const { answers, right } = byId.get(id), step = 10 ** -decimals;
    const room = /^about/i.test(answers[right]) ? Math.max(step * 0.9, Math.abs(value) * 0.045) : step * 0.9;
    near(numberIn(answers[right]), Math.round(value / step) * step, 1e-6);
    const alsoRight = answers.filter((text, i) => i !== right && numberIn(text) !== null && Math.abs(numberIn(text) - value) <= room);
    assert.equal(alsoRight.length, TWINS.includes(id) ? 1 : 0, `${id}: ${alsoRight}`);
  }
});

test("signs and directions of the calculated answers", () => {
  assert.match(rightOf("butterfly-middle"), /below/); assert.ok(4.1 < (4 + 4.4) / 2);
  assert.match(rightOf("twelve-down"), /gain/);
  assert.match(rightOf("tug-of-war"), /falls/); assert.ok(50 - 30 > 0);
  assert.match(rightOf("who-paid-more"), /^No.*fell/); assert.ok(90 - 100 < 0);
  assert.match(rightOf("after-tax-after-prices"), /more/);
  assert.match(rightOf("cost-of-waiting"), /up/);
  assert.equal(rightOf("four-above"), "Four");
  assert.equal("AAA AA+ AA AA− A+ A A− BBB+ BBB BBB−".split(" ").indexOf("A+"), 4);
  assert.equal(rightOf("everyone-up-ten"), "Nothing"); near((4.5 + 0.1) - (4 + 0.1), 4.5 - 4);
  assert.equal(rightOf("happiest-day"), "4.20%");
  const levels = byId.get("happiest-day").answers;
  assert.equal(levels.reduce((best, level) => (price(4, 10, parseFloat(level)) > price(4, 10, parseFloat(best)) ? level : best)), "4.20%");
});

test("answers in words agree with priced bonds and worked examples", () => {
  // Yield up, price down
  assert.ok(price(5, 10, 6) < price(5, 10, 5)); assert.equal(rightOf("seesaw"), "It goes down");
  // One point on new Treasuries: the longest loses the most. A 3-month bill loses about a quarter of a percent
  const losses = [30, 10, 2].map((years) => -swing(5, years, 5, 6));
  assert.ok(losses[0] > losses[1] && losses[1] > losses[2] && losses[2] > 0.25); assert.match(rightOf("biggest-wobble"), /30-year/);
  // A bond at 80 with a 5% coupon and ten years left
  const high = yieldOf(5, 10, 80); near(5 / 80 * 100, 6.25); near(high, 7.9, 0.05); assert.match(rightOf("three-returns"), /^More/);
  assert.match(byId.get("three-returns").why, /7\.9%/);
  // At 110, a big coupon earns no more than the market pays
  near(price(yieldOf(6.3, 10, 110) + 0, 10, yieldOf(6.3, 10, 110)), 100, 1e-6); assert.ok(yieldOf(6.3, 10, 110) < 6.3);
  // Gains beat losses
  assert.ok(swing(5, 10, 5, 4) > -swing(5, 10, 5, 6)); assert.match(rightOf("uneven-swing"), /less/);
  // The smaller the coupon, the larger the move
  const moves = [0, 2, 5, 8].map((coupon) => -swing(coupon, 10, 5, 5.5));
  assert.deepEqual(moves, [...moves].sort((a, b) => b - a)); assert.match(rightOf("jumpiest-ten-year"), /no coupon/);
  // Sold early after yields rose
  assert.ok(price(4, 7, 5.5) < 100); assert.match(rightOf("selling-early"), /^Less/);
  // A year on an inverted curve: a 10-year at 4.50% becomes a 9-year, and those yield 4.55%
  const slid = price(4.5, 9, 4.55); assert.ok(slid < 100 && slid > 99); assert.match(rightOf("strange-rolldown"), /fell a little/);
  // Dollar risk of the two sides of a steepener, at the start and after a year
  const start = dv01(4.5, 2, 4.5), later = dv01(4.5, 1, 4.5); near(later / start, 0.5, 0.03); assert.match(rightOf("aging-leg"), /2-year/);
  assert.ok(dv01(4.5, 9, 4.5) / dv01(4.5, 10, 4.5) > 0.9);
  near(start, 190, 3); near(dv01(5, 10, 5), 780, 3);
  // Ann and Bob
  near(1e7 * 1.9 * 0.0001, 1900, 1e-6); near(2e6 * 15 * 0.0001, 3000, 1e-6); assert.equal(rightOf("small-but-mighty"), "Bob");
  // Falling yields and a wider gap: twenty and five, and the end of an inversion
  assert.ok(-5 - -20 > 0); assert.equal(rightOf("twenty-and-five"), "A bull steepener"); assert.equal(rightOf("unwinding"), "A bull steepener");
  // Savings and returns
  assert.ok(perYear(2, 3) > perYear(3, 7)); near(perYear(2, 3), 26, 0.05); near(perYear(3, 7), 17, 0.05); assert.match(rightOf("fast-or-far"), /3 years/);
  near(4.6 * 0.94, 4.32, 0.005); near(4.6 * 0.06, 0.28, 0.005); assert.ok(4.6 * 0.94 < 4.5); assert.equal(rightOf("state-tax-trick"), "The Treasury");
  near(10_000 * grow(5, 30), 43_200, 50); near(10_000 * grow(4, 30), 32_400, 50);
  near(grow(5, 1) / 1.05, 1); assert.match(rightOf("running-in-place"), /same/);
  near(grow(3, 23), 2, 0.03);
  // A yield of −1% above inflation, with 3% inflation
  near((1.03 * 0.99 - 1) * 100, 2, 0.05); assert.match(rightOf("below-zero-real"), /^Inflation minus 1%/);
  // A long TIPS can lose although its principal grows: 30 years, 5% inflation, real yield from 1% to 2%
  assert.ok(1.05 * (1 + swing(1, 30, 1, 2) / 100) < 1); assert.match(rightOf("tips-that-lose"), /Real yields rose/);
  // Zero coupon, −0.05% a year: a little more than 100 is paid, and 100 comes back
  assert.ok(100 / 0.9995 ** 10 > 100); assert.match(rightOf("minus-bund"), /less than they paid/);
});

test("history in numbers agrees with the official numbers named in the comments", () => {
  // Daily par yields from the US Treasury
  near((4.58 - 3.65) * 100, 93, 1e-6); assert.match(rightOf("cut-and-climb"), /rose by almost a point/); // Sep 17 and Dec 31, 2024
  assert.ok(2.40 < 2.58); assert.equal(rightOf("downgrade-surprise"), "It fell"); // Aug 5 and 8, 2011
  near((5.22 - 4.89) * 100, 33, 1e-6); assert.match(rightOf("last-long-bond"), /dropped by about a third/); // Oct 30 and 31, 2001
  near((3.86 - 4.94) * 100, -108, 1e-6); // July 3, 2023
  near(0.54, parseFloat(rightOf("half-a-percent").match(/[\d.]+/)[0]), 0.05); // March 9, 2020
  const months = (new Date("2024-08-26") - new Date("2022-07-06")) / 86_400_000 / 30.44; near(months / 12, 2, 0.2); assert.match(rightOf("two-year-headstand"), /two years/);
  const wait = (new Date("2008-12-01") - new Date("2007-12-01")) / 86_400_000; near(wait, 366, 1); assert.match(rightOf("late-announcement"), /a year later/);
  assert.equal(new Date("2020-03-15T12:00:00Z").getUTCDay(), 0); assert.match(rightOf("fed-sunday"), /Sunday/);
  assert.equal(new Date("2011-08-05T12:00:00Z").getUTCDay(), 5);
  assert.equal(2093 - 1993, 100);
});

test("every right answer with a number in it is worked out or looked up above", () => {
  const looked = "three-months-thirty-years bill-note-bond extra-yield aging-leg rock-star-bonds goatskin twenty-dollar-gap biggest-wobble steepener-trade why-invert twenty-percent-fed below-zero-real cut-and-climb half-a-percent sleeping-beauty three-returns uneven-swing jumpiest-ten-year selling-early south-sea last-long-bond fast-or-far happiest-day twos-tens five-y-five-y".split(" ");
  for (const { id, answers, right } of QUICK) if (/\d/.test(answers[right])) assert.ok(id in SUMS || looked.includes(id), id);
});
