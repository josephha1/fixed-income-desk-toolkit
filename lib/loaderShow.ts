// What happens on the opening screen: two candles trade, then settle into the letters J and H.
// Every movement is a recording that CSS plays back. components/LoaderScreen.tsx hands them to the parts,
// and app/styles/loader.css says where each part ends up.
import { follow, recording, type Goals } from "./springs";

export const SHOW = 2.1; // seconds. By then the candles have become the logo and stand still.

/* What the two big candles do. Each pair is [second, place]. Places count down from the top of the logo in
   hundredths of its height, like the numbers in components/Logo.tsx. The last pair is the finished letter. */
const TRADES: Record<"j" | "h", Record<"top" | "bottom" | "high" | "low", Goals>> = {
  j: {
    top: [[0, 42], [0.32, 20], [0.54, 44], [0.77, 10], [1, 40], [1.24, 17]],
    bottom: [[0, 66], [0.32, 66], [0.54, 86], [0.77, 50], [1, 92], [1.24, 78]],
    high: [[0, 30], [0.32, 4], [0.54, 24], [0.77, -8], [1, 20], [1.5, 1.5]],
    low: [[0, 76], [0.32, 82], [0.54, 104], [0.77, 70], [1, 108], [1.24, 74]],
  },
  h: {
    top: [[0, 36], [0.38, 52], [0.61, 8], [0.84, 38], [1.07, -4], [1.29, 13]],
    bottom: [[0, 60], [0.38, 92], [0.61, 60], [0.84, 84], [1.07, 52], [1.29, 77]],
    high: [[0, 24], [0.38, 36], [0.61, -10], [0.84, 20], [1.07, -16], [1.55, 1.5]],
    low: [[0, 72], [0.38, 106], [0.61, 76], [0.84, 100], [1.07, 72], [1.58, 98.5]],
  },
};
const BIRTH = { j: 0.13, h: 0.08 }; // when each candle grows out of the price line
const LAG = 0.05; // a wick hears the news a little later than its body
const BODY = { speed: 23, calm: 0.56 }, WICK = { speed: 19, calm: 0.46 }; // and it is lighter, so it swings longer
const WIDE = 18; // a body, which has round ends

const last = (goals: Goals) => goals[goals.length - 1][1];
/** Plays a path back so that it ends where the CSS puts the finished part. */
const slide = (path: number[], home: number) => recording(path.map((place) => (place - home) / 100));
const plays = (...recordings: string[]) => ({ animationTimingFunction: recordings.join() });

export const CANDLES = (["j", "h"] as const).map((name) => {
  const { top, bottom, high, low } = TRADES[name];
  const kicks: Goals = name === "h" ? [[1.52, -90]] : []; // the rising bar hits the H
  const upper = follow(top, SHOW, { ...BODY, kicks }), lower = follow(bottom, SHOW, { ...BODY, kicks });
  const late = (goals: Goals) => goals.map(([second, place], i) => [i ? second + LAG : 0, place] as [number, number]);
  return {
    name,
    // The two candles stand apart while they trade and come together as letters
    whole: plays(recording(follow([[0, 0], [BIRTH[name], 1]], SHOW, BODY)), recording(follow([[0, 0], [1.24, 1]], SHOW, BODY))),
    parts: {
      high: plays(slide(follow(late(high), SHOW, WICK), last(high))),
      low: plays(slide(follow(late(low), SHOW, WICK), last(low))),
      head: plays(slide(upper, last(top))),
      foot: plays(slide(lower, last(bottom))),
      // The straight part between the round ends slides and stretches
      middle: plays(slide(upper.map((place, i) => (place + lower[i]) / 2), (last(top) + last(bottom)) / 2),
        recording(upper.map((place, i) => Math.max(0, lower[i] - place - WIDE) / (last(bottom) - last(top) - WIDE)))),
    },
  };
});
// The dotted line of the last price starts in the middle and stays with the close of the second candle.
// In the end it drops to the J and shrinks into it, just before the rising bar shoots out.
export const PRICE = plays(slide(follow([[0, 50], [BIRTH.h, TRADES.h.top[0][1]], ...TRADES.h.top.slice(1, -1), [1.27, 57]], SHOW, BODY), 57));
export const RISE = plays(recording(follow([[0, 0], [1.42, 1]], SHOW, { speed: 24, calm: 0.7 })));
// The hook is a quarter ring that turns by 200 degrees. When 58 percent of the turn is done, its tip has just passed the
// lowest point and its other end is about to leave the stem. From then on the first quarter stands still behind it.
const curl = follow([[0, 0], [1.33, 1]], SHOW, { speed: 17, calm: 0.72 });
/** The part of the show at which a path first passes a place. */
const when = (path: number[], place: number) => {
  const i = path.findIndex((here) => here > place);
  return (i - (path[i] - place) / (path[i] - path[i - 1])) / (path.length - 1);
};
/** Off, then on. It lasts the whole show like everything else, because an animation that ends early costs a frame. */
const switchOn = (part: number) => `linear(0 0% ${(part * 100).toFixed(2)}%, 1 ${(part * 100).toFixed(2)}% 100%)`;
export const CURL = plays(recording(curl), switchOn(1.33 / SHOW)), BEND = plays(switchOn(when(curl, 0.58)));
