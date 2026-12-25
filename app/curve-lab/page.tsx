import type { Metadata } from "next";
import CurveLab from "@/components/CurveLab";
import Hero from "@/components/Hero";
import defaults from "@/data/defaults.json";
import forwards from "@/data/forwards.json";
import { latest } from "@/lib/data";
import { pageInfo } from "@/lib/pages";
import type { Forwards } from "@/lib/types";

export const metadata: Metadata = pageInfo("/curve-lab");

export default function Page() {
  return (
    <>
      <Hero title={"Curve\nlab"} image="towers">
        Today's yields already contain rates for the future. Pick a loan that starts later, and see what the curve says it would pay.
      </Hero>
      <CurveLab latest={latest} opening={defaults.curve_lab.result as never} past={forwards as unknown as Forwards} />
    </>
  );
}
