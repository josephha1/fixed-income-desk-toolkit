import type { Answer, Question, Skill } from "./quiz";
import type { Move, Week } from "./types";

// Plain-English explanations of the move names that Python assigns.
export const MOVE_MEANING: Record<string, string> = {
  "Bear steepener": "Yields rose, and long yields rose more. Often a sign of worry about inflation or heavy government borrowing.",
  "Bear flattener": "Yields rose, and short yields rose more. Typical when markets expect the Fed to raise rates or keep them high.",
  "Bull steepener": "Yields fell, and short yields fell more. Typical when markets expect the Fed to cut rates.",
  "Bull flattener": "Yields fell, and long yields fell more. Often a sign of slower growth ahead or a rush into long, safe bonds.",
  "Parallel shift up": "The 2-year and 10-year rose by about the same amount, so the curve moved up without changing shape.",
  "Parallel shift down": "The 2-year and 10-year fell by about the same amount, so the curve moved down without changing shape.",
  "Little changed": "Neither the level nor the slope moved by more than normal noise.",
  "Steepener": "The gap widened because short yields fell while long yields rose by a similar amount.",
  "Flattener": "The gap narrowed because short yields rose while long yields fell by a similar amount.",
};

/** The usual meaning, unless the 2-year and 10-year went opposite ways. Then "yields rose" would be wrong. */
export function explainMove({ name, short_bp, long_bp, slope_bp }: Move): string {
  if (short_bp * long_bp >= 0 || !/^(Bear|Bull)/.test(name)) return MOVE_MEANING[name];
  return `The 2-year ${short_bp > 0 ? "rose" : "fell"} while the 10-year ${long_bp > 0 ? "rose" : "fell"}, so the gap ${slope_bp > 0 ? "widened" : "narrowed"}. ` +
    `It counts as ${name.startsWith("Bear") ? "bear because the average of the two rose" : "bull because the average of the two fell"}.`;
}

// The game "Name the move" on /trainer. The answers keep their places: rows are bear and bull, columns are steeper and flatter.
export const MOVES = ["Bear steepener", "Bear flattener", "Bull steepener", "Bull flattener"] as const;
export const QUARTER = 13; // weekly closes in three months
const CLEAR = 15; // basis points. A smaller change of the gap is hard to see on the chart
export type MoveQuestion = Question & { week: number };

export const MOVE_SKILLS: Record<string, Skill> = {
  level: { name: "Bear or bull", tip: "Look at the height of both lines first. Yields up means prices down, and desks call that bear. Yields down is bull.", href: "/glossary?word=price", link: "Read how price and yield are tied" },
  slope: { name: "Steeper or flatter", tip: "Compare the 2-year with the 10-year. If the gap between them got wider it is a steepener, and if it got narrower a flattener.", href: "/glossary?word=steepener", link: "Look up steepener" },
};

/** Weeks whose last three months are a clear example of a move: both yields went the same way, and the gap changed enough to see. */
export function clearWeeks(weeks: Week[], name: string): number[] {
  return weeks.flatMap(({ quarter_move: m }, i) => (m && m.name === name && Math.abs(m.slope_bp) >= CLEAR && m.short_bp * m.long_bp > 0 ? [i] : []));
}

const bp = (n: number) => `${n > 0 ? "+" : n < 0 ? "\u2212" : ""}${Math.abs(n)} bp`;
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Asks for the name of the move over the three months before week i. */
export function moveQuestion(weeks: Week[], i: number): MoveQuestion {
  const { name, short_bp, long_bp, slope_bp } = weeks[i].quarter_move!, rose = short_bp > 0, wider = slope_bp > 0;
  const level = `Both yields ${rose ? "rose, so prices fell. That is a bear move" : "fell, so prices rose. That is a bull move"}.`;
  const slope = `The ${wider === rose ? "10-year" : "2-year"} moved more, so the gap got ${wider ? "wider. That is a steepener" : "narrower. That is a flattener"}.`;
  const answers = MOVES.map((move): Answer => {
    if (move === name) return { text: move, slip: "" };
    const levelRight = move.startsWith(rose ? "Bear" : "Bull"), slopeRight = move.endsWith(wider ? "steepener" : "flattener");
    return {
      text: move, skill: levelRight ? "slope" : "level",
      slip: levelRight ? slope : slopeRight ? level : `Both halves are the other way round: yields ${rose ? "rose" : "fell"}, and the gap got ${wider ? "wider" : "narrower"}.`,
    };
  });
  return {
    kind: name, week: i, answers, right: answers.findIndex((a) => !a.slip),
    ask: "What would a trader call this three-month move?",
    source: `Real closing yields from the US Treasury, ${day(weeks[i - QUARTER].date)} and ${day(weeks[i].date)}.`,
    working: [`The 2-year moved ${bp(short_bp)} and the 10-year ${bp(long_bp)}. ${level}`, `${slope} 2s10s changed by ${bp(slope_bp)}.`, MOVE_MEANING[name]],
  };
}
