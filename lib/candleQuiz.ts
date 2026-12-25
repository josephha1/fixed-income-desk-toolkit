// Questions about one real candle, for the game "Read the candle" on /trainer.
// Every candle is a week or a month from data/candles. Numbers are whole basis points here, because whole numbers subtract exactly.
import type { CandleFile, Row } from "./candles";
import type { Answer, Question, Random, Skill } from "./quiz";

const LINES = {
  "2y": { name: "the 2-year Treasury yield", bond: "2-year Treasury" },
  "10y": { name: "the 10-year Treasury yield", bond: "10-year Treasury" },
  "30y": { name: "the 30-year Treasury yield", bond: "30-year Treasury" },
  "2s10s": { name: "2s10s, the 10-year yield minus the 2-year yield,", bond: "" },
} as const;
export type LineKey = keyof typeof LINES;
export const LINE_KEYS = Object.keys(LINES) as LineKey[];

export type Bar = { line: LineKey; period: "week" | "month"; start: string; end: string; open: number; high: number; low: number; close: number };
/** `measure` is the part of the candle that the answer measures. It is drawn once the question is answered. */
export type CandleQuestion = Question & { bar: Bar; measure?: [from: number, to: number] };
/** quiz.arrange, handed in so that this file needs no imports. */
type Arrange = (right: string, wrong: Answer[], random: Random) => { answers: Answer[]; right: number } | null;

export const CANDLE_SKILLS: Record<string, Skill> = {
  body: { name: "The body", tip: "A filled body began at the bottom and ended at the top. A hollow one began at the top and ended at the bottom. The change is only the body.", href: "/glossary?word=candle", link: "Look up candle" },
  wick: { name: "The thin lines", tip: "They reach the highest and the lowest daily number. The whole candle, from tip to tip, is how far it travelled.", href: "/charts", link: "Take a candle apart on the chart desk" },
  price: { name: "Yield up, price down", tip: "A bond pays fixed amounts. When new bonds pay more, an old one is only worth buying at a lower price.", href: "/bond-lab", link: "Move the yield in the bond lab" },
  slope: { name: "The gap as a candle", tip: "When 2s10s rises, ten years gain on two and the curve gets steeper. When it falls, the curve gets flatter.", href: "/time-machine", link: "See the gap by quarter in the time machine" },
};

/** The weeks and months of one line, in basis points. */
export function bars(file: Pick<CandleFile, "id" | "unit" | "periods">): Bar[] {
  const whole = (n: number) => Math.round(file.unit === "percent" ? n * 100 : n);
  return (["week", "month"] as const).flatMap((period) => (file.periods[period] ?? []).slice(1).map(([start, end, open, high, low, close]: Row) => (
    { line: file.id as LineKey, period, start, end, open: whole(open), high: whole(high), low: whole(low), close: whole(close) })));
}

const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");
const move = (bp: number) => `${sign(bp)}${Math.abs(bp)} bp`;
/** 456 is 4.56%, or 456 bp for a slope. */
export const levelOf = (line: LineKey, bp: number) => (line === "2s10s" ? `${bp < 0 ? "−" : ""}${Math.abs(bp)} bp` : `${(bp / 100).toFixed(2)}%`);
const date = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
export const day = (iso: string) => date(iso, { month: "short", day: "numeric", year: "numeric" });
/** "November 2026", or "the week to Nov 6, 2026". */
export const nameOf = ({ period, start, end }: Bar) => (period === "month" ? date(start, { month: "long", year: "numeric" }) : `the week to ${day(end)}`);

type Part = "open" | "high" | "low" | "close";
type Draft = { ask: string; right: string; wrong: Answer[]; working: string[]; measure?: [number, number] };

