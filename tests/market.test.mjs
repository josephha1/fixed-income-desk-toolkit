// Run with: npm run test:site
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { loadMarket, mondayOf, monthOf, newYorkDay, parseCurves, parseSofr, parseTarget, readMarket, weekCandle } from "../lib/market.ts";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const CURVES = read("./fixtures/treasury-2026-12.xml"), REAL = read("./fixtures/treasury-real-2026-12.xml"); // six real days, Dec 17 to 24, 2026
const SAVED = JSON.parse(read("./fixtures/live-2026-12-24.json")); // what scripts/build_live.py wrote on that evening
const EVENING = Date.parse("2026-12-24T22:00:00Z"); // 5 PM in New York

/* Small feeds in Treasury's and the New York Fed's own format. */
const NAMES = { "1M": "BC_1MONTH", "2M": "BC_2MONTH", "3M": "BC_3MONTH", "6M": "BC_6MONTH", "1Y": "BC_1YEAR", "2Y": "BC_2YEAR", "3Y": "BC_3YEAR", "5Y": "BC_5YEAR", "7Y": "BC_7YEAR", "10Y": "BC_10YEAR", "20Y": "BC_20YEAR", "30Y": "BC_30YEAR" };
const LEVELS = Object.fromEntries(Object.keys(NAMES).map((t, i) => [t, 4 + i / 10]));
const entry = (date, changes = {}) => `<entry><content type="application/xml"><m:properties><d:Id m:type="Edm.Int32">1</d:Id><d:NEW_DATE m:type="Edm.DateTime">${date}T00:00:00</d:NEW_DATE>${
  Object.entries({ ...LEVELS, ...changes }).map(([t, n]) => (n === null ? `<d:${NAMES[t]} m:type="Edm.Double" m:null="true" />` : `<d:${NAMES[t]} m:type="Edm.Double">${n}</d:${NAMES[t]}>`)).join("")}</m:properties></content></entry>`;
const feed = (...entries) => `<?xml version="1.0" encoding="utf-8" standalone="yes" ?><feed xmlns:d="http://a" xmlns:m="http://b" xmlns="http://www.w3.org/2005/Atom">${entries.join("\n")}</feed>`;
const rates = (rows) => JSON.stringify({ refRates: rows });
const sofr = (...days) => rates(days.map(([effectiveDate, percentRate]) => ({ effectiveDate, type: "SOFR", percentRate, revisionIndicator: "" })));
const target = (date, targetRateFrom = 4, targetRateTo = 4.25) => rates([{ effectiveDate: date, type: "EFFR", percentRate: 4.14, targetRateFrom, targetRateTo }]);

/** A pretend internet: Treasury's months by name, then the two answers of the New York Fed. A missing month is an empty page. */
function web({ months = {}, real = {}, loans = sofr(["2026-12-22", 4.17], ["2026-12-23", 4.19]), funds = target("2026-12-23") }) {
  const asked = [];
  const get = async (url) => {
    asked.push(url);
    if (url.includes("/sofr/")) return loans;
    if (url.includes("/effr/")) return funds;
    const month = url.slice(-6), answer = (url.includes("real") ? real : months)[month];
    if (answer instanceof Error) throw answer;
    return answer ?? "";
  };
  return { get, asked };
}
const state = (market, id) => market.sources.find((s) => s.id === id);

test("reads Treasury's own feed", () => {
  const days = parseCurves(CURVES, "2026-12-24");
  assert.deepEqual(days.map((d) => d.date), ["2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"]);
  assert.deepEqual(days.at(-1).yields, SAVED.latest.yields); // the same numbers that analytics/treasury.py saved
  assert.equal(Object.keys(days[0].yields).length, 13);
  assert.ok(!("1.5M" in days[0].yields)); // the feed also has maturities we do not show
});

test("builds the same curves, funding and candles as the Python scripts", async () => {
  const loans = sofr(["2026-12-18", 4.18], ["2026-12-21", 4.17], ["2026-12-22", 4.17], ["2026-12-23", 4.19]);
  const { get } = web({ months: { 202612: CURVES }, real: { 202612: REAL }, loans });
  const market = await loadMarket(SAVED, get, EVENING);
  assert.deepEqual({ ...market, sources: null }, { ...SAVED, sources: null });
  assert.deepEqual(market.sources, ["treasury", "nyfed"].map((id) => ({ id, ok: true, checked: "2026-12-24T22:00:00.000Z" })));
});

