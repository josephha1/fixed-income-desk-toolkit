// Shapes and wording for the Your money page. The math is in analytics/savings.py.

/** One maturity, held to the end. Money is in dollars and yields are in percent. */
export type Held = {
  tenor: string; years: number; yield: number; bill: boolean; total: number; interest: number;
  inflation: number; inflation_from: string | null; real_total: number;
  duration: number; one_year: number; sale_now: number;
};
export type MoneyResult = Held & {
  amount: number; shift: number; reinvest: boolean; date: string; real_amount: number;
  schedule: [years: number, date: string, interest: number, soFar: number][];
  /** Years since the purchase, then what you have and how much of it is paid out: with yields unmoved, then moved. */
  path: [after: number, still: number, stillPaid: number, moved: number, movedPaid: number][];
  even_after: number | null;
  last_year: { from: string; to: string; bought_at: number; sold_at: number; collected: number; price: number; total: number } | null;
  compare: Held[];
};

/** "$1,504.00", and no cents from $100,000 up. */
export function cash(value: number): string {
  const digits = Math.abs(value) >= 99_999.5 ? 0 : 2;
  return `${value < -0.004 ? "−" : ""}$${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** Whole dollars, for amounts that are round anyway. */
export const round = (value: number) => `$${Math.round(value).toLocaleString("en-US")}`;

const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? "" : "s"}`;

/** 100 is "1 point" and 25 is "0.25 points", whichever way yields move. */
export const points = (bp: number) => { const n = Number((Math.abs(bp) / 100).toFixed(2)); return `${n} point${n === 1 ? "" : "s"}`; };
/** "10Y" is "10 years". */
export const span = (tenor: string) => count(parseInt(tenor), tenor.endsWith("M") ? "month" : "year");
/** "10Y" is "10-year", to put in front of a word. */
export const length = (tenor: string) => `${parseInt(tenor)}-${tenor.endsWith("M") ? "month" : "year"}`;
export const kind = (years: number) => (years <= 1 ? "bill" : years <= 10 ? "note" : "bond");

/** "2 years and 6 months", or days for the shortest bills. */
export function wait(after: number, years = 30): string {
  if (after === 0) return "the day you buy";
  if (years < 1) return count(Math.round(after * 365), "day");
  const months = Math.round(after * 12), whole = Math.floor(months / 12), rest = months % 12;
  return [whole && count(whole, "year"), rest && count(rest, "month")].filter(Boolean).join(" and ") || "a few days";
}

/** The date this many years after `start`. */
export function dateAfter(start: string, after: number): string {
  const day = new Date(`${start}T00:00:00Z`);
  if (after * 12 % 1 < 1e-6 || after * 12 % 1 > 1 - 1e-6) day.setUTCMonth(day.getUTCMonth() + Math.round(after * 12));
  else day.setUTCDate(day.getUTCDate() + Math.round(after * 365.25));
  return day.toISOString().slice(0, 10);
}
