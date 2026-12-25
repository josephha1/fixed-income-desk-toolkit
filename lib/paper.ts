// The paper desk: what can be traded, how a trade is said in words, and the days it is valued on.
// The money is worked out by analytics/paper.py. The days and the results since 2006 come from data/paper.json.
import { formatYield } from "./format";
import type { DayCurve, Sofr } from "./market";

export type View = "up" | "down";
/** date, yields in the order of `tenors`, and what an overnight loan cost that day in percent a year. */
export type Day = [date: string, yields: (number | null)[], loan: number];
/** `earned` holds one list for each holding time in `months`, with one number for each start, in dollars for each $1 of size. */
export type PaperFile = { tenors: string[]; months: number[]; days: Day[]; starts: string[]; earned: Record<string, (number | null)[][]> };

/** A week: first day, last day, open, high, low, close, then the close in four parts. */
export type TradeWeek = [start: string, end: string, open: number, high: number, low: number, close: number, carry: number, roll: number, moves: number, bend: number];
/** One note in a trade. `face` is below zero when it was sold short. */
export type TradeNote = { tenor: string; coupon: number; face: number; yield: number; profit: number };
export type Trade = {
  from: string; to: string; total: number; change: number;
  level: [first: number, last: number]; // percent for a yield, basis points for a gap
  notes: TradeNote[];
  parts: [carry: number, roll: number, moves: number, bend: number];
  weeks: TradeWeek[];
  best: [day: string, value: number]; worst: [day: string, value: number]; fall: number;
  wait: { carry: number; roll: number; room: number };
};

/* What can be traded. The ids are the keys of RISES in analytics/paper.py. */

type Words = { button: string; bet: string; hope: string; against: string; desk: string; term?: string };
/** `gap` is true when the level is in basis points. `term` is the glossary's word for the trade, if it has one. */
export type Line = { id: string; name: string; short: string; gap?: true; up: Words; down: Words };

const one = (id: string, years: number): Line => ({
  id, name: `The ${years}-year yield`, short: `${years}-year yield`,
  up: { button: "Rises", bet: `the ${years}-year yield would rise`, hope: "rise", against: "fall", desk: `short the ${years}-year`, term: "short-sale" },
  down: { button: "Falls", bet: `the ${years}-year yield would fall`, hope: "fall", against: "rise", desk: `long the ${years}-year` },
});
const gap = (id: string, short: number, long: number): Line => ({
  id, name: `The gap between ${short} and ${long} years`, short: `${short} to ${long} year gap`, gap: true,
  up: { button: "Widens", bet: `the gap between the ${short}-year and ${long}-year yields would widen`, hope: "widen", against: "narrow", desk: `a ${id} steepener`, term: "steepener" },
  down: { button: "Narrows", bet: `the gap between the ${short}-year and ${long}-year yields would narrow`, hope: "narrow", against: "widen", desk: `a ${id} flattener`, term: "flattener" },
});

export const LINES: Line[] = [
  one("2y", 2), one("5y", 5), one("10y", 10), one("30y", 30), gap("2s10s", 2, 10), gap("5s30s", 5, 30),
  {
    id: "2s5s10s", name: "The 5-year against the 2 and 10", short: "5-year against 2 and 10", gap: true,
    up: { button: "Rises", bet: "the 5-year yield would rise against the 2-year and the 10-year", hope: "rise", against: "fall", desk: "a 2s5s10s butterfly, short the middle", term: "butterfly" },
    down: { button: "Falls", bet: "the 5-year yield would fall against the 2-year and the 10-year", hope: "fall", against: "rise", desk: "a 2s5s10s butterfly, long the middle", term: "butterfly" },
  },
];
export const lineOf = (id: string) => LINES.find((line) => line.id === id)!;
export const nameOfNote = (tenor: string) => `${Number.parseInt(tenor)}-year ${Number.parseInt(tenor) > 10 ? "bond" : "note"}`;

/* Days */

/** Loaded once, when the page asks for it. */
export const loadPaper = async () => (await import("@/data/paper.json")).default as unknown as PaperFile;

/** The same day of a later month, as in analytics/savings.py. A month that is too short uses its last day. */
export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split("-").map(Number), count = year * 12 + month - 1 + months;
  const y = Math.floor(count / 12), m = count % 12, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(Math.min(date, last)).padStart(2, "0")}`;
}

/** The saved days, and any newer close that the site has read since. A loan costs what SOFR last was: 365 days of a 360-day rate. */
export function withNewest({ tenors, days }: PaperFile, { latest, before, sofr }: { latest: DayCurve; before: DayCurve; sofr: Sofr }): Day[] {
  const all = [...days];
  for (const { date, yields } of [before, latest]) {
    if (date > all[all.length - 1][0]) all.push([date, tenors.map((tenor) => yields[tenor] ?? null), Number(((sofr.value * 365) / 360).toFixed(4))]);
  }
  return all;
}

/** The place of the last close on or before a day. The first one, if there is none before it. */
export function closeOn(days: Day[], day: string): number {
  let low = 0, high = days.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (days[middle][0] <= day) low = middle; else high = middle - 1;
  }
  return low;
}

/** The closes of a trade that starts on `from` and is held for some months, or for as long as there are closes. */
export function daysOf(days: Day[], from: string, months: number): Day[] {
  const start = closeOn(days, from);
  return days.slice(start, closeOn(days, addMonths(days[start][0], months)) + 1);
}

/* The same trade from every start */

export type StartRecord = { count: number; won: number; middle: number; best: number; worst: number };
/** What the starts that are over have to say. `best` and `worst` are places in the list. */
export function recordOf(results: (number | null)[]): StartRecord {
  const places = results.flatMap((value, i) => (value == null ? [] : [i])).sort((a, b) => results[a]! - results[b]!);
  const half = places.length / 2, middle = (results[places[Math.floor(half)]]! + results[places[Math.ceil(half) - 1]]!) / 2;
  return { count: places.length, won: places.filter((i) => results[i]! > 0).length / places.length, middle, best: places[places.length - 1], worst: places[0] };
}

/* Writing amounts */

/** Where a line stands: "5.04%" or "−3 bp". The middle of a butterfly can stand on half a basis point. */
export function levelOf({ gap }: Line, value: number): string {
  const bp = Number(value.toFixed(1)); // so that a hair below zero is not "−0"
  return gap ? `${bp < 0 ? "−" : ""}${Math.abs(bp)} bp` : formatYield(value);
}

/** For a scale: "$50k", "−$1.2m". */
export function shortDollars(value: number): string {
  const size = Math.abs(value), sign = value < 0 ? "−" : "";
  if (size >= 1e6) return `${sign}$${Number((size / 1e6).toFixed(2))}m`;
  return size >= 1e4 ? `${sign}$${Number((size / 1e3).toFixed(1))}k` : `${sign}$${Math.round(size).toLocaleString("en-US")}`;
}
/** Three figures are as many as a result that is saved in tenths of a dollar can support. */
export const about = (value: number) => (value === 0 ? 0 : Number(value.toPrecision(3)));
