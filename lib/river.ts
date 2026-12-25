// Where the Treasury curve runs on the home page, and the room it leaves for the tools beside it.
// No imports, so plain Node can test it.

const smooth = (f: number) => f * f * (3 - 2 * f);

/** Across is the yield, down is the maturity, both 0 to 100. The line passes through every published yield. */
export function river(values: number[]): (down: number) => number {
  const low = Math.min(...values), high = Math.max(...values), last = values.length - 1;
  return (down) => {
    const place = (down / 100) * last, i = Math.min(last - 1, Math.floor(place));
    return ((values[i] + (values[i + 1] - values[i]) * smooth(place - i) - low) / (high - low || 1)) * 100;
  };
}

const CLEAR = 5.5; // percent of the width that stays free on each side of the line
const LEAST = 25; // the narrowest place a tool fits in
const SPACE = 3; // between two tools on the same side

export type Place = { row: number; from: number; to: number };

/**
 * Shares out `count` tools over as few equal rows as possible, left and right of the line, so that the line never runs
 * behind one of them. The shape of the curve decides: a new curve tomorrow can move a tool to the other side.
 */
export function places(values: number[], count: number): { rows: number; spots: Place[] } {
  const across = river(values);
  for (let rows = Math.ceil(count / 3); ; rows++) {
    const zones = Array.from({ length: rows }, (_, row) => {
      const line = Array.from({ length: 25 }, (_, i) => across(((row + i / 24) / rows) * 100));
      return [[0, Math.min(...line) - CLEAR], [Math.max(...line) + CLEAR, 100]].map(([from, to]) => (
        { row, from, to, holds: Math.max(0, Math.min(3, Math.floor((to - from + SPACE) / (LEAST + SPACE)))) }));
    }).flat();
    let spare = zones.reduce((sum, z) => sum + z.holds, 0) - count;
    if (spare < 0) continue; // more rows make more room
    for (; spare > 0; spare--) zones.reduce((a, b) => (b.holds > a.holds ? b : a)).holds--;
    return {
      rows,
      spots: zones.flatMap(({ row, from, to, holds }) => {
        const width = (to - from - SPACE * (holds - 1)) / holds;
        return Array.from({ length: holds }, (_, i) => ({ row, from: from + i * (width + SPACE), to: from + i * (width + SPACE) + width }));
      }),
    };
  }
}
