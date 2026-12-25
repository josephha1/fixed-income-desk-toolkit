// Picks the small pieces of data that the home page draws. Only app/page.tsx (a server page) imports this,
// so visitors download these few numbers and not the full history files.
import brief from "@/data/brief.json";
import tenYear from "@/data/candles/10y.json";
import slope from "@/data/candles/2s10s.json";
import twoYear from "@/data/candles/2y.json";
import realTenYear from "@/data/candles/real10y.json";
import sofr from "@/data/candles/sofr.json";
import spread from "@/data/candles/spread.json";
import defaults from "@/data/defaults.json";
import markets from "@/data/markets.json";
import news from "@/data/news.json";
import paper from "@/data/paper_opening.json";
import treasury from "@/data/treasury.json";
import type { Row } from "./candles";
import { comparisons, latest, tenors, weeks } from "./data";
import { formatBp, formatDate, formatYield } from "./format";
import { SOURCES, topStories, type NewsItem } from "./news";
import * as stories from "./stories";

/** One candle: the day it ends, then open, high, low and close. */
export type Bar = [end: string, open: number, high: number, low: number, close: number];
type Rows = { periods: { week?: unknown[]; year?: unknown[] } };
const bars = (rows: unknown[] = [], count = rows.length): Bar[] =>
  (rows as Row[]).slice(-count).map(([, end, open, high, low, close]) => [end, open, high, low, close]);
const lastWeeks = (file: Rows, count: number) => bars(file.periods.week, count);

// ---------- The close: four figures, each with its last 26 weekly candles ----------

export type Figure = { name: string; about: string; unit: "percent" | "bp"; bars: Bar[] };
const HALF_YEAR = 26;
export const figures: Figure[] = [
  { name: "2-year", about: "What the US government pays to borrow for two years", unit: "percent", bars: lastWeeks(twoYear, HALF_YEAR) },
  { name: "10-year", about: "What it pays for ten years. Mortgage rates tend to follow", unit: "percent", bars: lastWeeks(tenYear, HALF_YEAR) },
  { name: "2s10s", about: "The gap between those two. 100 bp is 1%", unit: "bp", bars: lastWeeks(slope, HALF_YEAR) },
  { name: "SOFR", about: "The price of borrowing cash overnight", unit: "percent", bars: lastWeeks(sofr, HALF_YEAR) },
];

// ---------- Today's stories ----------
// Each story is its words and the numbers for its picture. lib/stories.ts writes the words. A story whose numbers are
// missing one evening is left out, so nothing on the page is ever guessed.

type Numbers = Record<string, number | null | undefined>;
type Inside = { open: number; high: number; low: number; close: number } | null | undefined;
const today = treasury.latest as unknown as { date: string; yields: Numbers; real?: Numbers; breakeven?: Numbers };
const YEAR = 52; // weeks

function rangeStory() {
  const year = lastWeeks(tenYear, YEAR);
  const now = year[year.length - 1][4], low = Math.min(...year.map((b) => b[3])), high = Math.max(...year.map((b) => b[2]));
  return { date: year[year.length - 1][0], now, low, high, bars: year, words: stories.rangeStory({ now, low, high }) };
}

/** One candle for each maturity: it opens a month ago and closes today. */
function moveStory() {
  const month = treasury.comparisons.find((c) => c.label === "1 month");
  const then = month?.curve.yields as Numbers | undefined, name = (month?.move as { name: string } | null | undefined)?.name;
  const [short, long, shortNow, longNow] = [then?.["2Y"], then?.["10Y"], today.yields["2Y"], today.yields["10Y"]];
  if (!month || !name || short == null || long == null || shortNow == null || longNow == null) return null;
  const candles = month.candles as Record<string, Inside>;
  return {
    date: today.date, from: month.curve.date, gap: formatBp((longNow - shortNow) * 100),
    bars: tenors.flatMap(({ label }): Bar[] => { const c = candles[label]; return c ? [[label, c.open, c.high, c.low, c.close]] : []; }),
    words: stories.moveStory({ from: month.curve.date, to: today.date, short: [short, shortNow], long: [long, longNow], name }),
  };
}

