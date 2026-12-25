// Run with: npm run test:site
// Compares every number in the time machine's chapters with the data files, so a typing mistake cannot reach the site.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CHAPTERS, latestChapter } from "../lib/chapters.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const { weeks } = JSON.parse(read("data/history.json"));
const [names, ...rows] = read("public/daily.csv").trim().split("\n").map((line) => line.split(","));
const daily = new Map(rows.map((row) => [row[0], Object.fromEntries(names.map((name, i) => [name, row[i]]))]));

const paid = (date, tenor) => `${Number(daily.get(date)[tenor]).toFixed(2)}%`;
const percentages = (text) => text.match(/\d+(\.\d+)?%/g) ?? [];
const chapter = (name) => CHAPTERS.find((c) => c.name === name);
const gap = (week) => week.slopes["2s10s"];
/** The sentences compare weeks up to December 2026, so they stay true when newer weeks arrive. */
const compared = weeks.filter((w) => w.date <= "2026-12-31");

test("every chapter is a real weekly close, in order", () => {
  const dates = CHAPTERS.map((c) => c.date);
  assert.deepEqual(dates, [...dates].sort());
  for (const date of dates) assert.ok(weeks.some((w) => w.date === date), date);
});

test("every percentage in a story is a published yield or a Fed number", () => {
  const FED = ["0.25%", "5.6%", "3.4%"]; // the target range, and the June 2023 forecast
  const sources = {
    "Pre-crisis inversion": [["2006-11-24", "2Y"], ["2006-11-24", "10Y"]],
    "Lehman week": [["2008-09-12", "3M"], ["2008-09-17", "3M"]],
    "Steepest curve": [["2011-02-04", "10Y"], ["2011-02-04", "2Y"]],
    "Covid crash": [["2020-02-14", "3M"], ["2020-03-20", "3M"]],
    "Rate shock": [["2022-11-04", "2Y"], ["2021-11-05", "2Y"]],
    "Deepest inversion": [["2023-06-30", "2Y"], ["2023-06-30", "10Y"]],
  };
  for (const { name, story } of CHAPTERS) {
    const yields = percentages(story).filter((text) => !FED.includes(text));
    assert.deepEqual(yields, sources[name].map(([date, tenor]) => paid(date, tenor)), name);
  }
});

test("the older yields on the drawing are the published ones", () => {
  for (const { earlier } of CHAPTERS) {
    if (earlier) assert.equal(`${earlier.value.toFixed(2)}%`, paid(earlier.date, earlier.tenor), earlier.label);
    if (earlier) assert.ok(earlier.label.startsWith(paid(earlier.date, earlier.tenor)), earlier.label);
  }
});

test("the pre-crisis week had the lowest gap before the recession", () => {
  const before = compared.filter((w) => w.date < "2007-12-01").sort((a, b) => gap(a) - gap(b));
  assert.equal(before[0].date, chapter("Pre-crisis inversion").date);
  assert.ok(gap(before[0]) < 0);
});

test("the steepest and the deepest week really are", () => {
  const sorted = [...compared].sort((a, b) => gap(a) - gap(b));
  assert.equal(sorted.at(-1).date, chapter("Steepest curve").date);
  assert.equal(sorted[0].date, chapter("Deepest inversion").date);
  assert.ok(gap(sorted[0]) <= -100, "the title says two years beat ten by a point");
});

test("the rate shock was the biggest 52-week rise of the 2-year in weekly closes", () => {
  const rises = compared.slice(52).map((w, i) => ({ date: w.date, from: compared[i].date, rise: w.yields["2Y"] - compared[i].yields["2Y"] }));
  const biggest = rises.sort((a, b) => b.rise - a.rise)[0];
  assert.equal(biggest.date, chapter("Rate shock").date);
  assert.equal(biggest.from, chapter("Rate shock").earlier.date);
  assert.ok(biggest.rise > 4, "the title says four points");
});

test("the last chapter is written from the data", () => {
  const latest = latestChapter(weeks, { low: 4, high: 4.25 }), { date } = weeks.at(-1);
  assert.equal(latest.date, date);
  assert.deepEqual(percentages(latest.story).slice(0, 2), [paid(date, "2Y"), paid(date, "10Y")]);
  assert.ok(latest.story.includes("4.00% to 4.25%"));

  // Made-up weeks, to see every wording
  const week = (two, ten) => ({ date: "2030-01-04", yields: { "2Y": two, "10Y": ten }, slopes: { "2s10s": Math.round((ten - two) * 100) } });
  const title = (two, ten) => latestChapter([week(3, 4), week(two, ten)], { low: 1, high: 2 }).title;
  assert.equal(title(3, 4.5), "Ten years pay far more than two");
  assert.equal(title(3, 3.4), "Ten years pay more than two");
  assert.equal(title(3, 3.1), "Ten years pay a little more than two");
  assert.equal(title(3, 3), "Two and ten years pay the same");
  assert.equal(title(3.1, 3), "Two years pay a little more than ten");
  assert.equal(title(5, 3), "Two years pay far more than ten");
  assert.ok(latestChapter([week(3, 4), week(3, 3.5)], { low: 1, high: 2 }).story.includes("wider in 50% of the weeks"));
});

test("the texts are short and plain", () => {
  for (const { title, story } of [...CHAPTERS, latestChapter(weeks, { low: 4, high: 4.25 })]) {
    assert.ok(title.split(" ").length <= 9, title);
    assert.ok(story.split(/\s+/).length <= 48, story);
    assert.doesNotMatch(title + story, /[\u2013\u2014\u2190-\u21ff]/, title); // no dashes used as commas, no arrows
  }
});
