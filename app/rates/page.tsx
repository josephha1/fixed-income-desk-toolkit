import type { Metadata } from "next";
import RatesDesk from "@/components/RatesDesk";
import { comparisons, latest, tenors } from "@/lib/data";

export const metadata: Metadata = { title: "Treasury curve" };

export default function Page() {
  return <RatesDesk tenors={tenors} latest={latest} comparisons={comparisons} />;
}
