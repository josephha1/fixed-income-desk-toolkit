// Small sums that a desk interview may ask, with the working. The game is "Desk math" on /trainer, and components/GameSum.tsx draws it.
// This file has no imports, so plain Node can test it: tests/deskMath.test.mjs.
//
// Yields are kept as whole basis points (498 means 4.98%), because whole numbers add up exactly.
// Yields, slopes and SOFR are real and dated, and every question uses at least one of them.
// Positions, bonds and loans are made up, and each question says so.

/** One weekly close: the day, then the 2-year and 10-year yields in basis points. */
export type Close = { date: string; two: number; ten: number };
/** SOFR on one day, in basis points. */
export type Overnight = { date: string; rate: number };
export type Facts = { closes: Close[]; /** One number a week, oldest first. */ sofr: Overnight[] };

/** slip says what went wrong when a wrong answer is picked. The right answer has none. */
export type Answer = { text: string; slip: string };
/** What the drawing beside the question shows. The unknown part stays hidden until the answer. */
export type Picture =
  | { type: "ruler"; from: number; to: number; names: [string, string]; gap: string; asks: "gap" | "end" }
  | { type: "blocks"; count: number; each: string; total: string; asks: "count" | "total" }
  | { type: "part"; cells: number; filled: number; whole: string; piece: string };
export type Sum = {
  kind: Kind; ask: string; source: string;
  answers: Answer[]; right: number;
  working: string[]; picture: Picture;
};
type Random = () => number;
type Draft = Omit<Sum, "kind" | "answers" | "right"> & { right: string; wrong: [text: string, slip: string][] };

const pick = <T>(list: readonly T[], random: Random) => list[Math.floor(random() * list.length)];
const between = (low: number, high: number, random: Random) => low + Math.floor(random() * (high - low + 1));

const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");
/** At most three decimals, and no zeros at the end. */
const plain = (n: number) => String(Math.round(Math.abs(n) * 1000) / 1000);
const group = (n: number) => Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 3 });
const pct = (bp: number) => `${(bp / 100).toFixed(2)}%`;
const move = (bp: number) => `${sign(bp)}${group(bp)} bp`;
const dollars = (n: number) => `$${group(n)}`;
const result = (n: number) => `${sign(n)}$${group(n)}`;
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Dollars that $1 million of a new bond loses when its yield rises 1 bp. A new bond's coupon equals its yield, so its price is 100. */
export function dv01PerMillion(yieldBp: number, years: number): number {
  const y = yieldBp / 10_000;
  return ((1 - (1 + y / 2) ** (-2 * years)) / y) * 100;
}

/** Two weekly numbers, one to `apart` weeks apart, whose change lies between low and high and is a multiple of `step`. */
function pair<T>(list: T[], size: (a: T, b: T) => number, [low, high]: [number, number], random: Random, { step = 1, apart = 13 } = {}): [T, T] {
  for (;;) {
    const b = between(apart, list.length - 1, random), a = b - between(1, apart, random);
    const change = Math.abs(size(list[a], list[b]));
    if (change >= low && change <= high && change % step === 0) return [list[a], list[b]];
  }
}

/** The price of a bond with ten years left whose coupon was set at yield `was`, once it yields `now`. Per 100 of face value. */
export function priceAfter(was: number, now: number): number {
  const half = now / 20_000, shrink = (1 + half) ** -20;
  return ((was / 20_000) * (1 - shrink) / half + shrink) * 100;
}

const TENORS = [["two", "2-year"], ["ten", "10-year"]] as const;

const REAL = "Real closing yields from the US Treasury.";
const MADE_UP = "The position is made up.";