test("a newer day moves the curve, the day before and the candle", async () => {
  const later = CURVES.replace("</feed>", entry("2026-12-28", { "10Y": 5.11 }) + "</feed>");
  const market = await loadMarket(SAVED, web({ months: { 202612: later } }).get, Date.parse("2026-12-28T22:00:00Z"));
  assert.equal(market.latest.date, "2026-12-28");
  assert.equal(market.before.date, "2026-12-24");
  assert.deepEqual(market.weeks["10y"], { start: "2026-12-28", end: "2026-12-28", open: 5.04, high: 5.11, low: 5.04, close: 5.11 }); // a new week opens at the last close
  assert.deepEqual(market.latest.real, {}); // no real yields that day, so none are made up
  assert.equal(market.weeks.real10y.end, "2026-12-24");
});

test("early January asks for December too", async () => {
  assert.equal(monthOf("2027-01-04"), "202701");
  assert.equal(monthOf("2027-01-04", 1), "202612");
  const december = feed(entry("2026-12-30"), entry("2026-12-31", { "10Y": 5.0 }));
  // New Year's Day: Treasury has no page for January yet.
  let { get, asked } = web({ months: { 202612: december } });
  let market = await loadMarket(SAVED, get, Date.parse("2027-01-01T20:00:00Z"));
  assert.deepEqual([market.before.date, market.latest.date], ["2026-12-30", "2026-12-31"]);
  assert.ok(asked.some((url) => url.endsWith("202701")) && asked.some((url) => url.endsWith("202612")));
  // The first trading day: one row in January. The day before it, and the candle's open, are in December.
  ({ get, asked } = web({ months: { 202612: december, 202701: feed(entry("2027-01-04", { "10Y": 5.2 })) } }));
  market = await loadMarket(SAVED, get, Date.parse("2027-01-04T22:00:00Z"));
  assert.deepEqual([market.before.date, market.latest.date], ["2026-12-31", "2027-01-04"]);
  assert.deepEqual(market.weeks["10y"], { start: "2027-01-04", end: "2027-01-04", open: 5, high: 5.2, low: 5, close: 5.2 });
  // Later in the month one page is enough.
  ({ get, asked } = web({ months: { 202701: feed(entry("2027-01-08"), entry("2027-01-11"), entry("2027-01-12")) } }));
  market = await loadMarket(SAVED, get, Date.parse("2027-01-12T22:00:00Z"));
  assert.equal(market.latest.date, "2027-01-12");
  assert.ok(!asked.some((url) => url.endsWith("202612")));
});

test("a week that crosses New Year is one candle", () => {
  assert.equal(mondayOf("2027-01-03"), "2026-12-28");
  const points = [["2026-12-24", 5.04], ["2026-12-28", 5.1], ["2026-12-31", 4.9], ["2027-01-01", 5.0]].map(([date, value]) => ({ date, value }));
  assert.deepEqual(weekCandle(points), { start: "2026-12-28", end: "2027-01-01", open: 5.04, high: 5.1, low: 4.9, close: 5 });
  assert.equal(weekCandle(points.slice(1)), null); // the open is unknown without a day from the week before
  assert.equal(weekCandle([]), null);
});

test("a missing maturity is left out, never guessed", () => {
  const [day] = parseCurves(feed(entry("2026-12-28", { "20Y": null, "1M": "" })), "2026-12-28");
  assert.ok(!("20Y" in day.yields) && !("1M" in day.yields));
  assert.equal(day.yields["10Y"], LEVELS["10Y"]);
  const few = Object.fromEntries(Object.keys(NAMES).slice(5).map((t) => [t, null]));
  assert.deepEqual(parseCurves(feed(entry("2026-12-28", few)), "2026-12-28"), []); // five maturities are not a curve
});

test("wrong numbers and dates are refused", async () => {
  for (const wrong of ["504", "-40", "N/A", "Infinity", "5,04"]) assert.deepEqual(parseCurves(feed(entry("2026-12-28", { "10Y": wrong })), "2026-12-28"), [], wrong);
  for (const day of ["2026-12-29", "2026-13-01", "2026-02-30", "soon"]) assert.deepEqual(parseCurves(feed(entry(day)), "2026-12-28"), [], day);
  // In range, but 4.5 points lower in one day.
  const months = { 202612: feed(entry("2026-12-24", SAVED.latest.yields["10Y"]), entry("2026-12-28", { "10Y": 0.5 })) };
  const market = await loadMarket(SAVED, web({ months }).get, Date.parse("2026-12-28T22:00:00Z"));
  assert.equal(market.latest.date, "2026-12-24");
});

