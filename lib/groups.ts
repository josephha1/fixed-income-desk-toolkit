// The groups of lib/pages.ts, each with one line that helps a visitor choose. The header, the phone menu and the footer use them.
import type { ImageName } from "./images";
import { PAGES, type Group } from "./pages";

const LINES: Record<Group, string> = {
  Markets: "What yields, spreads and the Fed are doing.",
  Labs: "Put in your own numbers and see what happens.",
  Read: "What happened, from official sources.",
  Learn: "Start here if bonds are new to you.",
};
export const GROUPS = (Object.keys(LINES) as Group[]).map((name) => ({ name, line: LINES[name], pages: PAGES.filter((p) => p.group === name) }));

/** The picture beside each page in the header. It is the one that the page opens with, where it has one. */
export const PICTURES: Record<string, ImageName> = {
  "/rates": "treasury", "/charts": "ticker", "/time-machine": "floor", "/credit": "offices", "/projections": "boardroom",
  "/deal-lab": "chrysler", "/bond-lab": "bills", "/relative-value": "floorToday", "/curve-lab": "towers", "/paper-desk": "floor",
  "/letter": "newspaper", "/lessons": "hidden", "/money": "coins", "/trainer": "floor", "/quiz": "ticker", "/glossary": "newspaper", "/methodology": "offices",
};
