// The course, in order. The text of each lesson is a Markdown file in docs/lessons, so it also reads well on GitHub.
// This file has no imports, so plain Node can check it: tests/lessons.test.mjs compares it with those files.

export type Lesson = {
  /** The end of its address: /lessons/day-1 */
  slug: string;
  file: string;
  name: string;
  /** What you can do after it. */
  about: string;
  /** Where to try it on this site, best first. */
  tools: string[];
};
export type Stage = { name: string; about: string; lessons: Lesson[] };

export const STAGES: Stage[] = [
  {
    name: "Rates", about: "What the US government pays to borrow, and why desks watch it all day.",
    lessons: [
      { slug: "day-1", file: "day-01.md", name: "Reading the Treasury curve", about: "Know what a yield is, why the curve has a shape and what 2s10s means.", tools: ["/rates"] },
      { slug: "day-2", file: "day-02.md", name: "How the curve moves", about: "Name almost any move with two questions.", tools: ["/time-machine", "/trainer"] },
      { slug: "day-3", file: "day-03.md", name: "Zero rates, forwards and SOFR", about: "Read a forward rate as a breakeven, and see what a floating loan costs.", tools: ["/curve-lab", "/credit"] },
    ],
  },
  {
    name: "Bonds", about: "What a bond is worth, and how much a small move in yields costs.",
    lessons: [
      { slug: "day-4", file: "day-04.md", name: "Pricing a bond", about: "Turn a list of payments into a price.", tools: ["/bond-lab"] },
      { slug: "day-5", file: "day-05.md", name: "Risk and spreads", about: "Put a dollar figure on risk, and measure what a company pays over Treasuries.", tools: ["/bond-lab"] },
    ],
  },
  {
    name: "Trade ideas", about: "Finding something worth buying, and saying why in a few sentences.",
    lessons: [
      { slug: "day-6", file: "day-06.md", name: "Relative value", about: "Find a bond that looks cheap, then ask what is wrong with it.", tools: ["/relative-value"] },
      { slug: "day-7", file: "day-07.md", name: "The morning brief", about: "Say what moved and why it matters, and pitch a trade in four parts.", tools: ["/brief"] },
      { slug: "profit", file: "profit.md", name: "What a trade was really paid for", about: "Split a profit into carry, roll-down, the move and the bend.", tools: ["/paper-desk"] },
    ],
  },
  {
    name: "Buyouts", about: "How a company is bought with borrowed money, and who gets paid first.",
    lessons: [
      { slug: "day-8", file: "day-08.md", name: "Sources and uses", about: "Make both sides of a deal match, and rank who gets paid back first.", tools: ["/deal-lab"] },
      { slug: "day-9", file: "day-09.md", name: "Cash flow and the sweep", about: "Follow cash from earnings to the lenders.", tools: ["/deal-lab"] },
      { slug: "day-10", file: "day-10.md", name: "Credit statistics, returns and covenants", about: "Read a deal the way a lender does, then the way an owner does.", tools: ["/deal-lab"] },
    ],
  },
  {
    name: "Lending", about: "What happens when a plan goes wrong, and whether to lend at all.",
    lessons: [
      { slug: "day-11", file: "day-11.md", name: "What breaks first", about: "Put a deal under stress and see which limit goes first.", tools: ["/deal-lab"] },
      { slug: "day-12", file: "day-12.md", name: "The credit memo", about: "Decide whether to lend, and defend the decision with numbers.", tools: ["/deal-lab?t=memo", "/credit"] },
    ],
  },
  {
    name: "Proof", about: "How to know that a number is right, and that a forecast often is not.",
    lessons: [
      { slug: "day-13", file: "day-13.md", name: "How to test and read this codebase", about: "Follow any number on this site back to the line that made it.", tools: ["/methodology"] },
      { slug: "day-14", file: "day-14.md", name: "Candles, inflation and old predictions", about: "Read a candle, split a yield in two and check a forecast against what came.", tools: ["/charts", "/trainer", "/news"] },
      { slug: "projections", file: "projections.md", name: "What is priced in, and what is not known", about: "Tell a breakeven from a forecast, and give a range instead of a number.", tools: ["/projections"] },
    ],
  },
];
export const LESSONS = STAGES.flatMap((stage) => stage.lessons);
const DAYS = LESSONS.filter((lesson) => lesson.slug.startsWith("day-")).length;

/** "Day 3 of 14", or "Extra lesson" for the ones that are not a day. */
export function dayOf({ slug }: Lesson) {
  return slug.startsWith("day-") ? `Day ${slug.slice(4)} of ${DAYS}` : "Extra lesson";
}
/** A length in minutes of reading, in words. */
export const minutes = (length: number) => { const n = Math.max(1, Math.round(length)); return `${n} minute${n > 1 ? "s" : ""}`; };
