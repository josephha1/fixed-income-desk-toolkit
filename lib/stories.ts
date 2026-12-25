// The words of "Today's stories" on the home page. Each function turns numbers into a title and one sentence by
// fixed rules, so the words are still true after the data changes overnight. tests/stories.test.mjs tries the rules
// on every trading day since 2007. The file has no imports, so plain Node can run it too.

export type Story = { title: string; text: string };

const percent = (value: number) => `${value.toFixed(2)}%`;
const verb = (change: number) => (change > 0 ? "rose" : change < 0 ? "fell" : "held");

/** "2026-12-24" becomes "December 24, 2026", or "December 24" without its year. */
export function longDate(iso: string, year = true): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: year ? "numeric" : undefined, timeZone: "UTC",
  });
}
export const monthOf = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** Where the 10-year stands between its lowest and highest number of the past 52 weeks. */
export function rangeStory({ now, low, high }: { now: number; low: number; high: number }): Story {
  const place = (now - low) / (high - low || 1); // 0 is the bottom of the range, 1 is the top
  const where =
    now === high ? "at a one-year high" : now === low ? "at a one-year low"
    : place >= 0.9 ? "near its one-year high" : place <= 0.1 ? "near its one-year low"
    : place >= 2 / 3 ? "high for the year" : place <= 1 / 3 ? "low for the year" : "mid-range for the year";
  return {
    title: `The 10-year rate is ${where}`,
    text: `The US government pays about ${percent(now)} a year to borrow for ten years, and over the past 52 weeks that rate has been between ${percent(low)} and ${percent(high)}.`,
  };
}

/** How the 2-year and the 10-year moved, with the name that analytics/curve_moves.py gives the move. */
export function moveStory({ from, to, short, long, name }: {
  from: string; to: string; short: [before: number, now: number]; long: [before: number, now: number]; name: string;
}): Story {
  const shorter = short[1] - short[0], longer = long[1] - long[0];
  const title =
    name === "Little changed" ? "Short and long rates barely moved"
    : name.startsWith("Parallel") ? `Short and long rates ${verb(longer)} together`
    // Both went the same way, so one of them went further
    : shorter * longer > 0 ? `${Math.abs(shorter) > Math.abs(longer) ? "Short" : "Long"} rates led the way ${longer > 0 ? "up" : "down"}`
    : `Short rates ${verb(shorter)}, long rates ${verb(longer)}`;
  const went = ([before, now]: [number, number]) =>
    before === now ? `stayed at ${percent(now)}` : `${verb(now - before)} from ${percent(before)} to ${percent(now)}`;
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return {
    title,
    text: `Between ${longDate(from, !sameYear)} and ${longDate(to)}, the 2-year yield ${went(short)} and the 10-year ${went(long)}, `
      + `which traders call ${name === "Little changed" ? "" : "a "}${name.toLowerCase()}.`,
  };
}

/** The inflation at which an ordinary and an inflation-protected 10-year Treasury earn the same. */
export function inflationStory({ ordinary, real, breakeven }: { ordinary: number; real: number; breakeven: number }): Story {
  const extra = real > 0 ? `inflation plus ${percent(real)}` : real < 0 ? `inflation minus ${percent(-real)}` : "inflation and nothing more";
  const prices = breakeven > 0 ? `rise about ${percent(breakeven)} a year` : breakeven < 0 ? `fall about ${percent(-breakeven)} a year` : "do not change";
  return {
    title: breakeven > 0 ? `Bonds are priced for ${percent(breakeven)} inflation` : `Bonds are priced for ${breakeven < 0 ? "falling prices" : "no inflation"}`,
    text: `An ordinary 10-year Treasury pays ${percent(ordinary)} a year and an inflation-protected one pays ${extra}, so the two earn the same if prices ${prices}.`,
  };
}

/** The average extra yield on company bonds. `wider` is the share of months since `since` with a larger gap, 0 to 1. */
export function companyStory({ month, spread, wider, since }: { month: string; spread: number; wider: number; since: string }): Story {
  const share = wider < 0.01 ? "fewer than 1%" : wider > 0.99 ? "more than 99%" : `${Math.round(wider * 100)}%`;
  return {
    title: `Companies pay ${wider >= 2 / 3 ? "little" : wider <= 1 / 3 ? "a lot" : "the usual"} extra to borrow`,
    text: `In ${monthOf(month)} the average company bond paid ${(Math.round(spread) / 100).toFixed(2)} percentage points more than a Treasury, `
      + (wider === 0 ? `the widest gap since ${monthOf(since)}.` : `and the gap was wider in ${share} of months since ${monthOf(since)}.`),
  };
}

/** The newest official headline, word for word. `date` is the day it came out in Washington. */
export function newsStory({ title, source, date }: { title: string; source: string; date: string | null }): Story {
  return { title, text: `Published by the ${source}${date ? ` on ${longDate(date)}` : ""}.` };
}
