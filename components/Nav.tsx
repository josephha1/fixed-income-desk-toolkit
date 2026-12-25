"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  ["/", "Rates"],
  ["/time-machine", "Time machine"],
  ["/trainer", "Trainer"],
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav>
      {PAGES.map(([href, name]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{name}</Link>
      ))}
    </nav>
  );
}
