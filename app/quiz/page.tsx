import type { Metadata } from "next";
import QuickQuiz from "@/components/QuickQuiz";
import RingLink from "@/components/RingLink";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/quiz");

export default function Page() {
  return (
    <>
      <QuickQuiz />
      <section className="play-more" aria-label="More to do">
        <p>Want a question like these in your inbox before the market opens?</p>
        <RingLink href="/letter">Get the daily email</RingLink>
      </section>
    </>
  );
}
