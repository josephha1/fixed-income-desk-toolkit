import type { Metadata } from "next";
import DealLab from "@/components/DealLab";
import deals from "@/data/deals.json";
import defaults from "@/data/defaults.json";
import markets from "@/data/markets.json";
import { latest } from "@/lib/data";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/deal-lab");

export default function Page() {
  const sofr = markets.funding[markets.funding.length - 1];
  return (
    <DealLab
      latest={latest} sofr={sofr} companies={deals}
      opening={defaults.deal_lab.result as never} openingTables={defaults.sensitivities.result as never}
      openingMemo={defaults.credit_memo.result as never}
    />
  );
}
