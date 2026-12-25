// The figures that float around the site. Every one is real, and dated by its source.
import saved from "@/data/live.json";
import { formatBp, formatYield } from "./format";
import { LINES, type Market, type WeekCandle } from "./market";

export type Figure = {
  name: string; value: string;
  /** The change since the reading before, in basis points, or null when we do not have one. */
  move: number | null;
  href: string; date: string;
  /** The newest week, for figures that have a candle. Yields are in percent, slopes in basis points. */
  week?: WeekCandle & { unit: "percent" | "bp" };
};

/** The numbers saved in this build. They show at once, and when nothing newer can be fetched. */
export const SAVED = saved.market as Market;
export const { credit, recession, forward } = saved;

/** One line of the curve, such as the 10-year yield or the 2s10s slope. The id is its file in data/candles. */
export function readLine(market: Market, id: string, name: string, href: string, unit: "percent" | "bp" = "percent"): Figure {
  const read = LINES[id], { latest, before, weeks } = market;
  // Treasury can leave a maturity out for a day. Then the figure keeps the last number there is, with that number's date.
  const day = read(latest) == null ? before : latest;
  const value = read(day) ?? null, old = day === latest ? read(before) ?? null : null;
  return {
    name, href, date: day.date,
    value: value == null ? "–" : unit === "bp" ? formatBp(value) : formatYield(value),
    move: value == null || old == null ? null : Math.round((value - old) * (unit === "bp" ? 1 : 100)),
    ...(weeks[id]?.end === day.date && { week: { ...weeks[id], unit } }),
  };
}

export function readSofr({ sofr, weeks }: Market): Figure {
  return {
    name: "SOFR", value: formatYield(sofr.value), href: "/credit", date: sofr.date,
    move: sofr.before == null ? null : Math.round((sofr.value - sofr.before) * 100),
    ...(weeks.sofr?.end === sofr.date && { week: { ...weeks.sofr, unit: "percent" as const } }),
  };
}

export function figuresFrom(market: Market): Figure[] {
  return [
    ...["2Y", "10Y", "30Y", "5Y", "3M"].map((t) => readLine(market, t.toLowerCase(), `${t} Treasury`, "/rates")),
    readLine(market, "2s10s", "2s10s", "/time-machine", "bp"),
    readLine(market, "real10y", "10Y real yield", "/rates"),
    readLine(market, "breakeven10y", "10Y breakeven", "/rates"),
    readSofr(market),
    { name: "Corporate spread", value: `${Math.round(credit.spread)} bp`, move: null, href: "/credit", date: credit.date },
    { name: "Recession odds", value: `${recession.odds.toFixed(0)}%`, move: null, href: "/projections", date: recession.date },
    { name: "5y5y forward", value: formatYield(forward.rate), move: null, href: "/curve-lab", date: forward.date },
  ];
}
export const FIGURES = figuresFrom(SAVED);

export function describeMove(move: number | null): string {
  if (move == null) return "";
  return move === 0 ? "unch" : `${move > 0 ? "▲" : "▼"} ${Math.abs(move)} bp`;
}

/** "up 6 bp this week so far, between 4.98% and 5.04%" */
export function describeWeek({ open, high, low, close, unit }: NonNullable<Figure["week"]>): string {
  const show = (n: number) => (unit === "bp" ? formatBp(n) : formatYield(n));
  const move = Math.round((close - open) * (unit === "bp" ? 1 : 100));
  return `${move ? `${move > 0 ? "up" : "down"} ${Math.abs(move)} bp` : "unchanged"} this week so far, between ${show(low)} and ${show(high)}`;
}
