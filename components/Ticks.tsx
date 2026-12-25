"use client";

import { toggle, useMarks } from "@/lib/progress";

/** A list with a box to tick on every line: things to try in a lesson, or the points of an answer. `of` names what the list belongs to. */
export default function Ticks({ of, lines }: { of: string; lines: React.ReactNode[] }) {
  const marks = useMarks();
  return (
    <ol className="tick-list">
      {lines.map((line, i) => {
        const mark = `${of}:${i + 1}`;
        return <li key={mark}><label><input type="checkbox" checked={marks.includes(mark)} onChange={() => toggle(mark)} /><span>{line}</span></label></li>;
      })}
    </ol>
  );
}
