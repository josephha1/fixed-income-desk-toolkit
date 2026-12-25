// The sums behind the credit page: dates on a row of candles, the Fed's range on a day, what a company pays, and ranks.
// It only imports types, so plain Node can run it too. The tests are in tests/credit.test.mjs.
import type { Row } from "./candles";

/** The Fed's target range at the end of a week, in percent. */
export type Range = { date: string; low: number; high: number };
/** One month of the corporate spread and the excess bond premium, in basis points. */
export type Month = { date: string; spread: number; premium: number };

export const monthYear = (iso: string, month: "short" | "long" = "short") =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { month, year: "numeric", timeZone: "UTC" });

const PER_YEAR = { year: 1, quarter: 4, month: 12 };

/** Where a day falls on a row of candles. 0 is the middle of the first candle, and 0.5 is its right edge. */
export function placeOf(day: string, first: string, period: keyof typeof PER_YEAR): number {
  const count = (iso: string) => {
    const [year, month, date] = iso.split("-").map(Number);
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return (year + (month - 1 + date / days) / 12) * PER_YEAR[period];
  };
  return count(day) - Math.floor(count(first)) - 0.5;
}

/** A stretch of candles over which the Fed's range did not change. The ends are in candle widths, as in placeOf. */
export type Step = { from: number; to: number; low: number; high: number };

/** The Fed's range as steps along a row of candles. Weeks have a range of their own. Months are filled week by week. */
export function rangeSteps(rows: Row[], period: "week" | "month", ranges: Range[]): Step[] {
  const steps: Step[] = [];
  const add = (to: number, { low, high }: Range) => {
    const last = steps[steps.length - 1];
    if (last && last.low === low && last.high === high) last.to = to;
    else steps.push({ from: last ? last.to : -0.5, to, low, high });
  };
  if (period === "week") {
    const onDay = new Map(ranges.map((r) => [r.date, r]));
    rows.forEach((row, i) => { const range = onDay.get(row[1]); if (range) add(i + 0.5, range); });
  } else ranges.forEach((range) => add(placeOf(range.date, rows[0][0], "month"), range));
  if (steps.length) steps[steps.length - 1].to = rows.length - 0.5;
  return steps;
}

/** The Fed's range on a day. We only have it for the end of each week, so it is null if it changed during that week. */
export function rangeOn(day: string, ranges: Range[]): Range | null {
  const i = ranges.findIndex((r) => r.date >= day), week = ranges[i], before = ranges[i - 1];
  if (!week) return null;
  return week.date === day || !before || (before.low === week.low && before.high === week.high) ? week : null;
}

/** The gap between two lines on the scale of components/Candles.tsx. */
function lineGap(span: number) {
  const rough = (span || 1) / 5, power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
}

/** components/Candles.tsx takes its scale from the candles alone. This checks that the Fed's whole range fits on it too. */
export function rangeFits(rows: Row[], ranges: Range[]): boolean {
  const channel = ranges.filter((r) => r.date >= rows[0][0] && r.date <= rows[rows.length - 1][1]), tiny = 1e-9;
  const low = Math.min(...rows.map((r) => r[4])), high = Math.max(...rows.map((r) => r[3])), gap = lineGap(high - low);
  return Math.floor(low / gap + tiny) * gap <= Math.min(...channel.map((r) => r.low)) + tiny
    && Math.ceil(high / gap - tiny) * gap >= Math.max(...channel.map((r) => r.high)) - tiny;
}

/** The newest weeks: a year of them, and more until the Fed's whole range fits on the chart. */
export function recentWeeks(weeks: Row[], ranges: Range[]): Row[] {
  for (let count = 52; count < weeks.length; count += 13) if (rangeFits(weeks.slice(-count), ranges)) return weeks.slice(-count);
  return weeks;
}

/** The weeks around a day: a quarter before it, and a quarter or more after it, until the Fed's whole range fits. */
export function weeksAround(weeks: Row[], ranges: Range[], day: string): Row[] {
  const at = weeks.findIndex((r) => day <= r[1]), from = Math.max(0, at - 13);
  for (let after = 14; at + after < weeks.length; after++) if (rangeFits(weeks.slice(from, at + after), ranges)) return weeks.slice(from, at + after);
  return weeks.slice(from);
}

/** Which weeks get a month written under them. A name needs about 76 pixels. */
export function monthTicks(rows: Row[], width: number): Map<number, string> {
  const firsts = rows.flatMap((r, i) => (i && r[1].slice(0, 7) !== rows[i - 1][1].slice(0, 7) ? [i] : []));
  const every = Math.ceil((firsts.length * 76) / width);
  return new Map(firsts.filter((_, n) => n % every === 0).map((i) => [i, monthYear(rows[i][1])]));
}

const twoPlaces = (value: number) => `${value.toFixed(2)}%`;
/** From one rate to another in basis points. Rounded, because 4.25 - 4.19 is 0.05999 to a computer. */
export const bpBetween = (from: number, to: number) => Math.round((to - from) * 100);

