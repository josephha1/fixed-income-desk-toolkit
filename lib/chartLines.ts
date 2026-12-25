// The words of the chart desk: what each line is, and what happened on the days that carry a flag.
import type { LineId } from "./candles";

export type LineInfo = {
  id: LineId;
  /** The short name on the round seal and on the wall of small charts. */
  tag: string;
  name: string;
  group: "Treasury yields" | "Slopes" | "Cash" | "Inflation" | "Credit";
  /** What it is, for someone who has never heard of it. */
  about: string;
  /** What it means when a candle closes above or below its open. */
  up: string;
  down: string;
  /** What one number inside a candle stands for. */
  each: "day" | "week" | "month";
  source: string;
  link: string;
};

const TREASURY = {
  each: "day", source: "US Treasury, daily par yield curve",
  link: "https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics",
} as const;
const YIELD = { ...TREASURY, group: "Treasury yields", up: "Yield rose, so bond prices fell", down: "Yield fell, so bond prices rose" } as const;
const SLOPE = { ...TREASURY, group: "Slopes", up: "Gap rose, so the curve got steeper", down: "Gap fell, so the curve got flatter" } as const;
const DISTRESS = {
  group: "Credit", each: "week", up: "Index rose, so there was more stress", down: "Index fell, so there was less stress",
  source: "New York Fed, Corporate Bond Market Distress Index", link: "https://www.newyorkfed.org/research/policy/cmdi",
} as const;

export const LINES: LineInfo[] = [
  { ...YIELD, id: "3m", tag: "3M", name: "3-month Treasury", about: "What the US government pays to borrow for three months. It stays close to the rate the Fed sets." },
  { ...YIELD, id: "2y", tag: "2Y", name: "2-year Treasury", about: "What the US government pays to borrow for two years. It moves with what investors expect the Fed to do next." },
  { ...YIELD, id: "5y", tag: "5Y", name: "5-year Treasury", about: "What the US government pays to borrow for five years, the middle of the curve." },
  { ...YIELD, id: "10y", tag: "10Y", name: "10-year Treasury", about: "What the US government pays to borrow for ten years. Mortgages and most company bonds are priced from it." },
  { ...YIELD, id: "30y", tag: "30Y", name: "30-year Treasury", about: "What the US government pays to borrow for thirty years, its longest loan." },
  { ...SLOPE, id: "2s10s", tag: "2s10s", name: "2s10s slope", about: "The 10-year yield minus the 2-year yield. Below zero, short loans pay more than long ones. Desks then call the curve inverted." },
  { ...SLOPE, id: "5s30s", tag: "5s30s", name: "5s30s slope", about: "The 30-year yield minus the 5-year yield. It is the extra pay for lending for a very long time." },
  {
    id: "sofr", tag: "SOFR", name: "SOFR", group: "Cash", each: "day", about: "What it costs to borrow cash overnight with Treasuries as the guarantee. Many company loans are priced from it.",
    up: "Rate rose, so cash cost more", down: "Rate fell, so cash cost less",
    source: "New York Fed, Secured Overnight Financing Rate", link: "https://www.newyorkfed.org/markets/reference-rates/sofr",
  },
  { ...TREASURY, id: "real10y", tag: "Real", name: "10-year real yield", group: "Inflation", about: "The yield on 10-year Treasuries that grow with inflation, called TIPS. It is what a lender earns on top of inflation.", up: "Real yield rose, so TIPS prices fell", down: "Real yield fell, so TIPS prices rose", source: "US Treasury, daily par real yield curve" },
  { ...TREASURY, id: "breakeven10y", tag: "Infl", name: "10-year breakeven inflation", group: "Inflation", about: "The 10-year yield minus the 10-year real yield. If inflation averages this much, both kinds of Treasury earn the same.", up: "The market priced in more inflation", down: "The market priced in less inflation", source: "US Treasury, one par curve minus the other" },
  {
    id: "spread", tag: "Corp", name: "Corporate bond spread", group: "Credit", each: "month", about: "How much more companies pay to borrow than the US government, on average.",
    up: "Spread rose, so companies paid more", down: "Spread fell, so companies paid less",
    source: "Federal Reserve Board staff, monthly average", link: "https://www.federalreserve.gov/econres/notes/feds-notes/updating-the-recession-risk-and-the-excess-bond-premium-20161006.html",
  },
  { ...DISTRESS, id: "distress-ig", tag: "IG", name: "Investment grade distress", about: "How strained the market for safer company bonds is. Zero is calm and one is severe distress." },
  { ...DISTRESS, id: "distress-hy", tag: "HY", name: "High yield distress", about: "How strained the market for riskier company bonds is. Zero is calm and one is severe distress." },
];
export const GROUPS = [...new Set(LINES.map((line) => line.group))];

/** Why a line has no candles for a period. */
export const MISSING: Record<LineInfo["each"], string> = {
  day: "",
  week: "This index has one number a week. A weekly candle would hold a single number, so the shortest candle here is a month.",
  month: "This line has one number a month. A monthly candle would hold a single number, so the shortest candle here is a quarter.",
};

/**
 * Days that carry a flag. Each story was checked against the page in `source`.
 * When something happened after the market closed, the date is the next trading day, because that is the candle it moved.
 */
