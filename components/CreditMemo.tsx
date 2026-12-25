"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Part } from "./DealParts";
import Words from "./Words";
import { usePython } from "@/lib/engine";

type Test = { name: string; value: string; good: string; weak: string; result: "pass" | "condition" | "fail" };
export type Memo = {
  company: string; decision: string; reason: string; conditions: string[]; tests: Test[];
  sections: { title: string; lines: string[] }[]; text: string;
};
// `isOpening` is true while the inputs are untouched, so the memo built ahead of time still fits them.
type Props = { args: object; opening: Memo; isOpening: boolean; blocked: string | null };

const LISTS = ["Strengths", "Risks"];
const VERDICT = { pass: "Pass", condition: "Needs a fix", fail: "Fail" };

/** The memo as it stood before the latest move. Steps less than 1.5 seconds apart count as one move. */
function useBefore(memo: Memo): Memo | null {
  const [before, setBefore] = useState<Memo | null>(null);
  const last = useRef({ memo, time: -Infinity });
  useEffect(() => {
    const old = last.current;
    if (old.memo.text === memo.text) return;
    const now = performance.now();
    if (now - old.time > 1500) setBefore(old.memo);
    last.current = { memo, time: now };
  }, [memo]);
  // A different company is a new memo, so nothing in it counts as changed
  return before?.company === memo.company ? before : null;
}

/** Marks the words that are not in the old line. */
function Changed({ line, old }: { line: string; old: string | undefined }) {
  if (old === line || old === undefined) return line;
  const a = old.split(" "), b = line.split(" ");
  // Longest run of shared words: common[i][j] counts the matches in a from i on and in b from j on
  const common = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
    common[i][j] = a[i] === b[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);
  }
  if (common[0][0] < b.length / 2) return <mark>{line}</mark>;      // mostly new, so mark the whole line
  const parts: { text: string; fresh: boolean }[] = [];
  for (let i = 0, j = 0; j < b.length;) {
    if (i < a.length && a[i] === b[j]) { parts.push({ text: b[j], fresh: false }); i++; j++; }
    else if (i < a.length && common[i + 1][j] >= common[i][j + 1]) i++;
    else { parts.push({ text: b[j], fresh: true }); j++; }
  }
  return parts.map((p, n) => <Fragment key={n}>{n > 0 && " "}{p.fresh ? <mark>{p.text}</mark> : p.text}</Fragment>);
}

export default function CreditMemo({ args, opening, isOpening, blocked }: Props) {
  const { result, error, ready } = usePython<Memo>("credit_memo", args, opening);
  const before = useBefore(result);
  const [copied, setCopied] = useState({ text: "", note: "" });

  if (blocked || error) return <Part title="No memo for these inputs">The model cannot run this deal. The message above says why.</Part>;
  if (!ready && !isOpening) return <Part title="Writing the memo">Python is still loading.</Part>;

  /** The line of the old memo to compare with: the same words if they are there, or else the same place in the list. */
  const was = (list: string[] | undefined, line: string, i: number) => (before ? (list?.includes(line) ? line : list?.[i] ?? "") : undefined);

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied({ text: result.text, note: "Copied." });
    } catch {
      setCopied({ text: result.text, note: "Your browser blocked copying. Select the text and copy it by hand." });
    }
  }

  return (
    <section className="panel memo">
      <div className="title">
        <Words>{`Would you lend to ${result.company}?`}</Words>
        <div>
          <span role="status">{copied.text === result.text ? copied.note : ""}</span>
          <button className="btn" onClick={copy}>Copy memo</button>
        </div>
      </div>
      <p className="lab-look">Look for the recommendation first, then for the reason under it. This is a lender's credit memo about a made-up company, and it rewrites itself when you move an input. The downside case, the first break and the recovery use the settings on the Stress test tab.</p>
      {before && before.text !== result.text && <p className="fresh"><mark>Highlighted</mark> words changed with your last move.</p>}
      <div className={`decision ${result.tests.some((t) => t.result === "fail") ? "declined" : ""}`}>
        <span>Recommendation</span>
        <strong><Changed line={result.decision} old={before?.decision} /></strong>
        <p><Changed line={result.reason} old={before?.reason} /></p>
        {result.conditions.length > 0 && <ol>{result.conditions.map((c, i) => <li key={i}><Changed line={c} old={was(before?.conditions, c, i)} /></li>)}</ol>}
      </div>
      {result.sections.map(({ title, lines }) => {
        const old = before?.sections.find((s) => s.title === title)?.lines;
        const text = (l: string, i: number) => <Changed line={l} old={was(old, l, i)} />;
        return (
          <div className="clause" key={title}>
            <h3>{title}</h3>
            {LISTS.includes(title) ? <ul>{lines.map((l, i) => <li key={i}>{text(l, i)}</li>)}</ul> : <div>{lines.map((l, i) => <p key={i}>{text(l, i)}</p>)}</div>}
          </div>
        );
      })}
      <h3>How the recommendation is made</h3>
      <div className="scroll"><table>
        <thead><tr><th>Test</th><th>This deal</th><th>Good</th><th>Declined if</th><th>Result</th></tr></thead>
        <tbody>{result.tests.map((t, i) => (
          <tr key={t.name} className={t.result}><td>{t.name}</td><td><Changed line={t.value} old={before?.tests[i]?.value} /></td><td>{t.good}</td><td>{t.weak}</td><td><span>{VERDICT[t.result]}</span></td></tr>
        ))}</tbody>
      </table></div>
      <p className="lead">One fail means decline. A result between the two limits means approve with a condition. These limits are teaching rules chosen for this site. Real lenders set their own, and they look at far more than six numbers.</p>
    </section>
  );
}
