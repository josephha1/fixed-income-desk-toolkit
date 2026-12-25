// Run with: npm run test:site
// The paper desk: the days of a trade, its words, and the book in the visitor's own browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";

// The site's own files leave out ".ts" when they import each other, so add it here
registerHooks({ resolve: (name, context, next) => next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context) });
const memory = new Map();
globalThis.localStorage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
const { about, addMonths, closeOn, daysOf, levelOf, LINES, nameOfNote, recordOf, shortDollars, withNewest } = await import("../lib/paper.ts");
const { isTrade, MOST, putOn, remove, SIZE, takeOff } = await import("../lib/paperBook.ts");

const textOf = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const FILE = JSON.parse(textOf("../data/paper.json"));
const day = (date, loan = 4) => [date, FILE.tenors.map(() => 4), loan];

test("the page and Python offer the same trades, and the saved results cover them", () => {
  const python = textOf("../analytics/paper.py").match(/RISES = \{([\s\S]+?)\n\}/)[1];
  const ids = [...python.matchAll(/"(\w+)": \{/g)].map(([, id]) => id);
  assert.deepEqual(LINES.map((line) => line.id), ids);
  assert.deepEqual(Object.keys(FILE.earned).sort(), [...ids].sort());
  for (const lists of Object.values(FILE.earned)) {
    assert.equal(lists.length, FILE.months.length);
    for (const list of lists) assert.equal(list.length, FILE.starts.length);
  }
  const closes = new Set(FILE.days.map(([date]) => date));
  assert.ok(FILE.starts.every((start) => closes.has(start)));
});

test("every word that a trade names is in the glossary", () => {
  const glossary = textOf("../lib/terms.ts"), named = LINES.flatMap(({ up, down }) => [up.term, down.term]).filter(Boolean);
  assert.ok(named.length > 5);
  for (const term of named) assert.ok(glossary.includes(`id: "${term}"`), term);
});

test("a trade runs from its first close to the last one inside its time", () => {
  const days = ["2021-11-04", "2021-11-05", "2021-11-08", "2021-12-03", "2021-12-06", "2022-11-04", "2022-11-07"].map((date) => day(date));
  const held = (from, months) => daysOf(days, from, months).map(([date]) => date);
  assert.deepEqual(held("2021-11-05", 1), ["2021-11-05", "2021-11-08", "2021-12-03"]);
  assert.deepEqual(held("2021-11-07", 1), ["2021-11-05", "2021-11-08", "2021-12-03"], "a Sunday starts at the close before it");
  assert.equal(held("2021-11-05", 12).at(-1), "2022-11-04");
  assert.deepEqual(held("2022-11-07", 12), ["2022-11-07"], "nothing has come after the newest close");
  assert.equal(closeOn(days, "2001-01-01"), 0);
  assert.equal(closeOn(days, "2030-01-01"), days.length - 1);
});

test("a month that is too short uses its last day", () => {
  assert.equal(addMonths("2024-01-31", 1), "2024-02-29");
  assert.equal(addMonths("2022-11-30", 3), "2023-02-28");
  assert.equal(addMonths("2021-11-05", 12), "2022-11-05");
  assert.equal(addMonths("2021-12-31", 1), "2022-01-31");
});

test("a close that is newer than the saved file is added once", () => {
  const file = { tenors: ["2Y", "10Y"], days: [["2026-12-23", [4.8, 5], 4.2], ["2026-12-24", [4.85, 5.04], 4.2]] };
  const curve = (date, two, ten) => ({ date, yields: { "2Y": two, "10Y": ten } }), sofr = { date: "2026-12-24", value: 3.6 };
  assert.deepEqual(withNewest(file, { before: curve("2026-12-23", 1, 1), latest: curve("2026-12-24", 1, 1), sofr }), file.days);
  const added = withNewest(file, { before: curve("2026-12-24", 1, 1), latest: curve("2026-12-28", 4.9, undefined), sofr });
  assert.equal(added.length, 3);
  assert.deepEqual(added[2], ["2026-12-28", [4.9, null], 3.65]); // 3.60% for 360 days is 3.65% for 365
  assert.equal(file.days.length, 2, "the file itself stays as it is");
});

test("a record counts only the starts that are over", () => {
  assert.deepEqual(recordOf([3, -1, 2, null]), { count: 3, won: 2 / 3, middle: 2, best: 0, worst: 1 });
  assert.equal(recordOf([4, 1, -3, 2]).middle, 1.5);
  assert.equal(recordOf([0, 0]).won, 0, "nothing gained is not a win");
});

test("amounts are short on a scale", () => {
  assert.deepEqual([214_967, -1_234_567, 9_999, 0, -10_750].map(shortDollars), ["$215k", "−$1.23m", "$9,999", "$0", "−$10.8k"]);
  assert.deepEqual([214_967, -73_698.13, 0, 4.567].map(about), [215_000, -73_700, 0, 4.57]);
  assert.deepEqual(["2Y", "10Y", "30Y"].map(nameOfNote), ["2-year note", "10-year note", "30-year bond"]);
});

test("a level is a yield, or a gap down to half a basis point", () => {
  const line = (id) => LINES.find((one) => one.id === id);
  assert.equal(levelOf(line("10y"), 5.0400001), "5.04%");
  assert.deepEqual([19.000000000000043, -88, 0, -0.00001].map((v) => levelOf(line("2s10s"), v)), ["19 bp", "−88 bp", "0 bp", "0 bp"]);
  assert.deepEqual([-14.5, 18.499999999999993].map((v) => levelOf(line("2s5s10s"), v)), ["−14.5 bp", "18.5 bp"]);
});

test("anything odd in the browser's memory is not a trade", () => {
  const good = { id: 1, line: "2s10s", view: "up", size: 1000, from: "2026-12-24" };
  assert.ok(isTrade(good));
  assert.ok(isTrade({ ...good, to: "2026-12-24" }));
  for (const change of [{ line: "gold" }, { view: "sideways" }, { size: SIZE.max + 1 }, { size: 0 }, { size: "lots" }, { from: "2026-02-30" }, { from: undefined }, { to: "2026-12-01" }, { to: "soon" }, { id: "x" }]) {
    assert.ok(!isTrade({ ...good, ...change }), JSON.stringify(change));
  }
  for (const nothing of [null, undefined, 7, "trade", []]) assert.ok(!isTrade(nothing));
});

test("a full book turns a new trade away and loses none", () => {
  const saved = () => JSON.parse(memory.get("book"));
  const trade = (size) => ({ line: "10y", view: "down", size, from: "2026-12-24" });
  for (let i = 1; i <= MOST; i++) putOn(trade(100 * i));
  assert.equal(saved().length, MOST);
  assert.equal(new Set(saved().map((t) => t.id)).size, MOST, "every trade has its own id");
  putOn(trade(9_900));
  assert.deepEqual(saved().map((t) => t.size), Array.from({ length: MOST }, (_, i) => 100 * (MOST - i)));

  const { id } = saved()[0];
  takeOff(id, "2026-12-28");
  assert.equal(saved()[0].to, "2026-12-28");
  remove(id);
  putOn(trade(9_900));
  assert.equal(saved().length, MOST);
  assert.equal(saved()[0].size, 9_900);
});
