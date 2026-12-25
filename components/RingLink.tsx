import Link from "next/link";

/** The round arrow. Its ring draws itself, and the arrow flies out and back in, when its link or button is pointed at. */
export function Ring({ size = 48 }: { size?: number }) {
  return (
    <svg className="ring" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <circle className="ring-track" cx="24" cy="24" r="22" />
      <circle className="ring-draw" cx="24" cy="24" r="22" pathLength={1} />
      <g className="ring-arrow"><path d="M15 24H33M26 17L33 24L26 31" /></g>
    </svg>
  );
}

/** A link that ends in a round arrow. Outside addresses open in a new tab. */
export default function RingLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  const outside = href.startsWith("http");
  return (
    <Link href={href} className={`ring-link ${className}`} {...(outside && { target: "_blank", rel: "noreferrer" })}>
      <span>{children}</span><Ring />
    </Link>
  );
}
