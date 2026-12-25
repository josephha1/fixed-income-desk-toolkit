// Run with: npm run test:site
// The labs: cases kept in a link, the numbers as a file, and the two bridges.
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";

// The site's own files leave out ".ts" when they import each other, so add it here
registerHooks({ resolve: (name, context, next) => next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context) });
const { caseLink, readCase, toCsv } = await import("../lib/share.ts");
const { CASES, bridgeOf, dealRules, planOf, startOf } = await import("../lib/deal.ts");
const { worth, yearAhead } = await import("../lib/bondYear.ts");

const json = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const COMPANIES = json("../data/deals.json"), READY = json("../data/defaults.json");
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} is not ${b}`);

const RULES = { size: { name: "z", min: 0, max: 10, step: 0.5 }, years: { name: "y", min: 1, max: 7, step: 1, whole: true }, kind: { name: "k", options: ["loan", "bond"] }, fast: { name: "f", onOff: true } };
const OPENING = { size: 2, years: 5, kind: "loan", fast: false };
const read = (text) => readCase(RULES, new URLSearchParams(text), OPENING);
const linkOf = (rules, inputs, opening, href = "https://desk.test/deal-lab") => { globalThis.location = { href }; return caseLink(rules, inputs, opening); };

test("a day in a link has to be on the calendar", () => {
  const rules = { start: { name: "d", day: true } }, opening = { start: "2021-11-05" };
  const day = (text) => readCase(rules, new URLSearchParams(text), opening).start;
  assert.equal(day("d=2007-07-06"), "2007-07-06");
  for (const text of ["d=2021-02-30", "d=2021-2-3", "d=1999-01-04", "d=yesterday", "d=", "x=2007-07-06"]) assert.equal(day(text), opening.start, text);
  assert.equal(linkOf(rules, { start: "2007-07-06" }, opening, "https://desk.test/paper-desk"), "https://desk.test/paper-desk?d=2007-07-06");
});

test("a link is read, and anything odd in it is ignored", () => {
  assert.deepEqual(read("z=3.5&y=6&k=bond&f=1"), { size: 3.5, years: 6, kind: "bond", fast: true });
  assert.deepEqual(read(""), OPENING);
  for (const text of ["z=abc", "z=1e9", "z=Infinity", "z=0x10", "z=", "k=house", "f=yes", "size=3"]) assert.deepEqual(read(text), OPENING, text);
  assert.equal(read("z=99").size, 10);
  assert.equal(read("z=-4").size, 0);
  assert.equal(read("y=3.6").years, 4);
});

test("a link holds only what differs, and leaves the rest of the address alone", () => {
  assert.equal(linkOf(RULES, OPENING, OPENING), "https://desk.test/deal-lab");
  assert.equal(linkOf(RULES, { ...OPENING, size: 3.5, fast: true }, OPENING, "https://desk.test/deal-lab?ref=mail#top"), "https://desk.test/deal-lab?ref=mail&z=3.5&f=1#top");
  assert.equal(linkOf(RULES, OPENING, OPENING, "https://desk.test/deal-lab?z=9&ref=mail"), "https://desk.test/deal-lab?ref=mail");
});

test("a copy of the site that keeps its page behind the # can clear and change the case too", () => {
  // Such a copy takes the part from "?" up to "#" out of what it is given, so an old case must not be left behind the #
  assert.equal(linkOf(RULES, OPENING, OPENING, "https://desk.test/#deal-lab?z=9"), "https://desk.test/#deal-lab");
  assert.equal(linkOf(RULES, { ...OPENING, size: 3 }, OPENING, "https://desk.test/#deal-lab?z=9"), "https://desk.test/?z=3#deal-lab");
});

test("every case of every company comes back from its own link", () => {
  const rules = dealRules(COMPANIES.map((c) => c.name)), names = Object.values(rules).map((r) => r.name);
  assert.equal(new Set(names).size, names.length, "two inputs share a short name");
  const first = planOf(COMPANIES, COMPANIES[0].name), start = startOf(COMPANIES);
  for (const { name } of COMPANIES) {
    const plan = planOf(COMPANIES, name);
    for (const one of CASES) {
      const goal = { ...plan, ...one.change(plan), tab: "returns" }, query = new URL(linkOf(rules, goal, start(goal))).searchParams;
      // Read twice, as the page does: first to learn which company it is, then against that company's plan
      assert.deepEqual(readCase(rules, query, start(readCase(rules, query, first))), goal, `${name}, ${one.name}`);
    }
  }
  assert.equal(linkOf(rules, first, start(first)), "https://desk.test/deal-lab", "the opening case needs no query");
});

test("a table is written so that a spreadsheet can read it", () => {
  assert.equal(toCsv([["Name", "Value"], ["A, B", 1.23456], ['Say "hi"', null], [], ["Loss", -0.5]]), 'Name,Value\r\n"A, B",1.2346\r\n"Say ""hi""",\r\n\r\nLoss,-0.5\r\n');
});

test("the deal's bars are the model's own, and they add up in both runs", () => {
  const { plan, stressed, bridge } = READY.deal_lab.result, bars = bridgeOf(plan);
  near(bars.growth, bridge["EBITDA growth"], "growth");
  near(bars.multiple, bridge["Change in multiple"], "price");
  near(bars.debt, bridge["Debt paid down"], "debt");
  near(bars.fees, bridge.Fees, "fees");
  for (const run of [plan, stressed]) near(run.equity + Object.values(bridgeOf(run)).reduce((a, b) => a + b, 0), run.exits.at(-1).equity, "money out");
});

test("the bond's bars start at the price you pay and end at what you have", () => {
  const { flows, dirty, yield: y } = READY.bond_lab.result, year = yearAhead(flows, y, 100);
  near(year.today, dirty, "price today");
  near(year.today + year.time + year.coupons + year.shift, year.end, "value in a year");
  assert.equal(year.coupons, 6.5);
  assert.ok(year.time > 0 && year.shift < 0, "below 100 it climbs with time, and a rise in yields hurts");
  near(yearAhead(flows, y, 0).shift, 0, "no change in yields");
  const zero = yearAhead([[30, 100, 0]], 5, 0);
  near(zero.end / zero.today, 1.025 ** 2, "a bond without coupons earns its yield");
  const short = yearAhead([[0.5, 103, 0]], 5, 300);
  assert.deepEqual([short.repaid, short.price, short.coupons, short.shift], [true, 100, 3, 0]);
  near(worth([[1, 105, 0]], 5), 105 / 1.025 ** 2, "one payment");
});
