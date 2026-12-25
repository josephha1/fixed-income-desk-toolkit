// Run with: node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/charts.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as sums from "../lib/chartMath.ts";
import { between, createReplay, createView, FEWEST, newestOf, widthOf } from "../lib/chartView.ts";

const file = (id) => JSON.parse(readFileSync(new URL(`../data/candles/${id}.json`, import.meta.url)));
const near = (a, b, far = 1e-9) => assert.ok(Math.abs(a - b) <= far, `${a} is not ${b}`);
const ten = sums.toCandles(file("10y").periods.week);

test("a day and its place on the axis lead to each other", () => {
  for (const i of [0, 1, 500, 740, ten.length - 1]) {
    assert.equal(sums.candleOn(ten, ten[i].end), i);
    assert.equal(sums.dayAt(ten, sums.placeOf(ten, ten[i].start) + 0.001), ten[i].start);
  }
  assert.equal(sums.candleOn(ten, "2008-09-14"), sums.candleOn(ten, "2008-09-15")); // a Sunday belongs to the next week
});

test("a candle that is still being made ends at its true numbers", () => {
  const numbers = [4.1, 4.3, 3.9, 4.2];
  assert.deepEqual(sums.forming(4, numbers, 1), { open: 4, high: 4.3, low: 3.9, close: 4.2 });
  assert.deepEqual(sums.forming(4, numbers, 0), { open: 4, high: 4, low: 4, close: 4 });
  const half = sums.forming(4, numbers, 0.5); // two of the four days have been seen
  near(half.close, 4.3); near(half.high, 4.3); near(half.low, 4);
});

test("averages are plain means of the last closes", () => {
  const made = [1, 2, 3, 4, 5].map((close) => ({ close }));
  assert.deepEqual(sums.average(made, 3), [null, null, 2, 3, 4]);
});

test("changes are in basis points for a yield and in points for an index", () => {
  assert.equal(sums.change(4.98, 5.04, "percent"), 6);
  assert.equal(sums.change(19, 17, "bp"), -2);
  assert.equal(sums.change(0.21, 0.23, "index"), 0.02);
  assert.equal(sums.lasting(1), "1 day"); assert.equal(sums.lasting(274), "9 months"); assert.equal(sums.lasting(1900), "5.2 years");
});

test("a zoom keeps one point still and never leaves the history", () => {
  const view = createView();
  view.setMoving(false); view.reset(1000, { from: 400, to: 500 });
  const still = 400 + 0.25 * 100;
  view.zoom(0.5, 0.25);
  near(widthOf(view.now()), 50); near(view.now().from + 0.25 * 50, still);
  view.zoom(1e-6); near(widthOf(view.now()), FEWEST);
  view.zoom(1e9); near(view.now().from, 0); near(widthOf(view.now()), 1000 / 0.97, 1e-6);
  view.show({ from: -50, to: 50 }); near(view.now().from, 0);
  view.show(view.newest(52)); near(view.now().from, 948); assert.ok(view.atEnd());
});

test("a throw glides and comes to rest exactly at its goal", () => {
  const view = createView();
  view.setMoving(true); view.reset(1000, { from: 400, to: 500 });
  view.release(-100); // 100 candles a second to the left
  let frames = 0, last = view.now().from;
  while (view.step(1 / 60)) { assert.ok(view.now().from <= last); last = view.now().from; assert.ok(++frames < 600); }
  near(view.now().from, 370); assert.equal(view.now(), view.goal());
  const middle = between({ from: 0, to: 100 }, { from: 40, to: 50 }, 0.5);
  near(widthOf(middle), Math.sqrt(1000), 1e-9); // equal ratios, so the zoom feels even
});

test("a replay shows one candle after another, and pause finishes the one being made", () => {
  const told = [], replay = createReplay((count, playing) => told.push([count, playing]));
  assert.equal(replay.at(), null);
  replay.start(100); replay.run(1000, 5);
  for (let i = 0; i < 30; i++) replay.step(1 / 60); // half a second at 5 a second
  near(replay.at(), 102.5, 1e-6);
  replay.pause();
  while (replay.step(1 / 60)) { /* let it finish */ }
  assert.equal(replay.at(), 103); assert.deepEqual(told.at(-1), [103, false]);
});

test("newestOf leaves some empty space after the newest candle", () => {
  const span = newestOf(1000, 97);
  near(span.from, 903); near(widthOf(span), 100);
});