/** Ends the sentence "Borrowing cash overnight costs 4.19% a year. That is ..." */
export function placeWords(sofr: number, low: number, high: number): string {
  const range = `the Fed's range of ${twoPlaces(low)} to ${twoPlaces(high)}`, over = bpBetween(high, sofr), under = bpBetween(sofr, low);
  if (over > 0) return `above ${range}`;
  if (under > 0) return `below ${range}`;
  if (over === 0) return `at the very top of ${range}`;
  if (under === 0) return `at the very bottom of ${range}`;
  const across = (sofr - low) / (high - low);
  return `inside ${range}, ${across > 2 / 3 ? "near the top" : across < 1 / 3 ? "near the bottom" : "close to the middle"}`;
}

/** The same place in basis points, for the desk. */
export function placeInBp(sofr: number, low: number, high: number): string {
  const over = bpBetween(high, sofr), under = bpBetween(sofr, low);
  return over > 0 ? `${over} bp over the top` : under > 0 ? `${under} bp under the bottom` : over === 0 ? "exactly at the top" : `${-over} bp under the top`;
}

/**
 * What a company pays: a Treasury yield in percent plus a spread in basis points.
 * It counts in tenths of a basis point, which are whole numbers, so 5.04% plus 108.5 bp is exactly 6.125%.
 */
export function companyCost(amount: number, treasury: number, spread: number) {
  const base = Math.round(treasury * 1000), extra = Math.round(spread * 10);
  const dollars = (tenths: number) => (amount * tenths) / 100_000;
  return { rate: (base + extra) / 1000, extraRate: extra / 1000, interest: dollars(base + extra), base: dollars(base), extra: dollars(extra) };
}
/** 6.125 becomes "6.125%" and 5.04 becomes "5.04%", so that what is added up on the page also adds up to the eye. */
export const exactPercent = (value: number) => `${value.toFixed(3).replace(/0$/, "")}%`;
export const dollars = (value: number) => `$${Math.round(value).toLocaleString("en-US")}`;

/** The average spread in recession months and in all other months. */
export function spreadByTimes(months: Month[], recessions: [string, string][]) {
  const inside = (m: Month) => recessions.some(([from, to]) => m.date >= from && m.date <= to);
  const mean = (list: Month[]) => list.reduce((sum, m) => sum + m.spread, 0) / list.length;
  return { recession: mean(months.filter(inside)), other: mean(months.filter((m) => !inside(m))) };
}

/** A plain reading of the distress index from its rank among all weeks, from 0 to 100. "Usual" is the middle half of them. */
export const strainWords = (rank: number) =>
  rank > 90 ? "Under heavy strain." : rank > 75 ? "Yes, but with more strain than usual." : rank < 25 ? "Yes, and it is calmer than usual." : "Yes, about as well as usual.";

/** Days on which SOFR left its usual path. Every story was checked against the pages in `sources` and against data/candles/sofr.json. */
export type Moment = { day: string; name: string; story: string; sources: [name: string, address: string][] };
export const MOMENTS: Moment[] = [
  {
    day: "2019-09-17", name: "Cash runs short",
    story: "Companies had just pulled cash out of banks and funds to pay taxes, and dealers needed cash to pay for new Treasuries. SOFR went from 2.43% to 5.25% in one day. The New York Fed lent cash into the market, and the next day SOFR was 2.55%.",
    sources: [["Federal Reserve staff note, Feb 27, 2020", "https://www.federalreserve.gov/econres/notes/feds-notes/what-happened-in-money-markets-in-september-2019-20200227.html"]],
  },
  {
    day: "2020-03-16", name: "The pandemic",
    story: "The Fed cut its range twice in two weeks, from 1.50 to 1.75% down to 0.00 to 0.25%. The second cut came on Sunday, March 15. By that Friday overnight cash cost 0.04%, which is almost nothing.",
    sources: [["Fed statement, Mar 15, 2020", "https://www.federalreserve.gov/newsevents/pressreleases/monetary20200315a.htm"]],
  },
  {
    day: "2024-10-01", name: "The end of a quarter",
    story: "Some dealers lend less around the last day of a quarter, when they report the size of their books. SOFR rose to 5.05% on October 1, 2024, about 0.21% above the week before. Three days later it was back at 4.83%.",
    sources: [["New York Fed remarks, Nov 12, 2024", "https://www.newyorkfed.org/newsevents/speeches/2024/per241112"],
      ["Federal Reserve staff note, Jun 6, 2025", "https://www.federalreserve.gov/econres/notes/feds-notes/what-happens-on-quarter-ends-in-the-repo-market-20250606.html"]],
  },
  {
    day: "2025-10-31", name: "Over the top",
    story: "SOFR ended this week at 4.22%, which is 0.22% over the top of the range. No other week since 2018 ended further over it. Spare cash in the banking system was shrinking, and the Fed had just decided to stop reducing its bond holdings from December 1.",
    sources: [["New York Fed remarks, Nov 12, 2025", "https://www.newyorkfed.org/newsevents/speeches/2025/per251112"]],
  },
];

/** The share of all readings at or below this one, from 0 to 100. The same rule as percentile() in analytics/money_and_credit.py. */
export const percentile = (all: number[], value: number) => Math.round((100 * all.filter((v) => v <= value).length) / all.length);

/** Position of the row that scores highest. The first one wins a tie. */
export const most = <T>(rows: T[], score: (row: T) => number) =>
  rows.reduce((best, row, i) => (score(row) > score(rows[best]) ? i : best), 0);