const RULES = {
  points({ closes }: Facts, random: Random): Draft {
    const [tenor, name] = pick(TENORS, random);
    const [a, b] = pair(closes, (x, y) => y[tenor] - x[tenor], [3, 90], random);
    const from = a[tenor], to = b[tenor], change = to - from, rose = change > 0;
    return {
      ask: `The ${name} yield went from ${pct(from)} on ${day(a.date)} to ${pct(to)} on ${day(b.date)}. How many basis points is that?`,
      source: REAL,
      right: move(change),
      wrong: [
        [move(-change), `The yield ${rose ? "rose" : "fell"}, so the change is ${rose ? "positive" : "negative"}.`],
        [move(change * 10), "That is ten times too many. One basis point is 0.01%."],
        [move(change / 10), "That is ten times too few. One basis point is 0.01%."],
      ],
      working: [`${pct(to)} − ${pct(from)} = ${sign(change)}${pct(Math.abs(change))}`, `One basis point is 0.01%, so ${pct(Math.abs(change))} is ${Math.abs(change)} bp.`],
      picture: { type: "ruler", from, to, names: [day(a.date), day(b.date)], gap: move(change), asks: "gap" },
    };
  },

  slope({ closes }: Facts, random: Random): Draft {
    let week = pick(closes, random);
    while (Math.abs(week.ten - week.two) < 3) week = pick(closes, random);
    const { two, ten } = week, gap = ten - two;
    return {
      ask: `On ${day(week.date)} the 2-year yield was ${pct(two)} and the 10-year ${pct(ten)}. What was 2s10s?`,
      source: REAL,
      right: move(gap),
      wrong: [
        [move(-gap), "That is the 2-year minus the 10-year. 2s10s is the other way round."],
        [move(gap / 100), "That is the gap in percentage points. Times 100, it is in basis points."],
        [move(ten + two), "That adds the two yields. A slope is the difference between them."],
      ],
      working: [
        "2s10s is the 10-year yield minus the 2-year yield.", `${pct(ten)} − ${pct(two)} = ${sign(gap)}${pct(Math.abs(gap))}`,
        `That is ${move(gap)}, so the curve ${gap > 0 ? "sloped up" : "was inverted"}.`,
      ],
      picture: { type: "ruler", from: two, to: ten, names: ["2-year", "10-year"], gap: move(gap), asks: "gap" },
    };
  },

  dv01({ closes }: Facts, random: Random): Draft {
    const [tenor, name] = pick(TENORS, random);
    const [a, b] = pair(closes, (x, y) => y[tenor] - x[tenor], [2, 15], random, { apart: 1 });
    const change = b[tenor] - a[tenor], rose = change > 0, bp = Math.abs(change);
    const each = between(10, 120, random) * 100, total = -each * change;
    return {
      ask: `The ${name} yield ${rose ? "rose" : "fell"} ${bp} bp in the week to ${day(b.date)}. You owned ${name} notes with a DV01 of ${dollars(each)}. What did you make or lose?`,
      source: `The yield move is real. ${MADE_UP}`,
      right: result(total),
      wrong: [
        [result(-total), rose ? "When yields rise, bond prices fall, so an owner loses." : "When yields fall, bond prices rise, so an owner gains."],
        [result(total / bp), `That is for a move of 1 bp. Yields moved ${bp}.`],
        [result(total * 10), `That is ten times too much. ${bp} bp is ${bp} times the DV01.`],
      ],
      working: [`DV01 is what 1 bp is worth: ${dollars(each)}.`, `${bp} × ${dollars(each)} = ${dollars(total)}`, `Yields ${rose ? "rose, so prices fell and the owner loses" : "fell, so prices rose and the owner gains"}.`],
      picture: { type: "blocks", count: bp, each: dollars(each), total: result(total), asks: "total" },
    };
  },

  duration({ closes }: Facts, random: Random): Draft {
    const [tenor, name] = pick(TENORS, random);
    const [a, b] = pair(closes, (x, y) => y[tenor] - x[tenor], [10, 100], random, { step: 10 });
    const change = b[tenor] - a[tenor], rose = change > 0, bp = Math.abs(change);
    const tenths = tenor === "two" ? between(15, 30, random) : between(60, 95, random);
    const full = plain(tenths / 10), size = (tenths * bp) / 1000, way = rose ? -1 : 1;
    const price = (n: number) => `${sign(n)}${plain(n)}%`;
    return {
      ask: `The ${name} yield ${rose ? "rose" : "fell"} ${bp} bp between ${day(a.date)} and ${day(b.date)}. A bond with a duration of ${full} moved with it. Roughly how much did its price change?`,
      source: "The yield move is real. The bond is made up.",
      right: price(size * way),
      wrong: [
        [price(-size * way), `Yields ${rose ? "rose" : "fell"}, so the price ${rose ? "falls" : "rises"}. They move in opposite directions.`],
        [price(size * 10 * way), "That is ten times too much. 100 bp is one percentage point."],
        bp === 100 ? [price((size / 10) * way), "That is for a move of 10 bp."] : [price((tenths / 10) * way), `That is for a full point, 100 bp. Yields moved ${bp}.`],
      ],
      working: [
        `Duration ${full} means about ${full}% of the price for every 100 bp.`, `${full}% × ${bp} ÷ 100 = ${plain(size)}%`,
        `Yields ${rose ? "rose, so the price falls. The real fall is a little smaller" : "fell, so the price rises. The real rise is a little larger"}, because of convexity.`,
      ],
      picture: { type: "part", cells: 10, filled: bp / 10, whole: `100 bp: ${full}%`, piece: `${bp} bp: ${plain(size)}%` },
    };
  },

  loan({ sofr: list }: Facts, random: Random): Draft {
    const sofr = list[list.length - 1];
    const margin = between(8, 20, random) * 25, rate = sofr.rate + margin;
    return {
      ask: `SOFR was ${pct(sofr.rate)} on ${day(sofr.date)}. A loan pays SOFR plus ${margin} bp. What rate does the borrower pay?`,
      source: "SOFR is real, from the New York Fed. The loan is made up.",
      right: pct(rate),
      wrong: [
        [pct(sofr.rate + margin / 10), `That reads ${margin} bp as ${plain(margin / 1000)}%. It is ${pct(margin)}.`],
        [pct(margin), "That is only the margin. The borrower pays SOFR as well."],
        [pct(Math.abs(sofr.rate - margin)), "That takes one away from the other. The margin comes on top of SOFR."],
      ],
      working: [`${margin} bp is ${pct(margin)}.`, `${pct(sofr.rate)} + ${pct(margin)} = ${pct(rate)}`, "When SOFR moves, the borrower's rate moves with it."],
      picture: { type: "ruler", from: sofr.rate, to: rate, names: ["SOFR", "The loan"], gap: move(margin), asks: "end" },
    };
  },

  spread({ closes }: Facts, random: Random): Draft {
    const { date, ten } = closes[closes.length - 1], spread = between(60, 480, random), company = ten + spread;
    return {
      ask: `A 10-year company bond yields ${pct(company)}. The 10-year Treasury yielded ${pct(ten)} on ${day(date)}. What is the spread?`,
      source: "The Treasury yield is real. The company bond is made up.",
      right: `${spread} bp`,
      wrong: [
        [`${plain(spread / 100)} bp`, "That is the gap in percentage points. Times 100, it is in basis points."],
        [`${group(company + ten)} bp`, "That adds the two yields. A spread is the difference between them."],
        [`${group(spread * 10)} bp`, "That is ten times too much. One basis point is 0.01%."],
      ],
      working: ["Spread is the extra yield for lending to the company.", `${pct(company)} − ${pct(ten)} = ${pct(spread)}`, `${pct(spread)} is ${spread} bp.`],
      picture: { type: "ruler", from: ten, to: company, names: ["Treasury", "Company"], gap: `${spread} bp`, asks: "gap" },
    };
  },

  hedge({ closes }: Facts, random: Random): Draft {
    const { date, ten } = closes[closes.length - 1], each = Math.round(dv01PerMillion(ten, 10));
    const dv01 = between(20, 120, random) * 100, millions = dv01 / each;
    const say = (n: number) => `$${n.toFixed(1)} million`;
    return {
      ask: `Your bonds have a DV01 of ${dollars(dv01)}. $1 million of a new 10-year Treasury has a DV01 of ${dollars(each)}. How much of it do you sell short to hedge?`,
      source: `The Treasury DV01 is worked out from the real ${pct(ten)} yield on ${day(date)}. ${MADE_UP}`,
      right: say(millions),
      wrong: [
        [say(millions * 10), "That is ten times too much. Divide one DV01 by the other."],
        [say(millions / 10), "That is ten times too little. Divide one DV01 by the other."],
        [say((dv01 * each) / 1e6), "That multiplies the two. Divide your DV01 by the DV01 of $1 million."],
      ],
      working: [
        "A hedge must gain what your bonds lose for each basis point.", `${dollars(dv01)} ÷ ${dollars(each)} = ${millions.toFixed(1)}`,
        `So sell short ${say(millions)}. It covers a move where all yields change by the same amount.`,
      ],
      picture: { type: "blocks", count: millions, each: dollars(each), total: dollars(dv01), asks: "count" },
    };
  },

  steepener({ closes }: Facts, random: Random): Draft {
    const slope = (c: Close) => c.ten - c.two;
    const [a, b] = pair(closes, (x, y) => slope(y) - slope(x), [3, 25], random);
    const change = slope(b) - slope(a), size = Math.abs(change), each = pick([1000, 2000, 5000, 10_000], random), total = change * each;
    return {
      ask: `A steepener has a DV01 of ${dollars(each)} on each side. 2s10s went from ${move(slope(a)) || "0 bp"} on ${day(a.date)} to ${move(slope(b)) || "0 bp"} on ${day(b.date)}. What did it make or lose?`,
      source: "The yields are real. The trade is made up.",
      right: result(total),
      wrong: [
        [result(-total), `The gap got ${change > 0 ? "wider, so a steepener gains" : "narrower, so a steepener loses"}.`],
        [result(total * 2), `That counts both sides. Only the gap matters, and it moved ${size} bp.`],
        [result(total / size), `That is for 1 bp. The gap moved ${size} bp.`],
      ],
      working: ["A steepener owns the 2-year and is short the 10-year. It gains when the gap widens.", `2s10s moved ${move(change)}.`, `${size} × ${dollars(each)} = ${dollars(total)}, a ${change > 0 ? "gain" : "loss"}.`],
      picture: { type: "blocks", count: size, each: dollars(each), total: result(total), asks: "total" },
    };
  },

  ticks({ closes }: Facts, random: Random): Draft {
    // A real move whose new price lies on an easy tick: 4, 8, 12 and so on
    let a: Close, b: Close, eighths = 0, exact = 0;
    do {
      [a, b] = pair(closes, (x, y) => y.ten - x.ten, [3, 90], random);
      exact = priceAfter(a.ten, b.ten) * 8;
      eighths = Math.round(exact);
    } while (Math.abs(exact - eighths) > 0.06 || eighths % 8 === 0);
    const whole = Math.floor(eighths / 8), ticks = (eighths % 8) * 4;
    // At least two decimals, and a third one only when it is needed
    const price = (n: number) => n.toFixed(3).replace(/0$/, "");
    return {
      ask: `A 10-year Treasury sold at 100 on ${day(a.date)}, when it yielded ${pct(a.ten)}. At ${pct(b.ten)}, the yield on ${day(b.date)}, it is worth about ${whole}-${String(ticks).padStart(2, "0")}. What is that price in decimals?`,
      source: "Both yields are real. The price is worked out from them, as if ten years were still left.",
      right: price(whole + ticks / 32),
      wrong: [
        [price(whole + ticks / 100), "The number after the dash counts 32nds, not hundredths."],
        [price(whole + ticks / 64), "That divides by 64. One tick is one 32nd."],
        [price(whole + ticks / 10), "That reads the ticks as tenths. They are 32nds."],
      ],
      working: ["Treasury prices are quoted in 32nds of a point.", `${ticks} ÷ 32 = ${plain(ticks / 32)}`, `So ${whole}-${String(ticks).padStart(2, "0")} is ${price(whole + ticks / 32)}, per 100 of face value.`],
      picture: { type: "part", cells: 32, filled: ticks, whole: "One point: 32 ticks", piece: `${ticks} ticks: ${plain(ticks / 32)}` },
    };
  },

  interest({ sofr }: Facts, random: Random): Draft {
    const [a, b] = pair(sofr, (x, y) => y.rate - x.rate, [5, 100], random, { step: 5 });
    const rose = b.rate > a.rate, bp = Math.abs(b.rate - a.rate);
    const millions = pick([1, 2, 4, 5, 10, 20, 50, 100], random), extra = millions * 100 * bp;
    return {
      ask: `SOFR ${rose ? "rose" : "fell"} ${bp} bp between ${day(a.date)} and ${day(b.date)}. A company owes $${millions} million, and its rate follows SOFR. How much ${rose ? "more" : "less"} interest is that in a year?`,
      source: "SOFR is real, from the New York Fed. The company is made up.",
      right: dollars(extra),
      wrong: [
        [dollars(extra * 10), `That is ${plain(bp / 10)}%. ${bp} bp is ${plain(bp / 100)}%.`],
        [dollars(extra / 10), `That is ${plain(bp / 1000)}%. ${bp} bp is ${plain(bp / 100)}%.`],
        [dollars(extra * 100), `That is ${bp}%. ${bp} bp is ${plain(bp / 100)}%.`],
      ],
      working: [`${bp} bp is ${plain(bp / 100)}%.`, `$${group(millions * 1e6)} × ${plain(bp / 100)}% = ${dollars(extra)}`],
      picture: { type: "part", cells: 20, filled: bp / 5, whole: `100 bp: ${dollars(millions * 10_000)}`, piece: `${bp} bp: ${dollars(extra)}` },
    };
  },
};
export type Kind = keyof typeof RULES;
export const KINDS = Object.keys(RULES) as Kind[];

