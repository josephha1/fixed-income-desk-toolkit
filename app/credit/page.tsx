import type { Metadata } from "next";
import CreditDesk from "@/components/CreditDesk";
import markets from "@/data/markets.json";

export const metadata: Metadata = { title: "Funding and credit conditions" };

export default function Page() {
  return <CreditDesk data={markets} />;
}
