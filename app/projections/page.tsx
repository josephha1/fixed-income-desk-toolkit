import type { Metadata } from "next";
import Projections from "@/components/Projections";
import defaults from "@/data/defaults.json";
import markets from "@/data/markets.json";
import projections from "@/data/projections.json";
import { latest, weeks } from "@/lib/data";
import { FAN_TENORS } from "@/lib/projections";

export const metadata: Metadata = { title: "Projections" };

export default function Page() {
  const history = Object.fromEntries(FAN_TENORS.map((t) => [t, weeks.flatMap((w) => w.yields[t] ?? [])]));
  return (
    <Projections
      latest={latest} history={history} recentDates={weeks.slice(-104).map((w) => w.date)}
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
