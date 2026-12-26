// Run with: npm run test:site
// The run of days of the daily quiz.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { give, lastDays, load, NOTHING, runOf, save } from "../lib/streak.ts";

const memory = new Map();
const working = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
beforeEach(() => { memory.clear(); globalThis.localStorage = working; });

const THREE = [{ id: "a", right: 0 }, { id: "b", right: 1 }, { id: "c", right: 2 }];
const play = (saved, day, picks = [0, 1, 2]) => THREE.reduce((now, q, i) => give(now, day, THREE, q.id, picks[i]), saved);
const played = (...days) => days.reduce((saved, day) => play(saved, day), NOTHING);

test("a day counts only when all three questions are answered", () => {
  let saved = give(NOTHING, "2026-12-26", THREE, "a", 0);
  saved = give(saved, "2026-12-26", THREE, "b", 0);
  assert.equal(runOf(saved, "2026-12-26"), 0);
  saved = give(saved, "2026-12-26", THREE, "c", 2);
  assert.equal(runOf(saved, "2026-12-26"), 1);
  assert.equal(saved.days["2026-12-26"], 2); // b was wrong
});

test("one day never counts twice, and the first answer stays", () => {
  const once = play(NOTHING, "2026-12-26", [0, 0, 0]);
  assert.equal(play(once, "2026-12-26"), once);
  assert.equal(once.days["2026-12-26"], 1);
});

test("a run goes on over the ends of months and years, leap days and the change of clocks", () => {
  assert.equal(runOf(played("2026-12-30", "2026-12-31", "2027-01-01"), "2027-01-01"), 3);
  assert.equal(runOf(played("2028-02-28", "2028-02-29", "2028-03-01"), "2028-03-01"), 3);
  assert.equal(runOf(played("2027-02-28", "2027-03-01"), "2027-03-01"), 2);
  assert.equal(runOf(played("2027-03-13", "2027-03-14", "2027-03-15"), "2027-03-15"), 3);
  assert.equal(runOf(played("2026-10-31", "2026-11-01", "2026-11-02"), "2026-11-02"), 3);
});

test("today can still be played, so the run only breaks after a whole day without a quiz", () => {
  const saved = played("2026-12-24", "2026-12-25");
  assert.equal(runOf(saved, "2026-12-25"), 2);
  assert.equal(runOf(saved, "2026-12-26"), 2);
  assert.equal(runOf(saved, "2026-12-27"), 0);
  assert.equal(runOf(play(saved, "2026-12-27"), "2026-12-27"), 1);
});

test("a question from an older email changes nothing about today", () => {
  const before = give(NOTHING, "2026-12-26", THREE, "a", 0);
  const after = give(before, "2026-12-26", THREE, "old", 1);
  assert.equal(runOf(after, "2026-12-26"), 0);
  assert.equal(runOf(["b", "c"].reduce((saved, id) => give(saved, "2026-12-26", THREE, id, 1), after), "2026-12-26"), 1);
});

test("a quiz begun before midnight counts for its own day, also when a new one has begun", () => {
  let saved = give(NOTHING, "2026-12-26", THREE, "a", 0);
  saved = give(saved, "2026-12-27", THREE, "a", 0); // another tab, after midnight
  for (const id of ["b", "c"]) saved = give(saved, "2026-12-26", THREE, id, 1);
  assert.deepEqual(Object.keys(saved.days), ["2026-12-26"]);
  assert.deepEqual(saved.picks["2026-12-27"], { a: 0 });
  assert.equal(runOf(saved, "2026-12-27"), 1);
});

test("the last days come oldest first", () => {
  const days = lastDays(played("2026-12-29", "2026-12-31", "2027-01-01"), "2027-01-02", 5);
  assert.deepEqual(days.map((d) => d.day), ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  assert.deepEqual(days.map((d) => d.score), [3, null, 3, 3, null]);
});

test("what was saved comes back, and anything else in its place is ignored", () => {
  const saved = played("2026-12-26");
  assert.equal(save(saved), true);
  assert.deepEqual(load(), saved);
  for (const text of ["{", "null", "7", '"x"', "[]", '{"days":{"2026-02-31":3,"soon":1,"2026-12-26":9},"picks":{"2026-12-26":null}}']) {
    memory.set("daily-quiz", text);
    assert.deepEqual(load(), NOTHING, text);
  }
});

test("without storage the run lasts for the visit", () => {
  const no = () => { throw new Error("blocked"); };
  globalThis.localStorage = { getItem: no, setItem: no };
  assert.deepEqual(load(), NOTHING);
  const saved = played("2026-12-26");
  assert.equal(save(saved), false);
  assert.deepEqual(load(), saved);
});
