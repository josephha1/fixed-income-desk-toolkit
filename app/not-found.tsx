import type { Metadata } from "next";
import Hero from "@/components/Hero";
import RingLink from "@/components/RingLink";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <Hero title={"No bid\nhere."} image="hidden">
        On a desk, &ldquo;no bid&rdquo; means that nobody is buying. Here it means that this address has no page. The link may be old, or have a typo.
      </Hero>
      <section className="lost-links" aria-label="Places to go instead">
        <RingLink href="/">Start at the home page</RingLink>
        <RingLink href="/rates">See today&rsquo;s Treasury yields</RingLink>
        <RingLink href="/news">Read the news</RingLink>
      </section>
    </>
  );
}
