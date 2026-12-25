import type { Metadata } from "next";
import { Suspense } from "react";
import Glossary, { GlossaryFromAddress } from "@/components/Glossary";
import Hero from "@/components/Hero";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/glossary");

export default function Page() {
  return (
    <>
      <Hero title={"Desk talk,\nin plain\nEnglish."} image="newspaper">
        The words of a bond desk. First a sentence anyone can follow, then what the desk would add, and the latest number.
      </Hero>
      {/* The address is only known in the browser, so the server sends the page with its first word open. */}
      <Suspense fallback={<Glossary />}><GlossaryFromAddress /></Suspense>
    </>
  );
}