test("a source that is empty, broken, silent or old keeps the numbers we have, and says so", async () => {
  const old = feed(entry("2026-12-17"), entry("2026-12-18"));
  for (const page of ["", "<html><title>404 Page not found</title></html>", feed(), old, new Error("timed out")]) {
    const market = await loadMarket(SAVED, web({ months: { 202612: page } }).get, EVENING);
    assert.deepEqual([market.latest, market.before, market.weeks["10y"]], [SAVED.latest, SAVED.before, SAVED.weeks["10y"]]);
    assert.deepEqual(state(market, "treasury"), { id: "treasury", ok: false, checked: null });
    assert.equal(state(market, "nyfed").ok, true); // one failure does not stop the other
  }
  for (const loans of ["", "null", "<html>", "{}", rates([]), sofr(["2026-12-01", 4.1])]) {
    const market = await loadMarket(SAVED, web({ months: { 202612: CURVES }, loans }).get, EVENING);
    assert.deepEqual(market.sofr, SAVED.sofr, loans);
    assert.equal(state(market, "nyfed").ok, false);
    assert.equal(state(market, "treasury").ok, true);
  }
});

test("a later failure remembers when the source last answered", async () => {
  const good = await loadMarket(SAVED, web({ months: { 202612: CURVES } }).get, EVENING);
  const bad = await loadMarket(good, async () => { throw new Error("offline"); }, EVENING + 900_000);
  assert.deepEqual(bad.latest, good.latest);
  assert.deepEqual(state(bad, "treasury"), { id: "treasury", ok: false, checked: "2026-12-24T22:00:00.000Z" });
});

test("reads SOFR and the Fed's target range", () => {
  assert.deepEqual(parseSofr(sofr(["2026-12-23", 4.19], ["2026-12-22", 4.17], ["2026-12-21", "4.17"], ["2026-12-20", 419]), "2026-12-24"),
    [{ date: "2026-12-22", value: 4.17 }, { date: "2026-12-23", value: 4.19 }]);
  assert.deepEqual(parseTarget(target("2026-12-23"), "2026-12-24"), { date: "2026-12-23", low: 4, high: 4.25 });
  for (const [low, high] of [[4.25, 4], [0, 4.25], [null, 4.25]]) assert.equal(parseTarget(target("2026-12-23", low, high), "2026-12-24"), null);
});

test("dates are New York dates", () => {
  assert.equal(newYorkDay(Date.parse("2027-01-01T03:00:00Z")), "2026-12-31"); // still New Year's Eve there
  assert.equal(newYorkDay(Date.parse("2026-07-01T03:59:00Z")), "2026-06-30"); // summer time
});

test("the browser only accepts an answer that makes sense", () => {
  const good = { ...SAVED, sources: SAVED.sources.map((s) => ({ ...s, ok: true, checked: "2026-12-24T22:00:00.000Z" })) };
  assert.deepEqual(readMarket(JSON.parse(JSON.stringify(good)), SAVED, EVENING), good);
  const spoiled = (change) => { const copy = JSON.parse(JSON.stringify(good)); change(copy); return copy; };
  for (const [why, answer] of Object.entries({
    nothing: null, text: "hello", empty: {}, list: [], error: { error: "down" },
    older: spoiled((m) => { m.latest.date = "2026-12-23"; m.before.date = "2026-12-22"; }),
    future: spoiled((m) => { m.latest.date = "2027-12-24"; }),
    "text instead of a number": spoiled((m) => { m.latest.yields["10Y"] = "5.04"; }),
    "no number": spoiled((m) => { m.latest.yields["10Y"] = null; }),
    "too large": spoiled((m) => { m.latest.yields["10Y"] = 504; }),
    "a broken candle": spoiled((m) => { m.weeks["10y"].high = null; }),
    "no SOFR": spoiled((m) => { delete m.sofr; }),
    "a source without a time": spoiled((m) => { m.sources[0].checked = "yesterday"; }),
    "a missing source": spoiled((m) => { m.sources.pop(); }),
  })) assert.equal(readMarket(answer, SAVED, EVENING), null, why);
});
