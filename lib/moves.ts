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
