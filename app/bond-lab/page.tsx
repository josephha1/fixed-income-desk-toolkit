import type { Metadata } from "next";
import BondLab from "@/components/BondLab";
import defaults from "@/data/defaults.json";
import { latest } from "@/lib/data";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/bond-lab");

export default function Page() {
  return <BondLab latest={latest} opening={defaults.bond_lab.result as never} />;
}
