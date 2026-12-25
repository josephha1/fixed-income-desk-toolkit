import type { Metadata } from "next";
import PaperDesk from "@/components/PaperDesk";
import opening from "@/data/paper_opening.json";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/paper-desk");

export default function Page() {
  return <PaperDesk opening={opening as never} />;
}
