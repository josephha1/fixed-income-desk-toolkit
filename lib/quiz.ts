// What the games on /trainer share. This file has no imports, so plain Node can test it: tests/deskMath.test.mjs.

/** slip says what went wrong when a wrong answer is picked. The right answer has none. */
export type Answer = { text: string; slip: string; /** What to practise after this mistake. Without it, the kind of the question. */ skill?: string };
export type Question = { kind: string; ask: string; source: string; answers: Answer[]; right: number; working: string[] };
export type Skill = { name: string; tip: string; href: string; link: string };
export type Result = { question: Question; picked: number };
export type GameId = "moves" | "candles" | "math" | "interview";
export type Random = () => number;

export const ROUND = 10; // questions

export const pick = <T>(list: readonly T[], random: Random) => list[Math.floor(random() * list.length)];

export function shuffle<T>(list: readonly T[], random: Random): T[] {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

/** The kinds of question for one round: each about as often as the others, in a mixed order. */
export function deal<T>(kinds: readonly T[], random: Random): T[] {
  const enough = Array.from({ length: Math.ceil(ROUND / kinds.length) }, () => shuffle(kinds, random)).flat();
  return shuffle(enough.slice(0, ROUND), random);
}

/** Puts the right answer and three different wrong ones in a random order. Null when fewer than three of them differ. */
export function arrange(right: string, wrong: Answer[], random: Random): { answers: Answer[]; right: number } | null {
  const different = wrong.filter((w, i) => w.text !== right && wrong.findIndex((other) => other.text === w.text) === i).slice(0, 3);
  if (different.length < 3) return null;
  const answers = shuffle([{ text: right, slip: "" }, ...different], random);
  return { answers, right: answers.findIndex((a) => !a.slip) };
}

/** What went wrong most often in a round. In a tie, what went wrong first. Null when nothing did. */
export function weakest(results: Result[]): { skill: string; missed: number } | null {
  const missed = new Map<string, number>();
  for (const { question, picked } of results) {
    if (picked === question.right) continue;
    const skill = question.answers[picked].skill ?? question.kind;
    missed.set(skill, (missed.get(skill) ?? 0) + 1);
  }
  let worst: { skill: string; missed: number } | null = null;
  for (const [skill, count] of missed) if (!worst || count > worst.missed) worst = { skill, missed: count };
  return worst;
}

// The best score of each game stays in this browser. A browser may block storage, and then there is no best score.
// The interview has no score: lib/progress.ts keeps the points that were made.
const KEY = "trainer-best";
export type Best = Partial<Record<GameId, number>>;
export function readBest(): Best {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; }
}
export function saveBest(best: Best) {
  try { localStorage.setItem(KEY, JSON.stringify(best)); } catch { /* it lasts for this visit only */ }
}
