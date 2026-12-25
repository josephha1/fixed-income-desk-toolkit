import type { Metadata } from "next";
import TimeMachine from "@/components/TimeMachine";
import { latest, tenors, weeks } from "@/lib/data";

export const metadata: Metadata = { title: "Curve time machine" };

export default function Page() {
  return <TimeMachine tenors={tenors} latest={latest} weeks={weeks} />;
}
