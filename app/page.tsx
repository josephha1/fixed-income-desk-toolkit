import Link from "next/link";
import Hero from "@/components/Hero";
import ToolIndex, { type Tool } from "@/components/ToolIndex";
import { latest } from "@/lib/data";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import defaults from "@/data/defaults.json";
import markets from "@/data/markets.json";
import news from "@/data/news.json";
import projections from "@/data/projections.json";

export default function Home() {
  const funding = markets.funding[markets.funding.length - 1];
  const deal = defaults.deal_lab.result.plan;
  const odds = Number(projections.recession.series[projections.recession.series.length - 1][1]);
  const tools: Tool[] = [
    { href: "/rates", name: "Rates", image: "treasury", figure: formatYield(latest.yields["10Y"]), note: "10-year Treasury yield" },
    { href: "/news", name: "News", image: "newspaper", figure: `${news.items.length} headlines`, note: "from official sources, checked again while you read" },
    { href: "/projections", name: "Projections", image: "exchange", figure: `${odds.toFixed(0)}%`, note: "New York Fed recession odds, beside what the market and the Fed expect" },
    { href: "/brief", name: "Morning brief", image: "offices", figure: "2 trade ideas", note: "and a market summary where every number shows its source" },
    { href: "/deal-lab", name: "Deal lab", image: "woolworth", figure: `${deal.exits[deal.exits.length - 1].irr.toFixed(1)}%`, note: "sponsor return on a sample buyout, before you stress it" },
    { href: "/time-machine", name: "Time machine", image: "floor", figure: "20 years", note: "of curves, crises and recessions in 3D" },
    { href: "/credit", name: "Credit", image: "fed", figure: formatYield(funding.sofr), note: "SOFR, the base rate for loans" },
    { href: "/curve-lab", name: "Curve lab", image: "note", figure: formatYield(defaults.curve_lab.result.forward_rate), note: "five-year rate, five years from now" },
    { href: "/bond-lab", name: "Bond lab", image: "certificate", figure: `$${Math.round(defaults.bond_lab.result.position_dv01).toLocaleString("en-US")}`, note: "lost per basis point on a sample $10 million bond" },
    { href: "/relative-value", name: "Relative value", image: "floorToday", figure: "70 bonds", note: "sorted into cheap, fair and rich" },
    { href: "/trainer", name: "Trainer", image: "hidden", figure: "4 moves", note: "to recognise on sight" },
  ];
  return (
    <>
      <Hero title={"Price it.\nStress it.\nDefend it."} image="towers" petals={14}>
        A working fixed income desk in your browser, built on official market data.
      </Hero>
      <div className="title">
        <h2>{formatDate(latest.date)}</h2>
        <Link className="btn primary" href="/time-machine">Play the curve</Link>
      </div>
      <div className="tiles">
        {[["2-year", formatYield(latest.yields["2Y"])], ["10-year", formatYield(latest.yields["10Y"])],
          ["2s10s", formatBp(latest.slopes["2s10s"] ?? 0)], ["SOFR", formatYield(funding.sofr)]].map(([name, value]) => (
          <div className="tile" key={name}><span>{name}</span><b>{value}</b></div>
        ))}
      </div>
      <ToolIndex tools={tools} />
    </>
  );
}
