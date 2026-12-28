import { SITE } from "@/lib/site";

/** How to reach the owner, as part of a sentence: by email if EDIT-THE-SITE.json has an address, and on LinkedIn. */
export default function Reach() {
  const mail = SITE.contact && <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>;
  const linkedin = SITE.linkedin && <a href={SITE.linkedin} target="_blank" rel="noreferrer">{SITE.name} on LinkedIn</a>;
  return <>{mail}{mail && linkedin && " or to "}{linkedin}{!mail && !linkedin && "the address that the daily email comes from"}</>;
}
