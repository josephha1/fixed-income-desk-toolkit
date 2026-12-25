import type { Metadata } from "next";
import CreditDesk, { type CreditData } from "@/components/CreditDesk";
import type { Health } from "@/components/CreditHealth";
import highYield from "@/data/candles/distress-hy.json";
import investmentGrade from "@/data/candles/distress-ig.json";
import sofr from "@/data/candles/sofr.json";
import spread from "@/data/candles/spread.json";
import markets from "@/data/markets.json";
import type { Row } from "@/lib/candles";
import { most, spreadByTimes } from "@/lib/credit";
import { pageInfo } from "@/lib/pages";
import { RECESSIONS } from "@/lib/recessions";

export const metadata: Metadata = pageInfo("/credit");

// Everything is worked out here, while the site is built, so the browser gets small lists and not the whole files.
const { funding, averages, premium, distress, percentiles } = markets;
/** A candle without the list of numbers inside it, which the charts on this page do not need. */
const trim = (rows: unknown) => (rows as Row[]).map((row) => row.slice(0, 6) as unknown as Row);
const last = <T,>(list: T[]) => list[list.length - 1];

function health(line: "ig" | "hy", quarters: unknown): Health {
  const weeks = distress.map((week) => ({ date: week.date, value: week[line] }));
  return { quarters: trim(quarters), now: last(weeks), rank: percentiles[line], calmest: weeks[most(weeks, (w) => -w.value)], worst: weeks[most(weeks, (w) => w.value)] };
}

const data: CreditData = {
  sofr: {
    weeks: trim(sofr.periods.week), months: trim(sofr.periods.month),
    ranges: funding.map(({ date, low, high }) => ({ date, low, high })),
    inside: funding.filter((week) => week.sofr >= week.low && week.sofr <= week.high).length,
    averages: { date: averages.date, days30: averages["30"], days90: averages["90"] },
  },
  spread: {
    years: trim(spread.periods.year), quarters: trim(spread.periods.quarter),
    now: last(premium), narrowest: premium[most(premium, (month) => -month.spread)], widest: premium[most(premium, (month) => month.spread)],
    history: premium.map((month) => month.spread), rank: percentiles.spread, premium: last(premium).premium,
    times: spreadByTimes(premium, RECESSIONS),
  },
  distress: { ig: health("ig", investmentGrade.periods.quarter), hy: health("hy", highYield.periods.quarter), weeks: distress.length, since: distress[0].date.slice(0, 4) },
};

export default function Page() {
  return <CreditDesk data={data} />;
}
