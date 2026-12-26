// The daily quiz in the visitor's own browser: the days that were finished, and the answers given so far.
// A day is a New York day such as "2026-12-28". This file has no imports, so plain Node can test it: tests/streak.test.mjs.

/** Every finished day with its number of right answers, and the answers of the last two days by question. */
export type Saved = { days: Record<string, number>; picks: Record<string, Record<string, number>> };
type Asked = { id: string; right: number };

const KEY = "daily-quiz", DAY = 86_400_000; // milliseconds
export const NOTHING: Saved = { days: {}, picks: {} };

// Counted in London time, where every day has 24 hours. In New York two days a year do not.
const back = (day: string, count = 1) => new Date(Date.parse(`${day}T00:00:00Z`) - count * DAY).toISOString().slice(0, 10);
const isDay = (text: string) => /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text)) && back(text, 0) === text;

/** How many days in a row are finished. Today can still be played, so a run that ended yesterday is not broken. */
export function runOf({ days }: Saved, today: string): number {
  let day = today in days ? today : back(today), length = 0;
  while (day in days) { length++; day = back(day); }
  return length;
}

/** The last days, oldest first. The score is null for a day that was not finished. */
export function lastDays({ days }: Saved, today: string, count: number): { day: string; score: number | null }[] {
  return Array.from({ length: count }, (_, i) => back(today, count - 1 - i)).map((day) => ({ day, score: days[day] ?? null }));
}

/** Adds one answer. The first answer to a question counts, and the day is finished once all its questions have one. */
export function give(saved: Saved, day: string, asked: Asked[], id: string, pick: number): Saved {
  const before = saved.picks[day] ?? {};
  if (id in before) return saved;
  const now = { ...before, [id]: pick };
  const kept = Object.entries({ ...saved.picks, [day]: now }).sort(([a], [b]) => a.localeCompare(b)).slice(-2);
  const finished = asked.every((q) => q.id in now) && !(day in saved.days);
  return {
    days: finished ? { ...saved.days, [day]: asked.filter((q) => now[q.id] === q.right).length } : saved.days,
    picks: Object.fromEntries(kept),
  };
}

let memory: Saved | null = null; // used when the browser blocks storage. It lasts for this visit only

export function load(): Saved {
  if (memory) return memory;
  try { return tidy(JSON.parse(localStorage.getItem(KEY) ?? "{}")); } catch { return NOTHING; }
}

/** Returns false when the browser could not keep it. */
export function save(saved: Saved): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(saved)); return true; } catch { memory = saved; return false; }
}

/** Keeps only what this file could have written, because anyone can change what a browser stores. */
function tidy(found: Partial<Saved> | null): Saved {
  const small = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 3;
  const only = <T,>(list: Record<string, T> | undefined, fits: (key: string, value: T) => boolean) =>
    Object.fromEntries(Object.entries(list ?? {}).filter(([key, value]) => fits(key, value)));
  return {
    days: only(found?.days, (day, score) => isDay(day) && small(score)),
    picks: only(found?.picks, (day, picks) => isDay(day) && picks != null && Object.values(picks).every(small)),
  };
}
