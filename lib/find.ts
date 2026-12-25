// How the search box picks the best matches. This file has no imports, so tests/search.test.mjs can run it.

export type Entry = {
  kind: string; name: string; href: string;
  /** One line under the name. */
  note: string;
  /** Other words people may type for it. They are not shown. */
  words: string;
  /** The number itself, for a market figure. */
  value?: string;
};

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

/** How well one typed word fits a list of words: 1 for the whole word, less for its start, its middle or, if `slips` allows it, a typing slip. */
function fit(typed: string, words: string[], slips: boolean) {
  return Math.max(0, ...words.map((word) =>
    word === typed ? 1
      : word.startsWith(typed) ? 0.8
      : typed.length > 2 && word.includes(typed) ? 0.3
      : slips && typed.length > 3 && (nearly(typed, word) || nearly(typed, word.slice(0, typed.length))) ? 0.25 : 0));
}

/** The best matches first. Every word that was typed has to fit somewhere. A match in the name counts most.
    Words with a letter wrong only count when nothing fits as it was typed, so "sofr" does not find "sources". */
export function find(query: string, entries: Entry[], most = 8): Entry[] {
  const all = split(query), telling = all.filter((word) => !FILLER.has(word)), typed = telling.length ? telling : all;
  if (!typed.length) return [];
  const look = (slips: boolean) => entries.flatMap((entry) => {
    const name = split(entry.name), words = split(entry.words), note = split(entry.note);
    const scores = typed.map((word) => Math.max(10 * fit(word, name, slips), 6 * fit(word, words, slips), 3 * fit(word, note, slips)));
    if (scores.some((score) => score === 0)) return [];
    const start = entry.name.toLowerCase().startsWith(query.trim().toLowerCase()) ? 5 : 0;
    return [{ entry, score: start + scores.reduce((sum, score) => sum + score, 0) / typed.length }];
  });
  const exact = look(false);
  return (exact.length ? exact : look(true)).sort((a, b) => b.score - a.score).slice(0, most).map(({ entry }) => entry);
}
