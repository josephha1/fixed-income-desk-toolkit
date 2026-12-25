// Run with: npm run test:home
// Tries the sentence rules of the home page on real days, months and curves of the past, and checks every claim
// against the numbers again by a second route.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { companyStory, inflationStory, longDate, monthOf, moveStory, newsStory, rangeStory } from "../lib/stories.ts";

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const [names, ...rows] = read("public/daily.csv").trim().split(/\r?\n/).map((line) => line.split(","));
/** Every trading day since 2006: { date, "2Y": 4.85, ... }. An empty cell is null. */
const days = rows.map((row) => Object.fromEntries(names.map((name, i) => [name, name === "date" ? row[i] : row[i] ? Number(row[i]) : null])));
const pct = (value) => `${value.toFixed(2)}%`;
const direction = { rose: 1, fell: -1, held: 0, up: 1, down: -1 };

/** What must hold for every story, whatever the numbers are. */
function sound({ title, text }, day) {
  const both = `${title} ${text}`;
  assert.doesNotMatch(both, /undefined|null|NaN|Infinity|  |−|(^|[ (])-/, `${day}: ${both}`); // no gaps, no minus signs
  assert.match(title, /^[A-Z][^.]*(\d\.\d\d%[^.]*)?$/, `${day}: ${title}`); // a title is not a sentence
  assert.ok(title.length <= 60, `${day}: ${title}`);
  assert.match(text, /^[A-Z].*[^.]\.$/, `${day}: ${text}`);
}

test("the 10-year against its past year, on every trading day since 2007", () => {
  const seen = new Set(), numbers = days.filter((d) => d["10Y"] != null);
  for (let i = 260; i < numbers.length; i++) {
    const { date, "10Y": now } = numbers[i], year = numbers.slice(i - 260, i + 1).map((d) => d["10Y"]).sort((a, b) => a - b);
    const low = year[0], high = year[260], story = rangeStory({ now, low, high });
    sound(story, date);
    const claim = story.title.replace("The 10-year rate is ", ""), third = (high - low) / 3, tenth = (high - low) / 10;
    seen.add(claim);
    const holds = {
      "at a one-year high": year.every((v) => v <= now), "at a one-year low": year.every((v) => v >= now),
      "near its one-year high": now < high && high - now < tenth + 1e-9, "near its one-year low": now > low && now - low < tenth + 1e-9,
      "high for the year": high - now < third + 1e-9, "low for the year": now - low < third + 1e-9,
      "mid-range for the year": now - low > third - 1e-9 && high - now > third - 1e-9,
    }[claim];
    assert.equal(holds, true, `${date}: ${claim}, ${now} between ${low} and ${high}`);
    assert.deepEqual(story.text.match(/\d+\.\d\d%/g), [now, low, high].map(pct));
  }
  assert.equal(seen.size, 7); // 20 years of data try every rule
});

test("short and long rates, on every quarterly move that Python named since 2006", () => {
  const { weeks } = JSON.parse(read("data/history.json")), { latest, comparisons } = JSON.parse(read("data/treasury.json"));
  const back = (value, bp) => Math.round(value * 100 - bp) / 100;
  const moves = [
    ...weeks.flatMap((week, i) => (week.quarter_move ? [{ from: weeks[Math.max(0, i - 13)].date, to: week.date, now: week.yields, move: week.quarter_move }] : [])),
    ...comparisons.map((c) => ({ from: c.curve.date, to: latest.date, now: latest.yields, move: c.move })), // today's page uses one of these
  ];
  assert.ok(moves.length > 1000);
  const seen = new Set();
  for (const { from, to, now, move } of moves) {
    const short = [back(now["2Y"], move.short_bp), now["2Y"]], long = [back(now["10Y"], move.long_bp), now["10Y"]];
    const story = moveStory({ from, to, short, long, name: move.name }), at = `${to}: ${story.title}, ${JSON.stringify(move)}`;
    sound(story, to);
    const [s, l] = [move.short_bp, move.long_bp];
    const split = story.title.match(/^Short rates (rose|fell|held), long rates (rose|fell|held)$/);
    const led = story.title.match(/^(Short|Long) rates led the way (up|down)$/);
    const both = story.title.match(/^Short and long rates (rose|fell) together$/);
    if (split) assert.deepEqual([Math.sign(s), Math.sign(l)], [direction[split[1]], direction[split[2]]], at);
    else if (led) {
      assert.deepEqual([Math.sign(s), Math.sign(l)], [direction[led[2]], direction[led[2]]], at);
      assert.equal(led[1] === "Short", Math.abs(s) > Math.abs(l), at);
    } else if (both) {
      assert.deepEqual([Math.sign(s), Math.sign(l)], [direction[both[1]], direction[both[1]]], at);
      assert.ok(Math.abs(s - l) < 3, at);
    } else {
      assert.equal(story.title, "Short and long rates barely moved", at);
      assert.ok(Math.abs(s) < 5 && Math.abs(l) < 5, at);
    }
    // The name on the desk fits the same numbers
    if (/steepener/.test(story.text)) assert.ok(l > s, at);
    if (/flattener/.test(story.text)) assert.ok(l < s, at);
    if (/ a bear| up\.$/.test(story.text)) assert.ok(s + l > 0, at);
    if (/ a bull| down\.$/.test(story.text)) assert.ok(s + l < 0, at);
    assert.ok(story.text.endsWith(move.name === "Little changed" ? "call little changed." : `call a ${move.name.toLowerCase()}.`), at);
    assert.deepEqual(story.text.match(/\d+\.\d\d%/g), [short, long].flatMap(([a, b]) => (a === b ? [b] : [a, b])).map(pct), at);
    assert.ok(story.text.includes(longDate(to)) && story.text.includes(longDate(from, false)), at);
    seen.add(move.name);
  }
  for (const name of ["Little changed", "Parallel shift up", "Parallel shift down", "Bear steepener", "Bear flattener", "Bull steepener", "Bull flattener"]) assert.ok(seen.has(name), name);
});

test("breakeven inflation, on every trading day since 2006", () => {
  const both = days.filter((d) => d["10Y"] != null && d["10Y real"] != null), signs = new Set();
  assert.ok(both.length > 5000);
  for (const { date, "10Y": ordinary, "10Y real": real } of both) {
    const breakeven = Math.round((ordinary - real) * 100) / 100, story = inflationStory({ ordinary, real, breakeven });
    sound(story, date);
    const extra = story.text.match(/inflation (?:(plus|minus) (\d+\.\d\d)%|and nothing more)/);
    assert.equal(extra[1] ? Number(extra[2]) * (extra[1] === "plus" ? 1 : -1) : 0, real, `${date}: ${story.text}`);
    signs.add(Math.sign(real));
    if (breakeven > 0) assert.ok(story.title.includes(pct(breakeven)) && story.text.endsWith(`rise about ${pct(breakeven)} a year.`), date);
  }
  assert.ok(signs.has(1) && signs.has(-1)); // real yields have been below zero too
  // Two cases that a severe slump could bring
  assert.deepEqual(inflationStory({ ordinary: 1, real: 1.2, breakeven: -0.2 }), {
    title: "Bonds are priced for falling prices",
    text: "An ordinary 10-year Treasury pays 1.00% a year and an inflation-protected one pays inflation plus 1.20%, so the two earn the same if prices fall about 0.20% a year.",
  });
  assert.equal(inflationStory({ ordinary: 1, real: 1, breakeven: 0 }).title, "Bonds are priced for no inflation");
});

test("the corporate gap, on every month since 1975", () => {
  const { premium } = JSON.parse(read("data/markets.json")), seen = new Set();
  for (let i = 24; i < premium.length; i++) {
    const past = premium.slice(0, i + 1), { date: month, spread } = premium[i], since = premium[0].date;
    const larger = past.filter((m) => m.spread > spread).length, wider = larger / past.length;
    const story = companyStory({ month, spread, wider, since });
    sound(story, month);
    const word = story.title.match(/^Companies pay (little|a lot|the usual) extra to borrow$/)[1];
    seen.add(word);
    assert.equal(word, larger * 3 >= past.length * 2 ? "little" : larger * 3 <= past.length ? "a lot" : "the usual", month);
    if (story.text.includes("the widest gap since")) assert.equal(larger, 0, month);
    else {
      const [, edge, share] = story.text.match(/wider in (fewer than |more than )?(\d+)% of months since/);
      if (edge === "fewer than ") assert.ok(larger > 0 && larger * 100 < past.length, month);
      else if (edge) assert.ok(larger * 100 > past.length * 99, month);
      else assert.ok(share >= 1 && share <= 99 && Math.abs(share - (100 * larger) / past.length) <= 0.5 + 1e-9, month);
    }
    assert.ok(story.text.startsWith(`In ${monthOf(month)} `) && Math.abs(Number(story.text.match(/paid (\d+\.\d\d)/)[1]) * 100 - spread) <= 0.5 + 1e-9, story.text);
  }
  assert.equal(seen.size, 3);
});

test("dates are right on a computer in any time zone", () => {
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  for (const zone of ["UTC", "America/Los_Angeles", "Pacific/Auckland"]) {
    process.env.TZ = zone;
    for (const { date } of days.slice(-400)) {
      const [year, month, day] = date.split("-").map(Number);
      assert.equal(longDate(date), `${MONTHS[month - 1]} ${day}, ${year}`, zone);
      assert.equal(monthOf(date), `${MONTHS[month - 1]} ${year}`, zone);
    }
  }
});

test("a headline is repeated word for word, with its office and day", () => {
  const { items } = JSON.parse(read("data/news.json"));
  for (const { title } of items) assert.equal(newsStory({ title, source: "US Treasury", date: "2026-12-23" }).title, title);
  assert.equal(newsStory({ title: "A", source: "Federal Reserve", date: "2026-12-21" }).text, "Published by the Federal Reserve on December 21, 2026.");
  assert.equal(newsStory({ title: "A", source: "Federal Reserve", date: null }).text, "Published by the Federal Reserve.");
});
