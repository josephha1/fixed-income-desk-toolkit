import OpenLine from "./OpenLine";
import RingLink, { Ring } from "./RingLink";
import Words from "./Words";
import { IMAGES, type ImageName } from "@/lib/images";

export type Reason = { ask: string; text: string; links: [href: string, label: string][]; image: ImageName; value: string; about: string };

/** Large lines to pick from. Browsers open one at a time by themselves, because all of them carry the same name. */
export default function Reasons({ reasons }: { reasons: Reason[] }) {
  return (
    <section className="reasons" aria-labelledby="reasons">
      <div className="reasons-top">
        <Words id="reasons">What brings you here?</Words>
        <p>You do not need to know anything about bonds. Pick a line, and it opens a short way in.</p>
      </div>
      {reasons.map((r, i) => (
        <details key={r.ask} name="reasons" open={i === 0}>
          <OpenLine><span>{r.ask}</span><Ring size={44} /></OpenLine>
          <div className="way">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={IMAGES[r.image].src} alt="" loading="lazy" />
              <figcaption><b>{r.value}</b> <span>{r.about}</span></figcaption>
            </figure>
            <div className="way-in">
              <p>{r.text}</p>
              {r.links.map(([href, label]) => <RingLink key={href} href={href}>{label}</RingLink>)}
            </div>
          </div>
        </details>
      ))}
    </section>
  );
}
