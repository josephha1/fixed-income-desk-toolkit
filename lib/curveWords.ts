// Plain words for the numbers on the rates page and in the curve lab.
import type { DayCurve } from "./market";
import type { Comparison, Curve, YieldRange } from "./types";

/** "10Y" becomes "10-year", "1M" becomes "1-month". */
export const inWords = (tenor: string) => tenor.replace("M", "-month").replace("Y", "-year");

/** "5 years", "1 year" */
export const yearsOf = (n: number) => `${n} ${n === 1 ? "year" : "years"}`;

/** Counts which way the candles went: "In a year, all 13 yields rose." `time` can replace "In a year". */
export function headline({ label, candles }: Comparison, time = `In ${label.replace("1 ", "a ")}`): string {
  const moves = Object.values(candles).flatMap((c) => (c ? [Math.sign(c.close - c.open)] : []));
  const rose = moves.filter((m) => m > 0).length, fell = moves.filter((m) => m < 0).length;
  const [count, verb] = rose >= fell ? [rose, "rose"] : [fell, "fell"];
  if (!count) return `${time}, no yield moved.`;
  return `${time}, ${count === moves.length ? "all" : `${count} of`} ${moves.length} yields ${verb}.`;
}

/** The month a number of years after a date: "Dec 2031". */
export function yearsLater(iso: string, years: number): string {
  return new Date(`${Number(iso.slice(0, 4)) + years}-${iso.slice(5, 7)}-01T00:00:00Z`)
    .toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

/** A percentage with a true minus sign: "−1.19%". */
export const percent = (value: number, digits = 2) => `${value.toFixed(digits).replace("-", "−")}%`;

type Saved = { latest: Curve; comparisons: Comparison[] };

/**
 * The site looks for a newer close while someone reads. This adds it to the numbers saved with the page: every candle
 * then closes at the new yield, and its high or low stretches to it if it must. A true high needs every day in between,
 * so this only works when exactly one day is new. Otherwise the saved numbers stay as they are.
 */
export function withNewest(saved: Saved, now: DayCurve, before: DayCurve): Saved {
  if (now.date <= saved.latest.date || before.date !== saved.latest.date) return saved;
  const slope = (short: string, long: string) =>
    (now.yields[short] == null || now.yields[long] == null ? null : Math.round((now.yields[long] - now.yields[short]) * 100));
  const latest: Curve = {
    date: now.date, yields: now.yields, real: now.real,
    slopes: { "2s10s": slope("2Y", "10Y"), "5s30s": slope("5Y", "30Y") },
    breakeven: Object.fromEntries(Object.entries(now.real).map(([tenor, real]) => [tenor, Number((now.yields[tenor] - real).toFixed(2))])),
  };
  const comparisons = saved.comparisons.map((base): Comparison => {
    const day = base.label === "1 day"; // a day ago is now the last close that was saved
    const candles = Object.fromEntries(Object.entries(base.candles).map(([tenor, range]): [string, YieldRange | null] => {
      const close = now.yields[tenor], open = day ? saved.latest.yields[tenor] : range?.open;
      if (close == null || open == null || !range) return [tenor, null];
      const known = day ? [open, close] : [range.high, range.low, close];
      return [tenor, { open, high: Math.max(...known), low: Math.min(...known), close }];
    }));
    return { label: base.label, curve: day ? saved.latest : base.curve, move: null, candles }; // Python names the moves, so this one has no name yet
  });
  return { latest, comparisons };
}
