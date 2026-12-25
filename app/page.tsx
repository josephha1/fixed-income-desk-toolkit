import Link from "next/link";
import Hero from "@/components/Hero";
import ToolIndex, { type Tool } from "@/components/ToolIndex";
import HomeFigures from "@/components/HomeFigures";
import * as Pictures from "@/components/ToolPictures";
import { latest } from "@/lib/data";
import { formatDate, formatYield } from "@/lib/format";
import * as home from "@/lib/home";
import defaults from "@/data/defaults.json";
import markets from "@/data/markets.json";
import news from "@/data/news.json";
import projections from "@/data/projections.json";

export default function Home() {
  const funding = markets.funding[markets.funding.length - 1];
  const deal = defaults.deal_lab.result.plan;
  const odds = Number(projections.recession.series[projections.recession.series.length - 1][1]);
  const tools: Tool[] = [
    { href: "/rates", name: "Rates", image: "treasury", figure: formatYield(latest.yields["10Y"]), note: "10-year Treasury yield",
      picture: <Pictures.CurvePicture curves={home.twoCurves} /> },
    { href: "/news", name: "News", image: "newspaper", figure: `${news.items.length} headlines`, note: "from official sources, checked again while you read",
      picture: <Pictures.NewsPicture slips={home.slips} /> },
    { href: "/projections", name: "Projections", image: "exchange", figure: `${odds.toFixed(0)}%`, note: "New York Fed recession odds, beside what the market and the Fed expect",
      picture: <Pictures.OddsPicture odds={Math.round(odds)} /> },
    { href: "/brief", name: "Morning brief", image: "offices", figure: "2 trade ideas", note: "and a market summary where every number shows its source",
      picture: <Pictures.BriefPicture facts={home.sourced} /> },
    { href: "/deal-lab", name: "Deal lab", image: "woolworth", figure: `${deal.exits[deal.exits.length - 1].irr.toFixed(1)}%`, note: "sponsor return on a sample buyout, before you stress it",
      picture: <Pictures.TowerPicture parts={home.tower} /> },
    { href: "/time-machine", name: "Time machine", image: "floor", figure: "20 years", note: "of curves, crises and recessions in 3D",
      picture: <Pictures.YearsPicture years={home.years} /> },
    { href: "/credit", name: "Credit", image: "fed", figure: formatYield(funding.sofr), note: "SOFR, the base rate for loans",
      picture: <Pictures.SofrPicture weeks={home.target} /> },
    { href: "/curve-lab", name: "Curve lab", image: "note", figure: formatYield(defaults.curve_lab.result.forward_rate), note: "five-year rate, five years from now",
      picture: <Pictures.HopsPicture {...home.hops} /> },
    { href: "/bond-lab", name: "Bond lab", image: "certificate", figure: `$${Math.round(defaults.bond_lab.result.position_dv01).toLocaleString("en-US")}`, note: "lost per basis point on a sample $10 million bond",
      picture: <Pictures.SeesawPicture tilts={home.tilts} /> },
    { href: "/relative-value", name: "Relative value", image: "floorToday", figure: "70 bonds", note: "sorted into cheap, fair and rich",
      picture: <Pictures.GapsPicture bonds={home.gaps} /> },
    { href: "/trainer", name: "Trainer", image: "hidden", figure: "4 moves", note: "to recognise on sight",
      picture: <Pictures.MovesPicture moves={home.moves} /> },
  ];
  return (
    <>
      <Hero title={"Price it.\nStress it.\nDefend it."} image="towers" petals={14}>
        A working fixed income desk in your browser, built on official market data.
      </Hero>
      <div className="close">
        <h2 aria-label={`Close of ${formatDate(latest.date)}`}>
          {/* The date bends with the bottom edge of the dark pool above it */}
          <svg viewBox="0 0 440 74" aria-hidden="true">
            <path id="date-arc" d="M4 28Q220 84 436 40" fill="none" />
            <text><textPath href="#date-arc">Close of {formatDate(latest.date)}</textPath></text>
          </svg>
        </h2>
        <Link className="btn primary" href="/time-machine">Play the curve</Link>
      </div>
      <HomeFigures figures={home.headlines} />
      <ToolIndex tools={tools} curve={home.curve} date={formatDate(latest.date)} />
    </>
  );
}
