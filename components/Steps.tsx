"use client";

import { toggle, useMarks } from "@/lib/progress";

/** Things to try, each with a box to tick. */
export default function Steps({ lesson, steps }: { lesson: string; steps: React.ReactNode[] }) {
  const marks = useMarks();
  return (
    <ol className="steps">
      {steps.map((step, i) => {
        const mark = `${lesson}:${i + 1}`;
        return <li key={mark}><label><input type="checkbox" checked={marks.includes(mark)} onChange={() => toggle(mark)} /><span>{step}</span></label></li>;
      })}
    </ol>
  );
}
