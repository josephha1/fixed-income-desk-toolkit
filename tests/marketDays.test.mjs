// Run with: npm run test:site
import assert from "node:assert/strict";
import { test } from "node:test";
import { bondDayBefore, bondsOpen, stockHolidays, stocksOpen } from "../lib/marketDays.ts";

test("the exchange's holidays match the lists that the New York Stock Exchange published", () => {
  // https://ir.theice.com/press/news-details/2026/NYSE-Group-Announces-2027-2028-and-2029-Holiday-and-Early-Closings-Calendar/default.aspx
  const lists = {
    2027: "01-01 01-18 02-15 03-26 05-31 06-18 07-05 09-06 11-25 12-24",
    2028: "01-17 02-21 04-14 05-29 06-19 07-04 09-04 11-23 12-25",
    2029: "01-01 01-15 02-19 03-30 05-28 06-19 07-04 09-03 11-22 12-25",
  };
  for (const [year, days] of Object.entries(lists)) assert.deepEqual(stockHolidays(Number(year)), days.split(" ").map((d) => `${year}-${d}`));
  assert.ok(stocksOpen("2027-12-31")); // January 1, 2028 is a Saturday, and the exchange does not close for it
});

test("bonds also rest on Columbus Day and Veterans Day", () => {
  // https://www.sifma.org/resources/guides-playbooks/holiday-schedule, the full closes of 2026
  for (const day of "01-01 01-19 02-16 05-25 06-19 07-03 09-07 10-12 11-11 11-26 12-25".split(" ")) assert.ok(!bondsOpen(`2026-${day}`), day);
  assert.ok(stocksOpen("2026-10-12") && stocksOpen("2026-11-11"));
  assert.equal(bondDayBefore("2026-12-28"), "2026-12-24");
  assert.equal(bondDayBefore("2026-10-13"), "2026-10-09");
});
