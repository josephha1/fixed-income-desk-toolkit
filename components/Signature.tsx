import Logo from "./Logo";
import { OWNER } from "@/lib/owner";

/** The small line at the bottom of every page: logo, copyright and name. */
export default function Signature() {
  return (
    <p className="signature">
      <Logo size={24} />
      <span>
        © 2026{" "}
        {OWNER.linkedin ? <a href={OWNER.linkedin} target="_blank" rel="noreferrer">{OWNER.name}</a> : OWNER.name}
      </span>
    </p>
  );
}
