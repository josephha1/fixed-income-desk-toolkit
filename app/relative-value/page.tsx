import type { Metadata } from "next";
import Screener from "@/components/Screener";
import defaults from "@/data/defaults.json";
import { latest } from "@/lib/data";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/relative-value");

export default function Page() {
  return <Screener latest={latest} universe={defaults.screen.args.bonds} opening={defaults.screen.result as never} />;
}
