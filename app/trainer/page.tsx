import type { Metadata } from "next";
import GameRoom from "@/components/GameRoom";
import markets from "@/data/markets.json";
import { tenors, weeks } from "@/lib/data";
import { CHAPTERS } from "@/lib/lessons";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/trainer");

export default function Page() {
  const sofr = markets.funding.map(({ date, sofr }) => ({ date, rate: Math.round(sofr * 100) })); // one number a week, in basis points
  return <GameRoom tenors={tenors} weeks={weeks} sofr={sofr} chapters={CHAPTERS} />;
}
