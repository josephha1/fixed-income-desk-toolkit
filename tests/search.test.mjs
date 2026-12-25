// Run with: npm run test:site
import assert from "node:assert/strict";
import { test } from "node:test";
import { find } from "../lib/find.ts";

const entry = (name, note = "", words = "") => ({ kind: "Page", name, note, href: `/${name}`, words });
const entries = [
  entry("Rates", "The Treasury curve today", "yield curve treasury"), entry("SOFR", "What cash costs overnight"),
  entry("Sources and uses", "Make both sides of a deal match"), entry("Bond lab", "Price any bond", "duration convexity"),
  entry("10Y Treasury", "Dec 24, 2026"),
];
const names = (query) => find(query, entries).map((e) => e.name);

test("a typing slip only counts when nothing fits as it was typed", () => {
  assert.deepEqual(names("sofr"), ["SOFR"]); // "sour" is one letter away from it
  assert.deepEqual(names("tresury"), ["10Y Treasury", "Rates"]);
});

test("a match in the name comes first, and every word has to fit", () => {
  assert.deepEqual(names("treasury"), ["10Y Treasury", "Rates"]);
  assert.deepEqual(names("bond duration"), ["Bond lab"]);
  assert.deepEqual(names("bond sofr"), []);
});

test("the ways to write a maturity find the same thing", () => {
  for (const query of ["10y", "10-year", "what is the 10 year"]) assert.equal(names(query)[0], "10Y Treasury", query);
});
