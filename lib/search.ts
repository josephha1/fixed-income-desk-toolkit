// Everything the search box can find. lib/find.ts picks the best matches.
import type { Entry } from "./find";
import { formatDate } from "./format";
import { LESSONS } from "./lessonList";
import type { Figure } from "./live";
import { PAGES } from "./pages";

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
