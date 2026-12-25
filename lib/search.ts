// What the search box can find, and how it picks the best matches.
import { formatDate } from "./format";
import { LESSONS } from "./lessonList";
import type { Figure } from "./live";
import { PAGES } from "./pages";

export type Entry = {
  kind: string; name: string; href: string;
  /** One line under the name. */
  note: string;
  /** Other words people may type for it. They are not shown. */
  words: string;
  /** The number itself, for a market figure. */
  value?: string;
};

// Desk names are short. These are the words other people use for the same figure.
const ALSO: Record<string, string> = {
  "2s10s": "slope of the yield curve, 10 year minus 2 year, inverted, inversion",
  SOFR: "overnight rate, base rate for loans, repo",
  "Corporate spread": "extra yield companies pay, credit spread",
  "Recession odds": "chance probability of a recession, downturn",
  "5y5y forward": "5 year rate in 5 years, forward rate",
};

/** The glossary is only downloaded when someone opens the search. */
export async function glossary(): Promise<Entry[]> {
  const { TERMS } = await import("./terms");
  return TERMS.map((t) => ({ kind: "Word", name: t.term, note: t.short, href: `/glossary?word=${t.id}`, words: "" }));
}

/** Everything that can be found. A new source is one more line here. */
export function everything(figures: Figure[], words: Entry[] = []): Entry[] {
  return [
    ...PAGES.map((p) => ({ kind: "Page", name: p.name, note: p.about, href: p.href, words: p.words })),
    ...figures.map((f) => ({ kind: "Figure", name: f.name, note: formatDate(f.date), href: f.href, words: ALSO[f.name] ?? "yield interest rate government bond", value: f.value })),
    ...LESSONS.map((l) => ({ kind: "Lesson", name: l.name, note: l.about, href: `/lessons/${l.slug}`, words: l.slug.replace("-", " ") })),
    ...words,
  ];
}

// "10Y", "10-year" and "10 years" all become "10 year", so they find the same things.
const split = (text: string) => text.toLowerCase()
  .replace(/(\d+)[\s-]*(?:y|yr|yrs|years?)\b/g, "$1 year ").replace(/(\d+)[\s-]*(?:m|mo|months?)\b/g, "$1 month ")
  .split(/[^a-z0-9]+/).filter(Boolean);
const FILLER = new Set("a an and are can do does for how i in is me my of on or show the to what whats where which why".split(" "));

/** True when one letter is wrong, missing, extra or swapped, as in "tresury". */
function nearly(typed: string, word: string) {
  let i = 0;
  while (i < typed.length && typed[i] === word[i]) i++;
  const a = typed.slice(i), b = word.slice(i);
  return a.slice(1) === b.slice(1) || a === b.slice(1) || a.slice(1) === b || a[1] + a[0] + a.slice(2) === b;
}

/** How well one typed word fits a list of words: 1 for the whole word, less for its start, its middle or a typing slip. */
function fit(typed: string, words: string[]) {
  return Math.max(0, ...words.map((word) =>
    word === typed ? 1
      : word.startsWith(typed) ? 0.8
      : typed.length > 2 && word.includes(typed) ? 0.3
      : typed.length > 3 && (nearly(typed, word) || nearly(typed, word.slice(0, typed.length))) ? 0.25 : 0));
}

/** The best matches first. Every word that was typed has to fit somewhere. A match in the name counts most. */
export function find(query: string, entries: Entry[], most = 8): Entry[] {
  const all = split(query), telling = all.filter((word) => !FILLER.has(word)), typed = telling.length ? telling : all;
  if (!typed.length) return [];
  return entries.flatMap((entry) => {
    const name = split(entry.name), words = split(entry.words), note = split(entry.note);
    const scores = typed.map((word) => Math.max(10 * fit(word, name), 6 * fit(word, words), 3 * fit(word, note)));
    if (scores.some((score) => score === 0)) return [];
    const start = entry.name.toLowerCase().startsWith(query.trim().toLowerCase()) ? 5 : 0;
    return [{ entry, score: start + scores.reduce((sum, score) => sum + score, 0) / typed.length }];
  }).sort((a, b) => b.score - a.score).slice(0, most).map(({ entry }) => entry);
}
