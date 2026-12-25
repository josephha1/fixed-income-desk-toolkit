// Reads the newest official market numbers. Shared by app/api/market/route.ts, lib/useFigures.ts and the tests.
// It has no imports, so plain Node can run it too. scripts/build_live.py writes the saved numbers in the same shape.

/** One day's closing yields in percent. real holds the inflation-protected (TIPS) ones. */
export type DayCurve = { date: string; yields: Record<string, number>; real: Record<string, number> };
/** SOFR, the day its loans were made, and the value one business day earlier when we have it. */
export type Sofr = { date: string; value: number; before: number | null };
/** The Fed's target range, and a day on which it was in force. */
export type Target = { date: string; low: number; high: number };
/** The newest week of one line, by the rules in analytics/candles.py. */
export type WeekCandle = { start: string; end: string; open: number; high: number; low: number; close: number };
/** checked is the last time the source answered. ok is false when the last try failed, or when nobody has asked yet. */
export type SourceState = { id: "treasury" | "nyfed"; ok: boolean; checked: string | null };
export type Market = {
  latest: DayCurve; before: DayCurve; // the newest close and the business day before it
  sofr: Sofr; target: Target;
  weeks: Record<string, WeekCandle>;
  sources: SourceState[];
};

export const SOURCES = {
  treasury: { name: "US Treasury", home: "https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics" },
  nyfed: { name: "New York Fed", home: "https://www.newyorkfed.org/markets/reference-rates/sofr" },
};

/* Addresses, the same as in analytics/treasury.py and analytics/money_and_credit.py. */

const TREASURY = "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml";
const NY_FED = "https://markets.newyorkfed.org/api/rates";
const curveUrl = (feed: string, month: string) => `${TREASURY}?data=${feed}&field_tdr_date_value_month=${month}`;
const SOFR_URL = `${NY_FED}/secured/sofr/last/10.json`; // enough days for this week's candle
const EFFR_URL = `${NY_FED}/unsecured/effr/last/2.json`; // this rate comes with the Fed's target range

// The name in Treasury's feed, then the label we show. Anything else in the feed is ignored.
const TENORS: Record<string, string> = {
  BC_1MONTH: "1M", BC_2MONTH: "2M", BC_3MONTH: "3M", BC_4MONTH: "4M", BC_6MONTH: "6M", BC_1YEAR: "1Y", BC_2YEAR: "2Y",
  BC_3YEAR: "3Y", BC_5YEAR: "5Y", BC_7YEAR: "7Y", BC_10YEAR: "10Y", BC_20YEAR: "20Y", BC_30YEAR: "30Y",
};
const REAL_TENORS: Record<string, string> = { TC_5YEAR: "5Y", TC_7YEAR: "7Y", TC_10YEAR: "10Y", TC_20YEAR: "20Y", TC_30YEAR: "30Y" };

/* What counts as a sensible number. */

const LOWEST = -3, HIGHEST = 20; // percent. Since 2006 every yield here has been between -1.91% and 6.02%
const JUMP = 2; // percentage points in one day. The largest since 2006 is 1.06, for the 1-month bill in May 2023
const ENOUGH = 8; // a day with fewer than this many of the 13 maturities is not a finished curve

const sensible = (n: unknown): n is number => typeof n === "number" && n >= LOWEST && n <= HIGHEST;
const round = (n: number, places: number) => Number(n.toFixed(places));

/** Today's date in New York, because every date from these sources is a New York date. */
export const newYorkDay = (now: number) => new Date(now).toLocaleDateString("sv-SE", { timeZone: "America/New_York" });

/** A real calendar date that is not in the future. */
function isDay(day: unknown, today: string): day is string {
  return typeof day === "string" && /^\d{4}-\d\d-\d\d$/.test(day) && day <= today
    && new Date(`${day}T00:00:00Z`).toJSON()?.slice(0, 10) === day;
}

/* Reading Treasury's feed. */

