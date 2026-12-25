// The figures that float around the site. Every one is real, and dated by its source.
import { comparisons, latest } from "./data";
import { formatBp, formatYield } from "./format";
import markets from "@/data/markets.json";
import defaults from "@/data/defaults.json";
import projections from "@/data/projections.json";

/** move is the change since the previous reading in basis points, or null when we do not have one. */
export type Figure = { name: string; value: string; move: number | null; href: string; date: string };

const before = comparisons[0].curve;
const funding = markets.funding[markets.funding.length - 1];
const credit = markets.premium[markets.premium.length - 1];
const odds = projections.recession.series[projections.recession.series.length - 1];

export const FIGURES: Figure[] = [
  ...["2Y", "10Y", "30Y", "5Y", "3M"].map((t) => ({
    name: `${t} Treasury`, value: formatYield(latest.yields[t]), href: "/rates", date: latest.date,
    move: Math.round(((latest.yields[t] ?? 0) - (before.yields[t] ?? 0)) * 100),
  })),
  { name: "2s10s", value: formatBp(latest.slopes["2s10s"] ?? 0), href: "/time-machine", date: latest.date,
    move: Math.round((latest.slopes["2s10s"] ?? 0) - (before.slopes["2s10s"] ?? 0)) },
  { name: "SOFR", value: formatYield(funding.sofr), move: null, href: "/credit", date: funding.date },
  { name: "Corporate spread", value: `${Math.round(credit.spread)} bp`, move: null, href: "/credit", date: credit.date },
  { name: "Recession odds", value: `${Number(odds[1]).toFixed(0)}%`, move: null, href: "/projections", date: projections.recession.through },
  { name: "5y5y forward", value: formatYield(defaults.curve_lab.result.forward_rate), move: null, href: "/curve-lab", date: latest.date },
];

export function describeMove(move: number | null): string {
  if (move == null) return "";
  return move === 0 ? "unch" : `${move > 0 ? "▲" : "▼"} ${Math.abs(move)} bp`;
}
