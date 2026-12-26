// Which three questions belong to a day. The daily email and /quiz use the same rule, so they always agree.
import { QUICK, type Quick } from "./quizBank.ts";

const LEVELS = ([1, 2, 3] as const).map((level) => QUICK.filter((q) => q.level === level));

/** A warm-up, a middle one and a tricky one for a New York day such as "2026-12-28". They come back after 40 days. */
export function quizOf(day: string): Quick[] {
  const count = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  return LEVELS.map((questions) => questions[count % questions.length]);
}

export const questionOf = (id: string | null): Quick | null => QUICK.find((q) => q.id === id) ?? null;