const RULES = {
  /** How much did it change? The body. */
  change(bar: Bar): Draft | null {
    const { line, open, high, low, close } = bar, change = close - open, up = change > 0, way = up ? 1 : -1;
    if (Math.abs(change) < 4) return null;
    const farthest = (up ? high : low) - open;
    return {
      ask: `How much did ${LINES[line].name} change in ${nameOf(bar)}?`,
      right: move(change),
      wrong: [
        { text: move(-change), slip: `The candle is ${up ? "filled, so it ended higher" : "hollow, so it ended lower"} than it began.`, skill: "body" },
        { text: move((high - low) * way), slip: "That is the whole candle, from its highest to its lowest number. The change is only the body.", skill: "body" },
        { text: move(farthest), slip: `That runs from where it began to the ${up ? "highest" : "lowest"} number. It did not end there.`, skill: "body" },
        { text: move(change * 10), slip: "That is ten times too much. A step of 0.01% is one basis point.", skill: "body" },
      ],
      working: [`It began at ${levelOf(line, open)} and ended at ${levelOf(line, close)}.`, `The difference is ${move(change)}.`],
      measure: [open, close],
    };
  },

  /** How far did it travel? From tip to tip. */
  range(bar: Bar): Draft | null {
    const { line, open, high, low, close } = bar, top = Math.max(open, close), bottom = Math.min(open, close), size = (n: number) => `${n} bp`;
    if (high - low < 8 || top === bottom) return null;
    return {
      ask: `How far apart were the highest and the lowest number in ${nameOf(bar)}?`,
      right: size(high - low),
      wrong: [
        { text: size(top - bottom), slip: "That is only the body, from where it began to where it ended. The thin lines reach further.", skill: "wick" },
        { text: size(high - bottom), slip: "That leaves out the thin line below the body.", skill: "wick" },
        { text: size(top - low), slip: "That leaves out the thin line above the body.", skill: "wick" },
        { text: size(high - low - (top - bottom)), slip: "That is only the thin lines. The body is part of the way too.", skill: "wick" },
        { text: size((high - low) * 10), slip: "That is ten times too much. A step of 0.01% is one basis point.", skill: "wick" },
      ].filter((w) => w.text !== "0 bp"),
      working: [`The highest number was ${levelOf(line, high)} and the lowest ${levelOf(line, low)}.`, `The difference is ${size(high - low)}. The body is shorter, because it only counts where it began and where it ended.`],
      measure: [low, high],
    };
  },

  /** Which of the four numbers is it? */
  level(bar: Bar, random: Random): Draft | null {
    const { line, open, high, low, close } = bar, up = close > open;
    const sorted = [open, high, low, close].sort((a, b) => a - b);
    if (sorted.some((n, i) => i > 0 && n - sorted[i - 1] < 2)) return null; // four numbers that can be told apart
    const parts: Part[] = ["open", "close", "high", "low"], asked = parts[Math.floor(random() * 4)], kind = up ? "filled" : "hollow";
    const what = { open: "where it began", close: "where it ended", high: "the highest number", low: "the lowest number" };
    const find = {
      open: `The candle is ${kind}, so it began at the ${up ? "bottom" : "top"} of the body.`, close: `The candle is ${kind}, so it ended at the ${up ? "top" : "bottom"} of the body.`,
      high: "The highest number is the top of the thin line.", low: "The lowest number is the bottom of the thin line.",
    };
    const name = LINES[line].name, when = nameOf(bar);
    return {
      ask: { open: `Where was ${name} just before ${when} began?`, close: `Where was ${name} at the end of ${when}?`, high: `What was the highest number for ${name} in ${when}?`, low: `What was the lowest number for ${name} in ${when}?` }[asked],
      right: levelOf(line, bar[asked]),
      wrong: parts.filter((p) => p !== asked).map((p) => ({ text: levelOf(line, bar[p]), slip: `That is ${what[p]}. ${find[asked]}`, skill: asked === "open" || asked === "close" ? "body" : "wick" })),
      working: [find[asked], `It began at ${levelOf(line, open)} and ended at ${levelOf(line, close)}. On the way it reached ${levelOf(line, high)} and ${levelOf(line, low)}.`],
    };
  },

  /** What did that do to the price of the bond? */
  price(bar: Bar): Draft | null {
    const { line, open, close } = bar, rose = close > open;
    if (line === "2s10s" || Math.abs(close - open) < 6) return null;
    const say = (priceRose: boolean, yieldRose: boolean) => `It ${priceRose ? "rose" : "fell"}, because the yield ${yieldRose ? "rose" : "fell"}`;
    const seen = `The candle is ${rose ? "filled" : "hollow"}, so the yield ${rose ? "rose" : "fell"}`;
    return {
      ask: `What happened to the price of a ${LINES[line].bond} in ${nameOf(bar)}?`,
      right: say(!rose, rose),
      wrong: [
        { text: say(rose, rose), slip: `The yield did ${rose ? "rise" : "fall"}, but the price goes the other way.`, skill: "price" },
        { text: say(rose, !rose), slip: `Those two do go together, but not here. ${seen}.`, skill: "body" },
        { text: say(!rose, !rose), slip: `The price did ${rose ? "fall" : "rise"}, but for the opposite reason. ${seen}.`, skill: "price" },
      ],
      working: [`${seen}, from ${levelOf(line, open)} to ${levelOf(line, close)}.`, `A bond pays fixed amounts, so its price has to ${rose ? "fall" : "rise"} for its yield to ${rose ? "rise" : "fall"}.`],
      measure: [open, close],
    };
  },

  /** What did the gap say about the curve? */
  curve(bar: Bar): Draft | null {
    const { line, open, close } = bar, rose = close > open;
    if (line !== "2s10s" || Math.abs(close - open) < 4) return null;
    const say = (up: boolean, steeper: boolean) => `2s10s ${up ? "rose" : "fell"}, so it got ${steeper ? "steeper" : "flatter"}`;
    const seen = `The candle is ${rose ? "filled" : "hollow"}, so 2s10s ${rose ? "rose" : "fell"}`;
    return {
      ask: `This candle shows 2s10s, the 10-year yield minus the 2-year yield. What did the curve do in ${nameOf(bar)}?`,
      right: say(rose, rose),
      wrong: [
        { text: say(rose, !rose), slip: `2s10s did ${rose ? "rise" : "fall"}. That makes the curve ${rose ? "steeper" : "flatter"}.`, skill: "slope" },
        { text: say(!rose, !rose), slip: `Those two do go together, but not here. ${seen}.`, skill: "body" },
        { text: say(!rose, rose), slip: `It did get ${rose ? "steeper" : "flatter"}, but because 2s10s ${rose ? "rose" : "fell"}.`, skill: "slope" },
      ],
      working: [`${seen}, from ${levelOf(line, open)} to ${levelOf(line, close)}.`, `Ten years ${rose ? "gained on" : "lost ground to"} two years, which makes the curve ${rose ? "steeper" : "flatter"}.`],
      measure: [open, close],
    };
  },
};
export type CandleKind = keyof typeof RULES;
export const CANDLE_KINDS = Object.keys(RULES) as CandleKind[];

/** A question of one kind about a random candle. It keeps drawing until a candle suits the question. */
export function candleQuestion(kind: CandleKind, all: Bar[], arrange: Arrange, random: Random): CandleQuestion {
  for (;;) {
    const bar = all[Math.floor(random() * all.length)], draft = RULES[kind](bar, random);
    const set = draft && arrange(draft.right, draft.wrong, random);
    if (!draft || !set) continue;
    const { ask, working, measure } = draft;
    return { kind, ask, ...set, working, measure, bar, source: `Real daily numbers from the US Treasury, ${day(bar.start)} to ${day(bar.end)}.` };
  }
}
