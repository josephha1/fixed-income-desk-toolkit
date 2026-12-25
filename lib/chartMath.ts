// The sums behind the chart desk. No imports at run time, so tests/charts.test.mjs can read this file directly.
import type { CandleFile, Period, Row, Unit } from "./candles";

export type Candle = { start: string; end: string; open: number; high: number; low: number; close: number };
/** One published number and its day. */
export type Point = { date: string; value: number };
/** The days on which numbers were published: the first one, then the days to the next, one character each. */
export type Calendar = { first: string; gaps: string };

const DAY = 86_400_000;
export const PERIODS: Period[] = ["week", "month", "quarter", "year"];
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** "1" is the next day and "3" is over a weekend. Letters go on from 9, so a month of 31 days is "v". */
export function readCalendar({ first, gaps }: Calendar): string[] {
  let time = Date.parse(first);
  return [first, ...Array.from(gaps, (gap) => new Date(time += parseInt(gap, 36) * DAY).toISOString().slice(0, 10))];
}

export const toCandles = (rows: Row[]): Candle[] =>
  rows.map(([start, end, open, high, low, close]) => ({ start, end, open, high, low, close }));

/** Every number of a line with its day. The shortest candles list the numbers inside them, in order. */
export function readPoints(file: CandleFile, calendar: Calendar, own?: number[]): Point[] {
  const values = own ?? (file.periods.week ?? file.periods.month ?? []).flatMap((row) => row[6] ?? []);
  const days = readCalendar(calendar).slice(-values.length); // a line that starts later shares the end of a calendar
  return values.map((value, i) => ({ date: days[i], value }));
}

/** The position of the first item for which `test` is true. The list must go from false to true. */
function firstWhere<T>(list: T[], test: (item: T) => boolean): number {
  let low = 0, high = list.length;
  while (low < high) { const middle = (low + high) >> 1; if (test(list[middle])) high = middle; else low = middle + 1; }
  return low;
}

/** The candle that holds a day, or the next one when the day fell between two candles. */
export const candleOn = (candles: Candle[], day: string) => Math.min(candles.length - 1, firstWhere(candles, (c) => c.end >= day));

/** Where a day falls on the axis, in candles. 12.5 is the middle of candle 12. */
export function placeOf(candles: Candle[], day: string): number {
  const i = firstWhere(candles, (c) => c.start > day) - 1;
  if (i < 0) return 0;
  const from = Date.parse(candles[i].start), next = candles[i + 1];
  const to = next ? Date.parse(next.start) : Date.parse(candles[i].end) + DAY;
  return i + Math.min(1, (Date.parse(day) - from) / (to - from));
}

/** The other way round: the day at a place on the axis. */
export function dayAt(candles: Candle[], place: number): string {
  const i = Math.max(0, Math.min(candles.length - 1, Math.floor(place))), next = candles[i + 1];
  const from = Date.parse(candles[i].start), to = next ? Date.parse(next.start) : Date.parse(candles[i].end) + DAY;
  return new Date(from + (to - from) * Math.max(0, Math.min(0.999, place - i))).toISOString().slice(0, 10);
}

/** The numbers inside a candle, and the one before it, which is where the candle opens. */
export function inside(points: Point[], candle: Candle): { before: Point | null; numbers: Point[] } {
  const from = firstWhere(points, (p) => p.date >= candle.start), to = firstWhere(points, (p) => p.date > candle.end);
  return { before: points[from - 1] ?? null, numbers: points.slice(from, to) };
}

export type Mark = { date: string; value: number; at: "high" | "low" | "close" };
/** The day on which a candle set its high, low or close. The high or low can be the open, which is the day before. */
export function markOn(points: Point[], candle: Candle, at: Mark["at"]): Mark {
  const { before, numbers } = inside(points, candle), value = candle[at];
  const day = at === "close" ? numbers.at(-1) : numbers.find((p) => p.value === value) ?? before;
  return { date: day?.date ?? candle.end, value, at };
}

/** The mean of the last n closes at each candle. The first n - 1 candles have none. */
export function average(candles: Candle[], n: number): (number | null)[] {
  return candles.map((_, i) => (i < n - 1 ? null : candles.slice(i - n + 1, i + 1).reduce((sum, c) => sum + c.close, 0) / n));
}
/** Two averages for each period: about a quarter and most of a year of weeks, then shorter counts of longer candles. */
export const AVERAGES: Record<Period, [short: number, long: number]> = { week: [10, 40], month: [3, 12], quarter: [4, 12], year: [3, 5] };

/** The change over a move: in basis points for a yield or a slope, in points for an index. Same as move() in Python. */
export function change(from: number, to: number, unit: Unit): number {
  const size = unit === "percent" ? (to - from) * 100 : to - from, digits = unit === "index" ? 100 : 10;
  return Math.round(size * digits) / digits || 0; // "|| 0" turns -0 into 0
}

/** A candle that is still being made. t goes from 0 at the open to 1 at the close, through the numbers inside. */
export function forming(open: number, numbers: number[], t: number) {
  const at = t * numbers.length, whole = Math.min(numbers.length - 1, Math.floor(at)), seen = [open, ...numbers.slice(0, whole)];
  const last = seen[seen.length - 1], close = last + (numbers[whole] - last) * Math.min(1, at - whole);
  return { open, high: Math.max(...seen, close), low: Math.min(...seen, close), close };
}

/** The newest candle that shows every part: a body, and a wick above and below it. The newest one of all if there is none. */
export const clearest = (candles: Candle[]): Candle =>
  candles.findLast(({ open, high, low, close }) => open !== close && high > Math.max(open, close) && low < Math.min(open, close)) ?? candles[candles.length - 1];

/** The name of a published number: its day, or its month when it is the average of a whole month. */
export const dayName = (iso: string, each: "day" | "week" | "month") =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: each === "month" ? undefined : "numeric", year: "numeric", timeZone: "UTC" });

/** A length of time in words. */
export function lasting(days: number): string {
  if (days < 60) return `${days} ${days === 1 ? "day" : "days"}`;
  const months = Math.round(days / 30.44);
  return months < 24 ? `${months} months` : `${(days / 365.25).toFixed(1)} years`;
}

/** How many candles of each kind fit in a year, about. */
export const A_YEAR: Record<Period, number> = { week: 52, month: 12, quarter: 4, year: 1 };

// What analytics/line_facts.py writes to data/line_facts.json for each line.
export type Standing = { since: string; low: [day: string, value: number]; high: [day: string, value: number]; share: number | null; rank: number };
export type Move = [start: string, end: string, size: number];
export type Facts = { newest: [day: string, value: number]; period: Period; year: Standing; all: Standing; usual_move: number; largest_up: Move[]; largest_down: Move[] };
