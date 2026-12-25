export type Tenor = { label: string; years: number };
export type Yields = Record<string, number | undefined>;
export type Move = { name: string; short_bp: number; long_bp: number; slope_bp: number };
/** `real` and `breakeven` cover the five maturities that also come protected from inflation. */
export type Curve = { date: string; yields: Yields; slopes: Record<string, number | null>; real?: Yields; breakeven?: Yields };
export type Week = Curve & { quarter_move: Move | null };
/** One maturity between two dates: its first, highest, lowest and last daily yield. */
export type YieldRange = { open: number; high: number; low: number; close: number };
export type Comparison = { label: string; curve: Curve; move: Move | null; candles: Record<string, YieldRange | null> };
/** data/forwards.json, written by analytics/forward_history.py. A row is first day, last day, open, high, low, close. */
export type Forwards = {
  start: number; length: number;
  periods: Record<"quarter" | "year", [string, string, number, number, number, number][]>;
  record: { months: number; from: string; average_miss: number; too_high: number; close: number; years: { date: string; asked: string; said: number; came: number }[] };
};
