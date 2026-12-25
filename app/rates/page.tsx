import type { Metadata } from "next";
import Hero from "@/components/Hero";
import RatesDesk from "@/components/RatesDesk";
import Reveal from "@/components/Reveal";
import RingLink from "@/components/RingLink";
import Words from "@/components/Words";
import { comparisons, latest, tenors } from "@/lib/data";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/rates");

// Everything said here was read on the page it links to, on December 25, 2026.
const FED = "https://www.federalreserve.gov", NYFED = "https://www.newyorkfed.org";
const FOR_YOU: { who: string; what: string; sources: [name: string, link: string][] }[] = [
  {
    who: "You want a home loan",
    what: "Lenders use Treasury yields as a benchmark when they set mortgage rates. In the weeks before the Fed met in September 2026, mortgage rates rose a bit more than the 10-year yield. The two can also drift apart, as they did in 2003.",
    sources: [
      ["New York Fed, Staff Report 829", `${NYFED}/medialibrary/media/research/staff_reports/sr829.pdf`],
      ["Federal Reserve, minutes of September 15-16, 2026", `${FED}/monetarypolicy/fomcminutes20260916.htm`],
    ],
  },
  {
    who: "You owe money on a credit card",
    what: "Card rates are often set from the prime rate. Many banks set their prime rate partly by the Fed's target for overnight loans between banks. So a card follows the Fed and short rates, more than the 10-year.",
    sources: [["Federal Reserve, on the prime rate", `${FED}/faqs/credit_12846.htm`]],
  },
  {
    who: "You already own a Treasury",
    what: "The price of a Treasury moves the opposite way to interest rates. When rates rise, the one you own is worth less if you sell it that day. What it pays back at the end does not change.",
    sources: [["Federal Reserve, note of August 13, 2018", `${FED}/econres/notes/feds-notes/somas-unrealized-loss-what-does-it-mean-20180813.html`]],
  },
  {
    who: "You worry about rising prices",
    what: "The US government also sells bonds that are protected from inflation. Their interest and the amount paid back follow the consumer price index. An ordinary Treasury pays fixed dollar amounts, whatever prices do.",
    sources: [["Federal Reserve, on inflation-protected Treasuries", `${FED}/data/tips-yield-curve-and-inflation-compensation.htm`]],
  },
];

export default function Page() {
  return (
    <>
      <Hero title={"The\nTreasury\ncurve"} image="treasury">
        What the US government pays to borrow, from one month to thirty years. Every other dollar bond is priced off this line.
      </Hero>
      <RatesDesk tenors={tenors} latest={latest} comparisons={comparisons}>
        <section className="rt-you" aria-labelledby="rates-you">
          <Words id="rates-you" className="rt-title">What this means for you</Words>
          <Reveal as="ol">
            {FOR_YOU.map(({ who, what, sources }) => (
              <li key={who}>
                <h3>{who}</h3>
                <div>
                  <p>{what}</p>
                  <small>Source: {sources.map(([name, link], i) => <span key={link}>{i > 0 && ". "}<a href={link} target="_blank" rel="noreferrer">{name}</a></span>)}</small>
                </div>
              </li>
            ))}
          </Reveal>
          <div className="rt-next">
            <p>These are general facts for learning, not advice.</p>
            <RingLink href="/money">What would my savings earn?</RingLink>
            <RingLink href="/curve-lab">What does the curve say about the future?</RingLink>
          </div>
        </section>
      </RatesDesk>
    </>
  );
}
