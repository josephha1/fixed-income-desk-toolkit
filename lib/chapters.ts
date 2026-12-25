// The chapters that open the time machine. This file has no imports, so plain Node can check it:
// tests/chapters.test.mjs compares every number in these sentences with the data files.
// Fed moves: federalreserve.gov/monetarypolicy/openmarket.htm. Recession months: nber.org.
// The June 2023 forecast: federalreserve.gov/monetarypolicy/fomcprojtabl20230614.htm.

export type Tone = "ink" | "paper" | "lime";
export type Chapter = {
  /** The last published day of the week on show. */
  date: string;
  /** What a desk calls it. */
  name: string;
  /** What it meant, in plain words. */
  title: string;
  story: string;
  tone: Tone;
  /** A picture for the mood of the week. Chapters without one show the size of the gap instead. */
  photo?: "floor" | "towers" | "offices" | "bills";
  /** An older yield worth comparing with, drawn at its true height. */
  earlier?: { tenor: string; date: string; value: number; label: string };
};
type Week = { date: string; yields: Record<string, number | undefined>; slopes: Record<string, number | null> };

export const CHAPTERS: Chapter[] = [
  {
    date: "2006-11-24", name: "Pre-crisis inversion", tone: "ink", photo: "floor",
    title: "Two years paid more than ten",
    story: "Lending to the US government for two years earned 4.73% a year, but only 4.55% for ten years. Desks call that an inverted curve, and a recession began in December 2007.",
  },
  {
    date: "2008-09-19", name: "Lehman week", tone: "paper", photo: "towers",
    title: "Money ran to the shortest loans",
    story: "Lehman Brothers filed for bankruptcy on Monday, September 15, 2008. Investors crowded into the safest, shortest Treasuries, and the 3-month yield fell from 1.49% on September 12 to 0.03% on September 17.",
    earlier: { tenor: "3M", date: "2008-09-17", value: 0.03, label: "0.03% on Sep 17" },
  },
  {
    date: "2011-02-04", name: "Steepest curve", tone: "ink",
    title: "Ten years paid far more than two",
    story: "Ten years paid 3.68% and two years 0.77%, the widest weekly gap between January 2006 and December 2026. The Fed had held its target for overnight loans at 0 to 0.25% since December 2008.",
  },
  {
    date: "2020-03-20", name: "Covid crash", tone: "paper", photo: "offices",
    title: "Short loans paid almost nothing",
    story: "As Covid spread, the Fed cut its target range to 0 to 0.25% on March 15, 2020. The 3-month yield fell from 1.58% on February 14 to 0.05% on March 20.",
    earlier: { tenor: "3M", date: "2020-02-14", value: 1.58, label: "1.58% on Feb 14" },
  },
  {
    date: "2022-11-04", name: "Rate shock", tone: "ink", photo: "bills",
    title: "Up four points in one year",
    story: "Two years paid 4.66%, up from 0.39% a year earlier, the biggest 52-week rise in weekly closes between January 2006 and December 2026. On November 2, 2022 the Fed raised its range by 0.75 points for the fourth meeting in a row.",
    earlier: { tenor: "2Y", date: "2021-11-05", value: 0.39, label: "0.39% a year earlier" },
  },
  {
    date: "2023-06-30", name: "Deepest inversion", tone: "paper",
    title: "Two years beat ten by a point",
    story: "Two years paid 4.87% and ten years 3.81%, the deepest weekly inversion between January 2006 and December 2026. That month the middle forecast of Fed officials had their rate falling from 5.6% at the end of 2023 to 3.4% at the end of 2025.",
  },
];

const pct = (value: number) => `${value.toFixed(2)}%`;

/** The last chapter is written from the data, so it stays true when new yields arrive. */
export function latestChapter(weeks: Week[], fed: { low: number; high: number }): Chapter {
  const { date, yields, slopes } = weeks[weeks.length - 1];
  const gap = slopes["2s10s"] ?? 0, size = Math.abs(gap);
  const amount = size >= 100 ? "far more" : size >= 25 ? "more" : "a little more";
  const known = weeks.filter((w) => w.slopes["2s10s"] != null);
  const wider = Math.round((known.filter((w) => w.slopes["2s10s"]! > gap).length / known.length) * 100);
  return {
    date, name: "Latest close", tone: "lime",
    title: gap > 0 ? `Ten years pay ${amount} than two` : gap < 0 ? `Two years pay ${amount} than ten` : "Two and ten years pay the same",
    story: `Two years pay ${pct(yields["2Y"]!)} and ten years ${pct(yields["10Y"]!)}. That gap was wider in ${wider}% of the weeks since January 2006. The Fed's target range is ${pct(fed.low)} to ${pct(fed.high)}.`,
  };
}
