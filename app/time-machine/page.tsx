import type { Metadata } from "next";
import TimeMachine from "@/components/TimeMachine";
import slope from "@/data/candles/2s10s.json";
import markets from "@/data/markets.json";
import type { Row } from "@/lib/candles";
import { latest, tenors, weeks } from "@/lib/data";

export const metadata: Metadata = { title: "Curve time machine" };

export default function Page() {
  const { low, high } = markets.funding[markets.funding.length - 1]; // the Fed's target range
  return <TimeMachine tenors={tenors} latest={latest} weeks={weeks} fed={{ low, high }} quarters={slope.periods.quarter as unknown as Row[]} />;
}
