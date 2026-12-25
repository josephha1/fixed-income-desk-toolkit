import type { Metadata } from "next";
import BondLab from "@/components/BondLab";
import defaults from "@/data/defaults.json";
import { latest } from "@/lib/data";

export const metadata: Metadata = { title: "Bond lab" };

export default function Page() {
  return <BondLab latest={latest} opening={defaults.bond_lab.result as never} />;
}
