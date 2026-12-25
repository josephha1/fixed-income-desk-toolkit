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

/** The picture beside each page in the header. Several names in lib/images.ts share one photograph,
    so these are chosen to differ inside a group. Then every row you point at brings a new one. */
export const PICTURES: Record<string, ImageName> = {
  "/rates": "treasury", "/charts": "exchange", "/time-machine": "note", "/credit": "newspaper", "/projections": "towers",
  "/deal-lab": "floorToday", "/bond-lab": "certificate", "/relative-value": "woolworth", "/curve-lab": "towers",
  "/money": "note", "/trainer": "hidden", "/glossary": "newspaper", "/methodology": "towers",
};
