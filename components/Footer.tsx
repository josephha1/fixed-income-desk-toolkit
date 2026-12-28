import Link from "next/link";
import Guilloche from "./Guilloche";
import MotionButton from "./MotionButton";
import Signature from "./Signature";
import { GROUPS } from "@/lib/groups";
import { SITE } from "@/lib/site";

/** The end of every page: a map of the whole site, where the data comes from, and the signature. */
export default function Footer() {
  return (
    <footer className="floor">
      <Guilloche petals={16} color="#b7e32e" />
      <strong className="floor-name">{SITE.siteName}</strong>
      <nav className="site-map" aria-label="Site map">
        {GROUPS.map((group) => (
          <section key={group.name}>
            <h2>{group.name}</h2>
            <ul>
              {group.pages.map((page) => (
                <li key={page.href}><Link href={page.href}>{page.name}<small>{page.about}</small></Link></li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <div className="floor-notes">
        <p>
          Market data: <a href="https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics">US Treasury daily par yields</a>, the New York Fed and the Federal Reserve Board.
          The bonds and companies in the labs are made up. Educational project, not investment advice, and not connected to any of these offices.
        </p>
        <MotionButton />
      </div>
      <Signature />
    </footer>
  );
}
