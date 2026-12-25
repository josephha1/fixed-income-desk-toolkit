import type { Metadata } from "next";
import BriefView from "@/components/BriefView";
import Hero from "@/components/Hero";
import { brief } from "@/lib/brief";
import { formatDate } from "@/lib/format";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/brief");

export default function Page() {
  return (
    <>
      <Hero title={"Morning\nbrief"} image="newspaper">
        Rates, money markets and credit on one page, with data to {formatDate(brief.date)}. Point at any number to see where it came from.
      </Hero>
      <BriefView data={brief} />
    </>
  );
}
