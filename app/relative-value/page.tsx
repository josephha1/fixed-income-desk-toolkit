import type { Metadata } from "next";
import Screener from "@/components/Screener";
import defaults from "@/data/defaults.json";
import { latest } from "@/lib/data";

export const metadata: Metadata = { title: "Relative value" };

export default function Page() {
  return <Screener latest={latest} universe={defaults.screen.args.bonds} opening={defaults.screen.result as never} />;
}
