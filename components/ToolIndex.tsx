import Link from "next/link";
import CurveLine, { type Point } from "./CurveLine";
import Wipe from "./Wipe";
import Words from "./Words";
import type { Page } from "@/lib/pages";
import { places } from "@/lib/river";

/** `shows` says in a few words what the numbers in the picture are. */
export type Tool = Page & { shows: string; picture: React.ReactNode };

/** The home page map. The Treasury curve runs down the page, turned on its side, and the tools sit beside it. */
export default function ToolIndex({ tools, curve, date, children }: { tools: Tool[]; curve: Point[]; date: string; children: React.ReactNode }) {
  const first = curve[0], last = curve[curve.length - 1], { rows, spots } = places(curve.map((p) => p.value), tools.length);
  return (
    <section className="pool" aria-labelledby="tools">
      <div className="pool-top">
        <Words id="tools">Every tool, along the curve</Words>
        <p>
          The lime line is the Treasury curve of {date}, turned on its side. Each stop is a loan to the US government. It starts at
          the {first.label} bill ({first.value.toFixed(2)}%) and ends at the {last.label} bond ({last.value.toFixed(2)}%). Further right means a higher yield.
        </p>
      </div>
      <div className="river">
        <CurveLine curve={curve} />
        <ol style={{ "--rows": rows } as React.CSSProperties}>
          {tools.map((t, i) => {
            const { row, from, to } = spots[i];
            return (
              <li key={t.href} style={{ "--row": row + 1, "--from": Math.ceil(from) + 1, "--to": Math.floor(to) + 1 } as React.CSSProperties}>
                <Link href={t.href}>
                  <Wipe className="art">{t.picture}</Wipe>
                  <span className="words"><strong>{t.name}</strong><span>{t.about}</span><small>{t.shows}</small></span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="small-print">{children}</p>
    </section>
  );
}