/** Every finished day in one of Treasury's XML feeds, oldest first. A maturity that was not published is left out, never guessed. */
export function parseCurves(xml: string, today: string, names = TENORS, enough = ENOUGH) {
  const days = new Map<string, Record<string, number>>();
  for (const [, block] of xml.matchAll(/<(?:\w+:)?properties\b[^>]*>([\s\S]*?)<\/(?:\w+:)?properties>/g)) {
    const fields = new Map([...block.matchAll(/<(?:\w+:)?(\w+)\b[^>]*>([^<]*)<\//g)].map(([, name, text]) => [name, text.trim()]));
    const day = fields.get("NEW_DATE")?.slice(0, 10);
    const found = Object.entries(names).filter(([name]) => fields.get(name)).map(([name, label]) => [label, Number(fields.get(name))] as const);
    // One impossible number means the whole day cannot be trusted.
    if (isDay(day, today) && found.length >= enough && found.every(([, n]) => sensible(n))) days.set(day, Object.fromEntries(found));
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, yields]) => ({ date, yields }));
}

/** "2026-12-25" becomes "202612", or "202611" one month back. */
export function monthOf(day: string, back = 0) {
  const months = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 - back;
  return `${Math.floor(months / 12)}${String((months % 12) + 1).padStart(2, "0")}`;
}

/** The Monday of a date's week. */
export function mondayOf(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toJSON().slice(0, 10);
}

type Get = (url: string) => Promise<string>;

/** The days we need: from before this week's Monday until now. Early in a month, and so early in January, that takes two months. */
async function readCurves(get: Get, today: string): Promise<DayCurve[]> {
  const month = async (name: string) => {
    const [ordinary, protectedOnes] = await Promise.all([
      get(curveUrl("daily_treasury_yield_curve", name)),
      get(curveUrl("daily_treasury_real_yield_curve", name)).catch(() => ""), // the ordinary curve can do without it
    ]);
    const real = new Map(parseCurves(protectedOnes, today, REAL_TENORS, 1).map((day) => [day.date, day.yields]));
    return parseCurves(ordinary, today).map((day) => ({ ...day, real: real.get(day.date) ?? {} }));
  };
  let days = await month(monthOf(today));
  if (!days.length || days[0].date >= mondayOf(days[days.length - 1].date)) days = [...await month(monthOf(today, 1)), ...days];
  return days;
}

/* The weekly candles. */

const gap = (a?: number, b?: number, times = 1, places = 2) => (a == null || b == null ? null : round((b - a) * times, places));

// The ids match the files in data/candles.
export const LINES: Record<string, (day: DayCurve) => number | null | undefined> = {
  "3m": (d) => d.yields["3M"], "2y": (d) => d.yields["2Y"], "5y": (d) => d.yields["5Y"], "10y": (d) => d.yields["10Y"], "30y": (d) => d.yields["30Y"],
  "2s10s": (d) => gap(d.yields["2Y"], d.yields["10Y"], 100, 1),
  "5s30s": (d) => gap(d.yields["5Y"], d.yields["30Y"], 100, 1),
  real10y: (d) => d.real["10Y"],
  breakeven10y: (d) => gap(d.real["10Y"], d.yields["10Y"]),
};

/** The candle of the newest week: it opens at the last number before that week and closes at the newest one. */
export function weekCandle(points: { date: string; value: number }[]): WeekCandle | null {
  if (!points.length) return null;
  const end = points[points.length - 1].date, monday = mondayOf(end);
  const inside = points.filter((p) => p.date >= monday), earlier = points[points.length - inside.length - 1];
  if (!earlier) return null; // without a number from before the week we do not know where it opened
  const seen = [earlier.value, ...inside.map((p) => p.value)];
  return { start: inside[0].date, end, open: earlier.value, high: Math.max(...seen), low: Math.min(...seen), close: seen[seen.length - 1] };
}

function weeksOf(days: DayCurve[]) {
  return Object.fromEntries(Object.entries(LINES).flatMap(([id, read]) => {
    const candle = weekCandle(days.flatMap((day) => { const value = read(day); return value == null ? [] : [{ date: day.date, value }]; }));
    return candle ? [[id, candle]] : [];
  }));
}

/* Asking both sources. */

async function readTreasury(get: Get, today: string, known: Market): Promise<Partial<Market>> {
  let days = await readCurves(get, today);
  // Typing errors happen. A curve that jumps too far from the day before is not used, and neither is anything after it.
  const wrong = days.findIndex((day, i) => i > 0 && Object.entries(day.yields).some(([t, n]) => Math.abs(n - (days[i - 1].yields[t] ?? n)) > JUMP));
  if (wrong > 0) days = days.slice(0, wrong);
  const [before, latest] = days.slice(-2);
  if (!latest || latest.date < known.latest.date) throw new Error("Treasury's feed is older than the numbers we have");
  return { latest, before, weeks: weeksOf(days) };
}

type FedRow = Record<string, unknown>;
function fedRows(text: string, today: string): FedRow[] {
  const rows: unknown = JSON.parse(text)?.refRates;
  if (!Array.isArray(rows)) throw new Error("The New York Fed's answer has no rates");
  return rows.filter((row) => row && isDay(row.effectiveDate, today)).sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
}

export function parseSofr(text: string, today: string) {
  return fedRows(text, today).flatMap((row) => (sensible(row.percentRate) ? [{ date: row.effectiveDate as string, value: row.percentRate }] : []));
}

export function parseTarget(text: string, today: string): Target | null {
  const row = fedRows(text, today).filter((r) => isRange(r.targetRateFrom, r.targetRateTo)).pop();
  return row ? { date: row.effectiveDate as string, low: row.targetRateFrom as number, high: row.targetRateTo as number } : null;
}
const isRange = (low: unknown, high: unknown) => sensible(low) && sensible(high) && low < high && high - low <= 1;

async function readFed(get: Get, today: string, known: Market): Promise<Partial<Market>> {
  const [loans, funds] = await Promise.all([get(SOFR_URL), get(EFFR_URL)]);
  const days = parseSofr(loans, today), target = parseTarget(funds, today), week = weekCandle(days);
  const [before, latest] = days.length > 1 ? days.slice(-2) : [null, days[0]];
  if (!latest || !target || latest.date < known.sofr.date || target.date < known.target.date) throw new Error("The New York Fed's rates are older than the numbers we have");
  return { sofr: { ...latest, before: before?.value ?? null }, target, ...(week && { weeks: { sofr: week } }) };
}

/** One address, as text. A page that does not exist is an empty answer: Treasury has none for a month without numbers yet. */
export async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": "data-reader/1.0", Accept: "application/json, application/xml, text/xml" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (response.status === 404) return "";
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const text = await response.text();
  if (text.length > 2_000_000) throw new Error(`${url} is too large`);
  return text;
}

