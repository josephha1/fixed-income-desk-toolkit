// Candles, as written by scripts/update_data.py. The rules for building one are in analytics/candles.py.
import { formatBp, formatDate, formatYield } from "./format";

/** The first day and last day, then open, high, low and close. Weeks and months also list every number inside. */
export type Row = [start: string, end: string, open: number, high: number, low: number, close: number, inside?: number[]];
export type Period = "week" | "month" | "quarter" | "year";
export type Unit = "percent" | "bp" | "index";
export type CandleFile = { id: string; title: string; unit: Unit; source: string; periods: Partial<Record<Period, Row[]>> };

/** One candle on a chart. `name` heads the reading, for example "Week to Dec 24, 2026". */
export type Candle = { id: string; name: string; open: number; high: number; low: number; close: number };

// Each file is loaded only when it is asked for.
const FILES = {
  "3m": () => import("@/data/candles/3m.json"),
  "2y": () => import("@/data/candles/2y.json"),
  "5y": () => import("@/data/candles/5y.json"),
  "10y": () => import("@/data/candles/10y.json"),
  "30y": () => import("@/data/candles/30y.json"),
  "2s10s": () => import("@/data/candles/2s10s.json"),
  "5s30s": () => import("@/data/candles/5s30s.json"),
  sofr: () => import("@/data/candles/sofr.json"),
  real10y: () => import("@/data/candles/real10y.json"),
  breakeven10y: () => import("@/data/candles/breakeven10y.json"),
  spread: () => import("@/data/candles/spread.json"),
  "distress-ig": () => import("@/data/candles/distress-ig.json"),
  "distress-hy": () => import("@/data/candles/distress-hy.json"),
};
export type LineId = keyof typeof FILES;

export async function loadCandles(id: LineId): Promise<CandleFile> {
  return (await FILES[id]()).default as unknown as CandleFile;
}

export function periodName([start, end]: Row, period: Period): string {
  if (period === "week") return `Week to ${formatDate(end)}`;
  if (period === "month") return new Date(`${start}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  if (period === "quarter") return `Q${Math.floor((Number(start.slice(5, 7)) + 2) / 3)} ${start.slice(0, 4)}`;
  return start.slice(0, 4);
}

export function toCandle(row: Row, period: Period): Candle {
  return { id: row[0], name: periodName(row, period), open: row[2], high: row[3], low: row[4], close: row[5] };
}

export const formatLevel = (value: number, unit: Unit) =>
  unit === "percent" ? formatYield(value) : unit === "bp" ? formatBp(value).replace("+", "") : value.toFixed(2);

/** The change over a candle. Yields change in basis points: 0.01% is 1 bp. */
export function formatChange(from: number, to: number, unit: Unit): string {
  if (unit === "index") return `${to >= from ? "+" : "−"}${Math.abs(to - from).toFixed(2)}`;
  return formatBp(unit === "percent" ? (to - from) * 100 : to - from);
}
