import type { Metadata } from "next";
import Projections from "@/components/Projections";
import ten from "@/data/candles/10y.json";
import two from "@/data/candles/2y.json";
import thirty from "@/data/candles/30y.json";
import three from "@/data/candles/3m.json";
import five from "@/data/candles/5y.json";
import defaults from "@/data/defaults.json";
import markets from "@/data/markets.json";
import projections from "@/data/projections.json";
import type { Row } from "@/lib/candles";
import { latest, weeks } from "@/lib/data";
import { pageInfo } from "@/lib/pages";
import { FAN_TENORS, type FanTenor, type RealMonth } from "@/lib/projections";

export const metadata: Metadata = pageInfo("/projections");

const REAL = 12; // real months to show before the ranges
const files: Record<FanTenor, unknown> = { "3M": three, "2Y": two, "5Y": five, "10Y": ten, "30Y": thirty };

/** The last real monthly candles of one yield. */
function realMonths(tenor: FanTenor): RealMonth[] {
  const { month } = (files[tenor] as { periods: { month: Row[] } }).periods;
  return month.slice(-REAL).map(([from, to, open, high, low, close]) => ({ from, to, open, high, low, close }));
}

/** How far apart the 3-month Treasury and the middle of the Fed's range have been: the distance that 9 in 10 weeks stay within. */
function policyGap() {
  const bill = weeks.filter((w) => w.yields["3M"] != null);
  const gaps = markets.funding.flatMap(({ date, low, high }) => {
    const week = bill.findLast((w) => w.date <= date);
    return week && low != null && high != null ? [Math.abs(week.yields["3M"]! - (low + high) / 2)] : [];
  }).sort((a, b) => a - b);
  return { within: gaps[Math.floor(gaps.length * 0.9)], from: markets.funding[0].date };
}

export default function Page() {
  return (
    <Projections
      latest={latest}
      history={Object.fromEntries(FAN_TENORS.map((t) => [t, weeks.flatMap((w) => w.yields[t] ?? [])])) as Record<FanTenor, number[]>}
      past={Object.fromEntries(FAN_TENORS.map((t) => [t, realMonths(t)])) as Record<FanTenor, RealMonth[]>}
      policyGap={policyGap()}
      sep={projections.sep as never} recession={projections.recession as never}
      funding={markets.funding[markets.funding.length - 1]}
      marketPath={defaults.market_policy_path.result} backtest={defaults.backtest.result as never}
      opening={{
        curve: defaults.future_curve.result, fan: defaults.fan_chart.result as never,
        returns: defaults.scenario_returns.result,
      }}
    />
  );
}
