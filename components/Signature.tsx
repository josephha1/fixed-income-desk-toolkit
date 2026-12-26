import Logo from "./Logo";
import { SITE } from "@/lib/site";

/** The small line at the bottom of every page: logo, copyright and name. */
export default function Signature() {
  return (
    <p className="signature">
      <Logo size={24} />
      <span>
        © {SITE.year}{" "}
        {SITE.linkedin ? <a href={SITE.linkedin} target="_blank" rel="noreferrer">{SITE.name}</a> : SITE.name}
      </span>
    </p>
  );
}
