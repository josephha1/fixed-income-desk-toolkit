// The shapes of what analytics/projections.py and scripts/update_projections.py return.
export const FAN_TENORS = ["2Y", "5Y", "10Y", "30Y"] as const;
export type FanTenor = (typeof FAN_TENORS)[number];
export type Centre = "today" | "forward";

export type FutureCurve = { points: { label: string; today: number; future: number }[] };
/** Each row: weeks ahead, centre, 10%, 25%, 75%, 90%. */
export type Fan = { rows: [number, number, number, number, number, number][]; weeks_of_history: number };
export type BondReturn = {
  name: string; yield: number; carry: number; roll_down: number; yields: number; spread: number; total: number;
  breakeven: number | null; breakeven_cash: number | null;
};
export type Returns = { bonds: BondReturn[]; cash: number };
export type Backtest = {
  from: string;
  rows: { centre: Centre; months: number; tests: number; above: number; below: number; inside: number; separate: number }[];
};

type Pair = [number, number] | null;
export type Sep = {
  url: string; date: string; years: string[];
  variables: { name: string; median: (number | null)[]; central: Pair[]; range: Pair[]; before?: (number | null)[] }[];
  dots: [number, number[]][] | null;
};
export type Recession = {
  url: string; through: string; spread: number; series: [string, number][]; in_recession: boolean;
  record: { start: string; end: string; first: number; highest: number }[];
};

export const monthYear = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

/** 3 -> "3 months", 12 -> "1 year", 18 -> "18 months" */
export const span = (months: number) =>
  months % 12 ? `${months} months` : `${months / 12} ${months === 12 ? "year" : "years"}`;
