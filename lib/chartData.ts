// Runs only while the site is built. It works out the day of every number, and picks the few candles that the wall of
// small charts and the lesson need, so that visitors do not have to download thirteen full files.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import markets from "@/data/markets.json";
import { loadCandles, type LineId } from "./candles";
import { LINES } from "./chartLines";
import { daysBetween, type Calendar, type Candle, toCandles } from "./chartMath";

/** The columns of public/daily.csv that a line needs. A day counts only when all of them have a number. */
const COLUMNS: Partial<Record<LineId, string[]>> = {
  "3m": ["3M"], "2y": ["2Y"], "5y": ["5Y"], "10y": ["10Y"], "30y": ["30Y"], "2s10s": ["2Y", "10Y"], "5s30s": ["5Y", "30Y"],
  sofr: ["SOFR"], real10y: ["10Y real"], breakeven10y: ["10Y", "10Y real"],
};
const STRIP = 36; // months on the wall of small charts

/** A line on the wall: its last three years, its newest number and its candle for this year. */
export type Strip = { id: LineId; months: number; candles: [start: string, open: number, high: number, low: number, close: number][]; date: string; year: Candle };
export type DeskData = { calendars: Calendar[]; calendarOf: Record<string, number>; spread: number[]; strips: Strip[]; lesson: { rose: Candle; fell: Candle } };

export async function deskData(): Promise<DeskData> {
  const [header, ...lines] = readFileSync(join(process.cwd(), "public/daily.csv"), "utf8").trim().split("\n").map((line) => line.split(","));
  const daysOf = (id: LineId): string[] => {
    if (id === "spread") return markets.premium.map((row) => row.date);
    if (id === "distress-ig" || id === "distress-hy") return markets.distress.map((row) => row.date);
    const wanted = COLUMNS[id]!.map((name) => header.indexOf(name));
    return lines.filter((cells) => wanted.every((i) => cells[i])).map((cells) => cells[0]);
  };

  // Most lines share the Treasury's days, or the end of them, so each list of days is kept once.
  const calendars: Calendar[] = [], ends: string[] = [], calendarOf: Record<string, number> = {};
  for (const { id } of LINES.toSorted((a, b) => daysOf(b.id).length - daysOf(a.id).length)) {
    const days = daysOf(id), end = days[days.length - 1];
    const gaps = days.slice(1).map((day, i) => daysBetween(days[i], day).toString(36)).join("");
    const known = calendars.findIndex((calendar, i) => ends[i] === end && calendar.gaps.endsWith(gaps));
    calendarOf[id] = known >= 0 ? known : calendars.push({ first: days[0], gaps }) - 1;
    if (known < 0) ends.push(end);
  }

  const files = await Promise.all(LINES.map(({ id }) => loadCandles(id)));
  const strips = files.map(({ id, periods }): Strip => {
    const months = periods.month ? 1 : 3, rows = (periods.month ?? periods.quarter)!.slice(-STRIP / months);
    const year = toCandles(periods.year!).at(-1)!;
    return { id: id as LineId, months, candles: rows.map(([start, , ...prices]) => [start, prices[0], prices[1], prices[2], prices[3]]), date: year.end, year };
  });

  // The lesson uses the newest finished weeks in which every part of the candle can be seen.
  const weeks = toCandles(files[LINES.findIndex((line) => line.id === "10y")].periods.week!).slice(0, -1);
  const clear = (up: boolean) => weeks.findLast(({ open, high, low, close }) =>
    (up ? close - open : open - close) > 0.055 && high - Math.max(open, close) > 0.015 && Math.min(open, close) - low > 0.015)!;
  return { calendars, calendarOf, spread: markets.premium.map((row) => row.spread), strips, lesson: { rose: clear(true), fell: clear(false) } };
}
