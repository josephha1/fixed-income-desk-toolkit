"use client";

import { usePathname } from "next/navigation";

/** Names the page on <main>, so that each stylesheet in app/styles applies to its own pages only. */
export default function Page({ children }: { children: React.ReactNode }) {
  return <main data-page={usePathname().split("/")[1] || "home"}>{children}</main>;
}
