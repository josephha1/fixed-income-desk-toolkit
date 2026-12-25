// Run with: node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/credit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as credit from "../lib/credit.ts";
import { RECESSIONS } from "../lib/recessions.ts";

const file = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const near = (a, b, far = 1e-9) => assert.ok(Math.abs(a - b) <= far, `${a} is not ${b}`);
const { week, month } = file("candles/sofr").periods, markets = file("markets"), ranges = markets.funding;

test("a day falls on the right candle", () => {
  near(credit.placeOf("1973-12-31", "1973-01-01", "year"), 0.5);      // the end of the first year
  near(credit.placeOf("2020-06-30", "1973-01-01", "year"), 47);       // the middle of 2020
  near(credit.placeOf("2020-03-31", "1973-01-01", "quarter"), 188.5); // 47 years of four quarters, then one more
  near(credit.placeOf("2018-06-15", "2018-04-02", "month"), 2);
});

test("the Fed's range covers the whole chart without a gap", () => {
  for (const [rows, period] of [[credit.recentWeeks(week, ranges), "week"], [month, "month"], [week, "week"]]) {
    const steps = credit.rangeSteps(rows, period, ranges);
    assert.equal(steps[0].from, -0.5);
    assert.equal(steps.at(-1).to, rows.length - 0.5);
    steps.slice(1).forEach((step, i) => { assert.equal(step.from, steps[i].to); assert.ok(step.to > step.from); });
    assert.deepEqual([steps.at(-1).low, steps.at(-1).high], [ranges.at(-1).low, ranges.at(-1).high]);
  }
});

test("the range on a day is only given when it is certain", () => {
  assert.equal(credit.rangeOn("2019-09-17", ranges), null); // the Fed moved it on September 18
  assert.equal(credit.rangeOn("2020-03-16", ranges), null);
  const { low, high } = credit.rangeOn("2024-10-01", ranges);
  assert.deepEqual([low, high], [4.75, 5]);
});

test("every view shows the Fed's whole range", () => {
  const recent = credit.recentWeeks(week, ranges);
  assert.ok(recent.length >= 52 && recent.at(-1) === week.at(-1));
  for (const { day } of credit.MOMENTS) {
    const rows = credit.weeksAround(week, ranges, day);
    assert.ok(credit.rangeFits(rows, ranges), day);
    assert.ok(rows.some((r) => r[0] <= day && day <= r[1]), day);
  }
});

test("the sentence about today's place in the range", () => {
  const say = (sofr) => credit.placeWords(sofr, 4, 4.25);
  assert.equal(say(4.19), "inside the Fed's range of 4.00% to 4.25%, near the top");
  assert.match(say(4.12), /middle/); assert.match(say(4.02), /near the bottom/);
  assert.match(say(4.25), /^at the very top/); assert.match(say(4), /^at the very bottom/);
  assert.match(say(4.31), /^above/); assert.match(say(3.98), /^below/);
  assert.equal(credit.placeInBp(4.19, 4, 4.25), "6 bp under the top");
  assert.equal(credit.placeInBp(4.22, 3.75, 4), "22 bp over the top");
  assert.equal(credit.placeInBp(1.45, 1.5, 1.75), "5 bp under the bottom");
});

test("what a company pays adds up exactly", () => {
  const cost = credit.companyCost(100_000_000, 5.04, 108.5);
  assert.deepEqual(cost, { rate: 6.125, extraRate: 1.085, interest: 6_125_000, base: 5_040_000, extra: 1_085_000 });
  assert.equal(credit.exactPercent(cost.rate), "6.125%"); assert.equal(credit.exactPercent(5.04), "5.04%"); assert.equal(credit.exactPercent(6), "6.00%");
  for (const spread of [50, 56.4, 333, 784.4, 800]) for (const yields of [4.85, 5.46]) {
    const one = credit.companyCost(3_000_000, yields, spread);
    assert.equal(one.base + one.extra, one.interest); near(one.rate, yields + spread / 100);
  }
});

test("the moments say what the data says", () => {
  const [repo, covid, quarter, over] = credit.MOMENTS, on = (day) => week.find((r) => r[0] <= day && day <= r[1]);
  assert.deepEqual(on(repo.day)[6].slice(0, 3), [2.43, 5.25, 2.55]);
  assert.equal(on(covid.day)[5], 0.04);
  const range = (date) => { const r = ranges.find((r) => r.date === date); return [r.low, r.high]; };
  assert.deepEqual([range("2020-02-28"), range("2020-03-06"), range("2020-03-20")], [[1.5, 1.75], [1, 1.25], [0, 0.25]]);
  const before = week[week.indexOf(on(quarter.day)) - 1][6], average = before.reduce((a, b) => a + b) / before.length;
  assert.equal(on(quarter.day)[3], 5.05); assert.equal(on(quarter.day)[5], 4.83); near(5.05 - average, 0.21, 0.005);
  const furthest = ranges[credit.most(ranges, (r) => r.sofr - r.high)];
  assert.equal(furthest.date, over.day); assert.equal(credit.bpBetween(furthest.high, furthest.sofr), 22);
});

test("spreads were wider in recessions", () => {
  const made = [["1974-01-01", 300], ["1976-01-01", 100], ["1977-01-01", 200]].map(([date, spread]) => ({ date, spread, premium: 0 }));
  assert.deepEqual(credit.spreadByTimes(made, RECESSIONS), { recession: 300, other: 150 });
  const real = credit.spreadByTimes(markets.premium, RECESSIONS);
  assert.ok(real.recession > real.other);
});

test("ranks and their words", () => {
  assert.equal(credit.percentile([1, 2, 3, 4], 2), 50);
  assert.equal(credit.percentile(markets.premium.map((m) => m.spread), markets.premium.at(-1).spread), markets.percentiles.spread);
  assert.match(credit.strainWords(10), /calmer/); assert.match(credit.strainWords(56), /as usual/); assert.match(credit.strainWords(80), /more strain/); assert.match(credit.strainWords(95), /heavy/);
});

test("month names under the weeks never crowd", () => {
  const rows = credit.recentWeeks(week, ranges);
  for (const width of [250, 700, 1200]) assert.ok(credit.monthTicks(rows, width).size * 76 <= width + 76);
});
