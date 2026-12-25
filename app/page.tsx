import Link from "next/link";
import Hero from "@/components/Hero";
import { latest } from "@/lib/data";
import { formatBp, formatDate, formatYield } from "@/lib/format";
import { IMAGES, type ImageName } from "@/lib/images";
import defaults from "@/data/defaults.json";
import markets from "@/data/markets.json";

export default function Home() {
  const funding = markets.funding[markets.funding.length - 1];
  const deal = defaults.deal_lab.result.plan;
  const tools: { href: string; name: string; image: ImageName; figure: string; note: string }[] = [
    { href: "/rates", name: "Rates", image: "treasury", figure: formatYield(latest.yields["10Y"]), note: "10-year Treasury yield" },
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
      <div className="mosaic">
        {tools.map((t) => (
          <Link key={t.href} href={t.href}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMAGES[t.image].src} alt="" loading="lazy" />
            <strong>{t.name}</strong>
            <b>{t.figure}</b>
            <span>{t.note}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
