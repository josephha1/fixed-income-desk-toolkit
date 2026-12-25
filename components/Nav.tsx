"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  ["/rates", "Rates"],
  ["/news", "News"],
  ["/projections", "Projections"],
  ["/brief", "Brief"],
  ["/deal-lab", "Deal lab"],
  ["/time-machine", "Time machine"],
  ["/curve-lab", "Curve lab"],
  ["/credit", "Credit"],
  ["/bond-lab", "Bond lab"],
  ["/relative-value", "Relative value"],
  ["/trainer", "Trainer"],
];

export default function Nav() {
  const path = usePathname();
  return (
    <header>
      <Link href="/" className="mark">Desk Toolkit</Link>
      <nav>
        {PAGES.map(([href, name]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{name}</Link>
        ))}
      </nav>
    </header>
  );
}
