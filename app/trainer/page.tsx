import type { Metadata } from "next";
import MoveTrainer from "@/components/MoveTrainer";
import { tenors, weeks } from "@/lib/data";

export const metadata: Metadata = { title: "Curve move trainer" };

export default function Page() {
  return <MoveTrainer tenors={tenors} weeks={weeks} />;
}