/** The ordinary and the inflation-protected 10-year at the end of each week. The gap between them is breakeven inflation. */
function inflationStory() {
  const ordinary = today.yields["10Y"], real = today.real?.["10Y"], breakeven = today.breakeven?.["10Y"];
  if (ordinary == null || real == null || breakeven == null) return null;
  const protectedOnes = new Map(lastWeeks(realTenYear, YEAR + 1).map((b) => [b[0], b[4]]));
  const weeks = lastWeeks(tenYear, YEAR).flatMap(([end, , , , close]): [number, number][] =>
    protectedOnes.has(end) ? [[close, protectedOnes.get(end)!]] : []);
  return { date: today.date, breakeven, weeks, words: stories.inflationStory({ ordinary, real, breakeven }) };
}

function companyStory() {
  const months = markets.premium, last = months[months.length - 1];
  const wider = months.filter((m) => m.spread > last.spread).length / months.length;
  return {
    date: last.date, spread: last.spread, bars: bars(spread.periods.year),
    words: stories.companyStory({ month: last.date, spread: last.spread, wider, since: months[0].date }),
  };
}

/** The day a headline came out in Washington, or null when its office gave no date. */
export const newsDay = (item: NewsItem) =>
  item.date ? new Date(item.date).toLocaleDateString("en-CA", { timeZone: "America/New_York" }) : null;
export const officeOf = (item: NewsItem) => SOURCES.find((s) => s.id === item.source)?.name ?? item.source.toUpperCase();
export const headlines = topStories(news.items as NewsItem[], 3);
export const newsChecked = newsDay({ ...headlines[0], date: news.checked })!;

function newsStory() {
  const [item] = headlines, days = (news.items as NewsItem[]).flatMap((i) => newsDay(i) ?? []).sort();
  if (!item || days.length < 2) return null;
  return { item, days, words: stories.newsStory({ title: item.title, source: officeOf(item), date: newsDay(item) }) };
}

export const range = rangeStory(), move = moveStory(), inflation = inflationStory(), company = companyStory(), wire = newsStory();

// ---------- All the tools along the curve ----------

/** The curve that runs down the page: one published yield for each maturity, shortest first. */
export const curve = tenors.flatMap(({ label }) => {
  const value = latest.yields[label];
  return value == null ? [] : [{ label, value }];
});

// Data for the small picture beside each tool
const yearAgo = comparisons.find((c) => c.label === "1 year")!.curve;
const shared = curve.filter(({ label }) => yearAgo.yields[label] != null).map(({ label }) => label);
export const twoCurves = [latest, yearAgo].map((c) => ({ date: formatDate(c.date), values: shared.map((t) => c.yields[t]!) }));

export const slips = headlines.map((item) => {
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

// A year of SOFR beside the Fed's target range, one reading a week
export const target = markets.funding.slice(-YEAR - 1).map(({ date, sofr, low, high }) => ({ date: formatDate(date), sofr, low, high }));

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

// The Paper desk's opening trade: its profit at the end of each week, in dollars, starting from nothing
export const trade = { from: formatDate(paper.from), profit: [0, ...paper.weeks.map((week) => Math.round(Number(week[5])))] };

// The last weeks of the 10-year, for the chart desk
export const lately = lastWeeks(tenYear, 14);

// $1,000 lent to the US government for one year, at the published 1-year yield. Rounded to a dollar.
export const oneYear = latest.yields["1Y"]!;
export const interest = Math.round(oneYear * 10);

export const terms: [word: string, meaning: string][] = [
  ["1 basis point", "0.01%"], ["2s10s", "10Y minus 2Y"], ["bull market", "yields fall"], ["bear market", "yields rise"],
];
export const saved = { count: news.items.length, offices: new Set(news.items.map((i) => i.source)).size };