/** Asks both sources at once. When one fails, its numbers from `known` stay, and `sources` says so. */
export async function loadMarket(known: Market, get: Get = fetchText, now = Date.now()): Promise<Market> {
  const today = newYorkDay(now), checked = new Date(now).toISOString();
  const answers = await Promise.allSettled([readTreasury(get, today, known), readFed(get, today, known)]);
  const [treasury, fed] = answers.map((a) => (a.status === "fulfilled" ? a.value : null));
  return {
    ...known, ...treasury, ...fed,
    weeks: { ...known.weeks, ...treasury?.weeks, ...fed?.weeks },
    sources: known.sources.map((s) => ((s.id === "treasury" ? treasury : fed) ? { ...s, ok: true, checked } : { ...s, ok: false })),
  };
}

/* Checking an answer in the browser. It may come from a broken server, or from another page that answers every address. */

function isCurve(day: any, today: string, enough: number): day is DayCurve {
  return isDay(day?.date, today) && [day.yields, day.real].every((set) => set && Object.values(set).every(sensible)) && Object.keys(day.yields).length >= enough;
}

/** The answer when every number in it makes sense and none is older than what we show. Otherwise null. */
export function readMarket(answer: any, known: Market, now = Date.now()): Market | null {
  const today = newYorkDay(now);
  try {
    const { latest, before, sofr, target, weeks, sources } = answer;
    const fits = isCurve(latest, today, ENOUGH) && isCurve(before, today, ENOUGH) && before.date < latest.date && latest.date >= known.latest.date
      && isDay(sofr.date, today) && sensible(sofr.value) && (sofr.before === null || sensible(sofr.before)) && sofr.date >= known.sofr.date
      && isDay(target.date, today) && isRange(target.low, target.high) && target.date >= known.target.date
      && Object.values(weeks).every((w: any) => isDay(w.end, today) && isDay(w.start, today) && [w.open, w.high, w.low, w.close].every(Number.isFinite))
      && known.sources.every(({ id }) => sources.some((s: any) => s.id === id && typeof s.ok === "boolean" && (s.checked === null || Number.isFinite(Date.parse(s.checked)))));
    return fits ? { latest, before, sofr, target, weeks, sources } : null;
  } catch { return null; }
}
