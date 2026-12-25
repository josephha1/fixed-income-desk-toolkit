import { comparisons, latest } from "@/lib/data";
import { formatBp, formatYield } from "@/lib/format";
import markets from "@/data/markets.json";

/** The tape: every number is real, with its change since the previous trading day. */
export default function Ticker() {
  const before = comparisons[0].curve;
  const funding = markets.funding[markets.funding.length - 1];
  const credit = markets.premium[markets.premium.length - 1];
  const items = [
    ...["3M", "2Y", "5Y", "10Y", "30Y"].map((t) => ({
      name: `UST ${t}`, value: formatYield(latest.yields[t]),
      move: ((latest.yields[t] ?? 0) - (before.yields[t] ?? 0)) * 100,
    })),
    ...["2s10s", "5s30s"].map((s) => ({
      name: s, value: formatBp(latest.slopes[s] ?? 0), move: (latest.slopes[s] ?? 0) - (before.slopes[s] ?? 0),
    })),
    { name: "SOFR", value: formatYield(funding.sofr), move: null },
    { name: "Fed target", value: `${funding.low.toFixed(2)}–${funding.high.toFixed(2)}%`, move: null },
    { name: "Corporate spread", value: `${credit.spread} bp`, move: null },
  ];
  const tape = items.map(({ name, value, move }) => (
    <li key={name}>
      {name} <b>{value}</b>
      {move != null && <em>{Math.round(move) === 0 ? "unch" : `${move > 0 ? "▲" : "▼"} ${Math.abs(Math.round(move))} bp`}</em>}
    </li>
  ));
  return (
    <div className="tape" aria-label="Latest market levels">
      <ul>{tape}</ul>
      <ul aria-hidden="true">{tape}</ul>
    </div>
  );
}