/** What to practise after a mistake, for each kind of sum. */
export const SUM_SKILLS: Record<Kind, { name: string; tip: string; href: string; link: string }> = {
  points: { name: "Percent into basis points", tip: "0.01% is one basis point. Move the decimal point two places: 0.25% is 25 bp.", href: "/glossary?word=basis-point", link: "Look up basis point" },
  slope: { name: "The slope of the curve", tip: "2s10s is always the long yield minus the short one: the 10-year minus the 2-year. Below zero, the curve is inverted.", href: "/rates", link: "See the curve today" },
  dv01: { name: "DV01", tip: "Multiply the basis points by the DV01. An owner loses when yields rise and gains when they fall.", href: "/bond-lab", link: "Move the yield in the bond lab" },
  duration: { name: "Duration", tip: "Duration is roughly the percent a price moves for 1%, which is 100 bp. For 50 bp, take half.", href: "/bond-lab", link: "See duration in the bond lab" },
  loan: { name: "SOFR plus a margin", tip: "Turn the margin into percent first, then add it: 350 bp is 3.50%.", href: "/credit", link: "See SOFR on the credit page" },
  spread: { name: "Spread", tip: "The company's yield minus the Treasury's, in basis points. It is what a lender earns for the risk.", href: "/relative-value", link: "Compare spreads in relative value" },
  hedge: { name: "Hedging with DV01", tip: "Divide the DV01 you own by the DV01 of $1 million of the hedge. That is how many millions to sell short.", href: "/glossary?word=hedge", link: "Look up hedge" },
  steepener: { name: "Steepeners", tip: "Only the change of the gap counts, times the DV01 of one side. A wider gap is a gain.", href: "/glossary?word=steepener", link: "Look up steepener" },
  ticks: { name: "Prices in 32nds", tip: "The number after the dash counts 32nds. 16 is a half, 8 is a quarter and 4 is 0.125.", href: "/glossary?word=price", link: "Look up price" },
  interest: { name: "Interest on a floating loan", tip: "1% of $1 million is $10,000 a year, so one basis point of it is $100.", href: "/deal-lab", link: "See a company pay floating interest" },
};

/** Draws a question of one kind. It tries again in the rare case that two answers read the same. */
export function makeSum(kind: Kind, facts: Facts, random: Random = Math.random): Sum {
  for (;;) {
    const { right, wrong, ...rest } = RULES[kind](facts, random);
    if (new Set([right, ...wrong.map(([text]) => text)]).size < 4) continue;
    const answers = [{ text: right, slip: "" }, ...wrong.map(([text, slip]) => ({ text, slip }))];
    for (let i = answers.length - 1; i > 0; i--) { // shuffle
      const j = Math.floor(random() * (i + 1));
      [answers[i], answers[j]] = [answers[j], answers[i]];
    }
    return { kind, ...rest, answers, right: answers.findIndex((a) => !a.slip) };
  }
}
