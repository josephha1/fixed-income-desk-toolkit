// The interview on /trainer. This file has no imports, so plain Node can test it: tests/interview.test.mjs.
// What a visitor said is kept beside the lessons they finished, in lib/progress.ts. The mark "day-3-q1" is a question they
// answered, and "day-3-q1:2" says that they made the second point of a strong answer.

/** A question, and the points that a strong answer makes. */
export type Talk = { id: string; ask: string; points: string[] };
/** The questions at the end of one lesson. `stage` is the part of the course it belongs to. */
export type Chapter = { slug: string; day: string; name: string; stage: string; talks: Talk[] };

export const SECONDS = 90; // for one answer
export const NUMBERS_FROM = "December 24, 2026"; // the day of the numbers in the lessons

/** Reads the questions at the end of a lesson. Each sentence of a strong answer is one point. */
export function talksIn(markdown: string, slug: string): Talk[] {
  const end = markdown.split(/^# .*interview questions$/im)[1] ?? "";
  const [asks, answers] = end.split("<details>").map((half) => [...half.matchAll(/^\d+\. (.+)$/gm)].map((line) => line[1]));
  return asks.map((ask, i) => ({ id: `${slug}-q${i + 1}`, ask, points: answers[i].split(/(?<=[.?!]) (?=[A-Z])/) }));
}

export const pointsMade = (talk: Talk, marks: string[]) => talk.points.filter((_, i) => marks.includes(`${talk.id}:${i + 1}`)).length;

/** What to ask after this question: the next one that was never answered, or else the one with the largest share of its points missing. */
export function nextOf(talks: Talk[], marks: string[], now?: Talk): Talk {
  const at = talks.findIndex((talk) => talk.id === now?.id), others = [...talks.slice(at + 1), ...talks.slice(0, Math.max(at, 0))];
  const share = (talk: Talk) => pointsMade(talk, marks) / talk.points.length;
  return others.find((talk) => !marks.includes(talk.id)) ?? others.reduce((worst, talk) => (share(talk) < share(worst) ? talk : worst));
}

/** Seconds as a clock shows them: 72 becomes 1:12. */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
