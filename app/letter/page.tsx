import type { Metadata } from "next";
import Hero from "@/components/Hero";
import Join from "@/components/Join";
import RingLink from "@/components/RingLink";
import Words from "@/components/Words";
import { sampleLetter } from "@/lib/letter/sample";
import { letterOpen } from "@/lib/letter/settings";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/letter");

const INSIDE = [
  ["The latest yields", "What the US government paid to borrow at the last close."],
  ["What changed", "How far yields moved since the day before, in plain words."],
  ["Today’s dates", "What is on the calendar and can move bonds."],
  ["Three headlines", "From official offices. Each one opens at its source."],
  ["One quick question", "Tap an answer in the email. The site tells you at once if it was right, and why."],
];

export default function Page() {
  // Links in the example open a new tab, because the frame around it is too small for a whole page
  const example = sampleLetter().replace(/<head[^>]*>/i, (head) => `${head}<base target="_blank">`);
  return (
    <>
      <Hero title={"Two minutes,\nthen the bell."} image="newspaper">
        The bond market in one short email, every morning that the New York stock market opens.
      </Hero>
      <Join open={letterOpen()} example="#example" />
      <section className="inside" aria-labelledby="inside">
        <div className="inside-list">
          <Words id="inside">What is inside</Words>
          <ol>{INSIDE.map(([name, text]) => <li key={name}><h3>{name}</h3><p>{text}</p></li>)}</ol>
          <RingLink href="/quiz">Try today&rsquo;s quiz now</RingLink>
        </div>
        <figure id="example">
          <figcaption>An example of the email. Scroll inside it to read on.</figcaption>
          <iframe title="An example of the daily email" srcDoc={example} sandbox="allow-popups allow-popups-to-escape-sandbox" loading="lazy" />
        </figure>
      </section>
    </>
  );
}
