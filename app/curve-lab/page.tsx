import type { Metadata } from "next";
import CurveLab from "@/components/CurveLab";
import defaults from "@/data/defaults.json";
import { latest } from "@/lib/data";

export const metadata: Metadata = { title: "Curve lab" };

export default function Page() {
  return <CurveLab latest={latest} opening={defaults.curve_lab.result as never} />;
}
