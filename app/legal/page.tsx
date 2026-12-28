import type { Metadata } from "next";
import Link from "next/link";
import Reach from "@/components/Reach";
import { IMAGES } from "@/lib/images";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Legal", description: "What this site is and is not, and where its photos, fonts and software come from." };

const LICENSE: Record<string, string | undefined> = { "Unsplash License": "https://unsplash.com/license" };

export default function Page() {
  return (
    <div className="privacy">
      <div className="privacy-top">
        <h1>Legal</h1>
        <p>This site is for learning. It is not investment advice, and no government office or bank stands behind it.</p>
        <p className="date">December 28, 2026</p>
      </div>
      <div>
        <section>
          <h2>Not investment advice</h2>
          <p>
            Everything here, and in the daily email, is general information and the same for every reader. Nobody here knows your money, your goals or your
            taxes, and nothing here tells you to buy, sell or hold anything. {SITE.name} is not a registered investment adviser or broker. Talk to a
            licensed professional before you invest.
          </p>
          <p>Trade ideas, projections and the paper desk are exercises. Results worked out from past prices are not real trades, and they do not show what will happen next.</p>
        </section>
        <section>
          <h2>Who is behind it</h2>
          <p>
            {SITE.name} runs {SITE.siteName} as a personal, educational project. It is not connected to, approved by or paid for by the US Treasury, the Federal Reserve,
            the New York Fed, the New York Stock Exchange or any other office, company or employer named here. Their names say where a number, a headline or a
            photo comes from.
          </p>
        </section>
        <section>
          <h2>Made-up companies</h2>
          <p>The bonds, companies and deals in the labs are invented. If one looks like a real company, that is a coincidence.</p>
        </section>
        <section>
          <h2>The numbers can be wrong</h2>
          <p>
            Data can be late, missing or mistaken, at its source or here. The site comes as it is, without a promise that it is correct or always online. Check a number
            at its official source before you rely on it. <Link href="/methodology">Methodology</Link> names every source and the limits of every model.
          </p>
        </section>
        <section>
          <h2>Using what is here</h2>
          <p>
            You are welcome to use the tools, link to any page and quote short parts with a link. The text, design and logo are © {SITE.year} {SITE.name}, so please ask before
            you copy more than that. Market data from US government offices stays free for everyone to use.
          </p>
        </section>
        <section id="contact">
          <h2>Something is wrong</h2>
          <p>
            If a page is hard to use with a keyboard, a screen reader or large text, if a number is wrong, or if you think that something here belongs to you, write
            to <Reach />. Say which page it is and what you found.
          </p>
        </section>
        <section id="photos">
          <h2>Photos</h2>
          <p>
            The photos were cropped and made gray or green for this site. The people and places in them have nothing to do with it. Where we know only the archive
            or the website that a photo comes from, that is what we name.
          </p>
          <ul className="credits">
            {Object.values(IMAGES).map(({ src, credit, license, source }) => (
              <li key={src}>
                <img src={src} alt="" width={104} height={78} loading="lazy" />
                <p>
                  <a href={source} target="_blank" rel="noreferrer">{credit}</a>
                  <small>{LICENSE[license] ? <a href={LICENSE[license]} target="_blank" rel="noreferrer">{license}</a> : license}</small>
                </p>
              </li>
            ))}
          </ul>
        </section>
        <section id="software">
          <h2>Fonts and software</h2>
          <p>
            The site uses the fonts Syne, Instrument Sans and JetBrains Mono, and open software such as Next.js, React, three.js, marked and Pyodide, which runs Python in your
            browser. <a href="/licenses.txt">Read all of their licenses</a>, with links to the source code.
          </p>
        </section>
        <section>
          <h2>Your data</h2>
          <p><Link href="/privacy">Privacy</Link> says what the site knows about you, and how to have your address deleted.</p>
        </section>
      </div>
    </div>
  );
}
