// Run with: npm run test:home
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { places, river } from "../lib/river.ts";

const { weeks } = JSON.parse(readFileSync(new URL("../data/history.json", import.meta.url), "utf8"));
const curves = weeks.map((w) => ({ date: w.date, values: Object.values(w.yields) })); // shortest maturity first

/** Fails if the line comes within 5% of the page's width of a tool, or if two tools touch. */
function clear(values, count, name) {
  const { rows, spots } = places(values, count), across = river(values);
  assert.equal(spots.length, count, name);
  spots.forEach(({ row, from, to }, i) => {
    assert.ok(row < rows && from >= 0 && to <= 100.001 && to - from > 24.9, `${name}: tool ${i} from ${from} to ${to}`);
    for (let step = 0; step <= 200; step++) {
      const x = across(((row + step / 200) / rows) * 100);
      assert.ok(x < from - 5 || x > to + 5, `${name}: the line at ${x} meets tool ${i}, ${from} to ${to}`);
    }
    for (const other of spots.slice(i + 1)) if (other.row === row) assert.ok(other.from > to || other.to < from, `${name}: tools overlap`);
  });
  return rows;
}

test("the line passes through every published yield", () => {
  for (const { date, values } of curves) {
    const low = Math.min(...values), high = Math.max(...values), across = river(values);
    values.forEach((v, i) => assert.ok(Math.abs(across((i / (values.length - 1)) * 100) - ((v - low) / (high - low || 1)) * 100) < 1e-6, date));
  }
});

test("the line never runs behind a tool, on every weekly curve since 2006", () => {
  const rows = curves.map(({ date, values }) => clear(values, 14, date));
  assert.ok(Math.max(...rows) <= 9, `the map can grow to ${Math.max(...rows)} rows`);
});

test("odd curves and other numbers of tools work too", () => {
  for (const count of [1, 2, 7, 13, 15, 20]) for (const values of [[4, 4], [4, 4, 4, 4], [1, 9, 1, 9, 1, 9, 1, 9], [9, 5, 1], [1, 5, 9]]) clear(values, count, `${count} tools on ${values}`);
});
