import Reveal from "./Reveal";

/** A picture that arrives behind a sliding lime panel. Give the outer box its size and corners with `className`. */
export default function Wipe({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <Reveal className={`wipe ${className}`}><div className="wipe-inside">{children}</div></Reveal>;
}
