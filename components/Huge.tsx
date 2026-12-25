"use client";

import { words } from "./Words";
import { useMotion } from "@/lib/motion";

/** Width of each letter of the title font at 100 pixels, so that a word can be set as large as the page allows. */
const WIDTH: Record<string, number> = {
  a: 103, b: 107, c: 96, d: 107, e: 96, f: 64, g: 91, h: 98, i: 33, j: 33, k: 91, l: 33, m: 162, n: 97, o: 99, p: 103, q: 107, r: 53, s: 81, t: 60, u: 97, v: 89, w: 143, x: 95, y: 90, z: 87,
  A: 113, B: 111, C: 129, D: 127, E: 111, F: 110, G: 131, H: 125, I: 39, L: 91, M: 155, N: 127, O: 130, P: 115, R: 120, S: 103, T: 107, V: 113, Y: 104, Z: 117,
  "0": 112, "1": 60, "2": 104, " ": 28, "-": 56,
};
const wide = (text: string) => [...text].reduce((sum, c) => sum + (WIDTH[c] ?? 130), 0) / 100;
/** One line, or the two lines that are closest in width. */
function lines(term: string): string[] {
  const parts = term.split(" ");
  const cuts = parts.slice(1).map((_, i) => [parts.slice(0, i + 1).join(" "), parts.slice(i + 1).join(" ")]);
  return cuts.sort((a, b) => Math.max(...a.map(wide)) - Math.max(...b.map(wide)))[0] ?? [term];
}
/** A desk word set as large as its box allows. Its words settle one after the other, unless `still` is given. */
export default function Huge({ term, still }: { term: string; still?: boolean }) {
  const rows = lines(term), moving = useMotion();
  return (
    <span className="gl-huge" data-reveal={still || !moving ? undefined : "go"} style={{ "--w": Math.max(...rows.map(wide)), "--rows": rows.length } as React.CSSProperties}>
      {rows.map((row) => <span key={row}>{words(row)}{" "}</span>)}
    </span>
  );
}
