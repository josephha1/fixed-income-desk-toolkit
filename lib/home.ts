// Picks the small pieces of data that the home page draws. Only app/page.tsx (a server page) imports this,
// so visitors download these few numbers and not the full history files.
import brief from "@/data/brief.json";
import defaults from "@/data/defaults.json";
import markets from "@/data/markets.json";
import news from "@/data/news.json";
import { comparisons, latest, tenors, weeks } from "./data";
import { formatBp, formatDate, formatYield } from "./format";
import { SOURCES } from "./news";

export type Reading = { date: string; value: number };
export type Headline = { name: string; unit: "%" | "bp"; readings: Reading[] };

/** Readings from the 52 weeks before the last one, one a week. The last one is always the figure in the text. */
function lastYear(readings: Reading[]): Reading[] {
  const end = new Date(readings[readings.length - 1].date + "T00:00:00Z");
  end.setUTCDate(end.getUTCDate() - 7 * 52);
  const start = end.toISOString().slice(0, 10);
  return readings.filter((r) => r.date >= start);
}
/** Weekly history, ending on the latest daily curve. */
function weekly(value: (curve: typeof latest) => number | null | undefined): Reading[] {
  const curves = [...weeks.filter((w) => w.date < latest.date), latest];
  return lastYear(curves.flatMap((c) => { const v = value(c); return v == null ? [] : [{ date: c.date, value: v }]; }));
}
const funding = lastYear(markets.funding.map((f) => ({ date: f.date, value: f.sofr })));

export const headlines: Headline[] = [
  { name: "2-year", unit: "%", readings: weekly((c) => c.yields["2Y"]) },
  { name: "10-year", unit: "%", readings: weekly((c) => c.yields["10Y"]) },
  { name: "2s10s", unit: "bp", readings: weekly((c) => c.slopes["2s10s"]) },
  { name: "SOFR", unit: "%", readings: funding },
];

/** The curve that runs down the page: one published yield for each maturity, shortest first. */
export const curve = tenors.flatMap(({ label }) => {
  const value = latest.yields[label];
  return value == null ? [] : [{ label, value }];
});

// Data for the small picture beside each tool
const yearAgo = comparisons.find((c) => c.label === "1 year")!.curve;
const shared = curve.filter(({ label }) => yearAgo.yields[label] != null).map(({ label }) => label);
export const twoCurves = [latest, yearAgo].map((c) => ({ date: formatDate(c.date), values: shared.map((t) => c.yields[t]!) }));

export const slips = news.items.slice(0, 3).map((item) => {
  const name = SOURCES.find((s) => s.id === item.source)?.name ?? item.source;
  return { source: name.length > 15 ? item.source.toUpperCase() : name, date: item.date ? formatDate(item.date.slice(0, 10)) : "" };
});

const facts = brief.facts as unknown as Record<string, { value: number; source: string }>;
const short = (key: string) => facts[key].source.split(",")[0].replace("Federal Reserve Bank of New York", "New York Fed");
export const sourced = [
  { name: "10-year yield", value: formatYield(facts.y10.value), source: short("y10") },
  { name: "2s10s slope", value: formatBp(facts.slope.value), source: short("slope") },
  { name: "SOFR", value: formatYield(facts.sofr.value), source: short("sofr") },
];

const { sources } = defaults.deal_lab.result.plan;
export const tower = Object.values(sources); // the term loan first, the sponsor's equity last

// One curve for each calendar year: the last week we have in that year
const LINES = ["3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y"];
export const years = Object.values(Object.fromEntries(weeks.map((w) => [w.date.slice(0, 4), w])))
  .filter((w) => LINES.every((t) => w.yields[t] != null))
  .map((w) => ({ year: w.date.slice(0, 4), values: LINES.map((t) => w.yields[t]!) }))
  .sort((a, b) => Number(a.year) - Number(b.year));

const since = funding[0].date;
export const target = markets.funding.filter((f) => f.date >= since)
  .map(({ date, sofr, low, high }) => ({ date: formatDate(date), sofr, low, high }));

const { start_rate, end_rate, forward_rate } = defaults.curve_lab.result;
export const hops = { first: formatYield(start_rate), next: formatYield(forward_rate), whole: formatYield(end_rate) };

// Price change of the sample bond when its yield moves, as a percentage of its value
const bond = defaults.bond_lab.result;
export const tilts = [0, 100, 0, -100].map((shift) => ({
  shift, price: ((bond.scenarios.find((s) => s.shift === shift)?.exact ?? 0) / bond.market_value) * 100,
}));

export const gaps = defaults.screen.result.bonds.map(({ years: x, gap, flag }) => ({ years: x, gap, flag }));

// The latest real example of each move, with the trainer's rule: the slope moved at least 15 bp in three months
export const moves = ["Bear steepener", "Bear flattener", "Bull steepener", "Bull flattener"].flatMap((name) => {
  const week = weeks.findLast((w) => w.quarter_move?.name === name &&
    w.quarter_move.short_bp * w.quarter_move.long_bp > 0 && Math.abs(w.quarter_move.slope_bp) >= 15);
  if (!week?.quarter_move) return [];
  const after = [week.yields["2Y"]!, week.yields["10Y"]!];
  const before = [after[0] - week.quarter_move.short_bp / 100, after[1] - week.quarter_move.long_bp / 100];
  return [{ name, date: formatDate(week.date), before, after }];
});