export type Event = { date: string; name: string; story: string; source: string; /** Only for these lines. */ only?: LineId[] };
const CURVE: LineId[] = ["2y", "10y", "2s10s"];
const FED = "https://www.federalreserve.gov/newsevents/pressreleases/";
const BALANCE = "https://www.federalreserve.gov/monetarypolicy/timeline-balance-sheet-policies.htm";
export const EVENTS: Event[] = [
  // The four about the shape of the curve are the same moments as on the time machine page.
  { date: "2006-11-17", name: "Pre-crisis inversion", only: CURVE, source: "https://www.nber.org/research/data/us-business-cycle-expansions-and-contractions", story: "The 2-year paid more than the 10-year. Investors expected the Fed's next moves to be cuts. The recession began about a year later, in December 2007." },
  { date: "2007-08-17", name: "Credit freeze", source: `${FED}monetary20070817a.htm`, story: "Banks were struggling to borrow. The Fed cut the rate on its own loans to banks by 0.50%, to 5.75%, and let them borrow for up to 30 days." },
  { date: "2008-09-15", name: "Lehman week", source: "https://www.federalreservehistory.org/essays/support-for-specific-institutions", story: "The investment bank Lehman Brothers filed for bankruptcy on Monday, September 15. Money ran to the safest and shortest Treasuries." },
  { date: "2008-12-16", name: "Fed cuts to zero", source: `${FED}monetary20081216b.htm`, story: "The Fed cut its target range to 0 to 0.25%. It stayed there until December 2015." },
  { date: "2011-02-04", name: "Steepest curve", only: CURVE, source: TREASURY.link, story: "The widest weekly 2s10s here, 2.91%. The Fed held short rates near zero while long yields rose on hopes of recovery and worries about inflation." },
  { date: "2011-08-08", name: "US loses AAA", source: `${FED}bcreg20110805a.htm`, story: "On Friday, August 5, the rating agency Standard & Poor's cut US government debt from AAA to AA+. Investors bought Treasuries the next week all the same, and yields fell." },
  { date: "2011-09-21", name: "Operation Twist", source: BALANCE, story: "The Fed said it would sell $400 billion of short Treasuries and buy the same amount of long ones. Long yields fell." },
  { date: "2013-06-19", name: "Taper tantrum", source: BALANCE, story: "Fed Chairman Ben Bernanke said the Fed expected to slow its bond buying later that year. Long yields jumped." },
  { date: "2016-11-09", name: "US election", source: "https://www.federalreserve.gov/monetarypolicy/mpr_20170214_part1.htm", story: "After the election on November 8, investors expected the government to spend more or tax less. Long yields jumped." },
  { date: "2019-09-17", name: "Repo spike", source: "https://www.federalreserve.gov/econres/notes/feds-notes/what-Happened-in-Money-Markets-in-September-2019-20200227.htm", story: "Overnight cash ran short. SOFR went from 2.43% to 5.25% in one day, and was back at 2.55% the day after." },
  { date: "2020-03-16", name: "Covid crash", source: `${FED}monetary20200315a.htm`, story: "On Sunday, March 15, the Fed cut its target range to 0 to 0.25% and promised to buy at least $500 billion of Treasuries." },
  { date: "2022-03-16", name: "First rate rise", source: `${FED}monetary20220316a.htm`, story: "The Fed raised its target range to 0.25 to 0.50%, its first rise since December 2018. Ten more followed by July 2023." },
  { date: "2022-06-15", name: "Rates up 0.75%", source: `${FED}monetary20220615a.htm`, story: "The Fed raised its target range by 0.75% in one step, to 1.50 to 1.75%. Three more steps of the same size followed by November." },
  { date: "2022-10-21", name: "Rate shock", only: CURVE, source: `${FED}monetary20220921a.htm`, story: "The Fed was raising rates in steps of 0.75%. Two-year yields jumped faster than ten-year yields, and the curve inverted." },
  { date: "2023-03-13", name: "Bank failures", source: "https://www.fdic.gov/resources/resolutions/bank-failures/failed-bank-list/silicon-valley.html", story: "Regulators closed Silicon Valley Bank on Friday, March 10. The next week the 2-year yield fell by 79 bp." },
  { date: "2023-06-30", name: "Deepest inversion", only: CURVE, source: TREASURY.link, story: "The lowest weekly 2s10s here. Markets priced a high Fed rate now and lower rates later." },
  { date: "2024-09-18", name: "First rate cut", source: `${FED}monetary20240918a.htm`, story: "The Fed cut its target range by 0.50%, to 4.75 to 5.00%. It was the first cut since March 2020." },
  { date: "2025-04-07", name: "Tariff shock", source: "https://www.stlouisfed.org/on-the-economy/2025/jun/financial-market-volatility-spring-2025", story: "The US announced broad tariffs on April 2. The next week the 10-year yield rose by 47 bp." },
  { date: "2026-09-16", name: "Rates rise again", source: `${FED}monetary20260916a.htm`, story: "The Fed raised its target range to 3.75 to 4.00%, its first rise since July 2023. It said inflation was still elevated." },
  { date: "2026-12-09", name: "Second rise", source: `${FED}monetary20261209a.htm`, story: "The Fed raised its target range again, to 4.00 to 4.25%." },
];
