// Example futures for the fan chart, made from the same pieces as every_future() in analytics/projections.py.
// They only show the idea. The bands on the chart are always the figures from Python.
const BLOCK = 13; // weeks

/** A small random number generator. The same seed always gives the same numbers. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Each path is the total change in the yield after 0, 1, 2 ... `weeks` weeks. */
export function samplePaths(history: number[], weeks: number, count: number, seed: number): number[][] {
  const average = (history[history.length - 1] - history[0]) / (history.length - 1);
  // The yield with its average weekly change taken out, so an old trend is not carried forward
  const level = history.map((value, week) => value - history[0] - average * week);
  const random = seeded(seed), starts = level.length - BLOCK;

  return Array.from({ length: count }, () => {
    const path = [0];
    while (path.length <= weeks) {
      const total = path[path.length - 1], start = Math.floor(random() * starts);
      for (let step = 1; step <= BLOCK && path.length <= weeks; step++) {
        path.push(total + level[start + step] - level[start]);
      }
    }
    return path;
  });
}
