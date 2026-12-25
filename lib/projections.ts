// The shapes of what analytics/projections.py and scripts/update_projections.py return.
export const FAN_TENORS = ["3M", "2Y", "5Y", "10Y", "30Y"] as const;
export type FanTenor = (typeof FAN_TENORS)[number];
export type Center = "today" | "forward";

export type FutureCurve = { points: { label: string; today: number; future: number }[] };
/** One month ahead. p10 is the yield that 10% of all futures end at or below, and so on. */
export type FanRow = {
  months: number; weeks: number; center: number; implied: number;
  p10: number; p25: number; p50: number; p75: number; p90: number;
};
export type Fan = { tenor: FanTenor; center: Center; pieces: number; rows: FanRow[] };
export type BondReturn = {
  name: string; yield: number; carry: number; roll_down: number; yields: number; spread: number; total: number;
  breakeven: number | null; breakeven_cash: number | null;
};
export type Returns = { bonds: BondReturn[]; cash: number };
/** `record` has a letter for each date in `starts`: i if the yield ended inside the range, a above it, b below it. */
export type Backtest = {
  starts: string[];
  rows: { center: Center; months: number; tests: number; record: string; above: number; below: number; inside: number; separate: number }[];
};

type Pair = [number, number] | null;
export type Sep = {
  url: string; date: string; years: string[];
  variables: { name: string; median: (number | null)[]; central: Pair[]; range: Pair[]; before?: (number | null)[] }[];
  dots: [number, number[]][] | null;
};
/** One real month of a yield: its first and last day, then the numbers its candle is drawn from. */
export type RealMonth = { from: string; to: string; open: number; high: number; low: number; close: number };
/** What Fed officials wrote down for the end of one year: the middle answer, the lowest and the highest. */
export type FedMark = { date: string; median: number; low: number; high: number };
export type Recession = {
  url: string; through: string; spread: number; series: [string, number][]; in_recession: boolean;
  record: { start: string; end: string; first: number; highest: number }[];
};

export const monthYear = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

/** 3 -> "3 months", 12 -> "1 year", 18 -> "18 months" */
export const span = (months: number) =>
  months % 12 ? `${months} months` : `${months / 12} ${months === 12 ? "year" : "years"}`;

/** "10Y" -> "10-year", "3M" -> "3-month" */
export const long = (tenor: string) => tenor.replace("M", "-month").replace("Y", "-year");
