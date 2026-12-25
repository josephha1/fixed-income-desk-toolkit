"use client";

import { useState } from "react";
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

export default function CreditMemo({ args, opening, isOpening, blocked }: Props) {
  const { result, error, ready } = usePython<Memo>("credit_memo", args, opening);
  const [copied, setCopied] = useState({ text: "", note: "" });

  if (blocked || error) return <section className="panel"><h2>No memo for these inputs</h2><p className="lead">The model cannot run this deal. The message above says why.</p></section>;
  if (!ready && !isOpening) return <section className="panel"><h2>Writing the memo</h2><p className="lead">Python is still loading.</p></section>;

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
        <h2>Credit memo: {result.company}</h2>
        <div>
          <span role="status">{copied.text === result.text ? copied.note : ""}</span>
          <button className="btn" onClick={copy}>Copy memo</button>
        </div>
      </div>
      <p className="lead">A teaching example about a made-up company. It rewrites itself when you move an input. The downside case, the first break and the recovery use the settings on the Stress test tab.</p>
      <div className="decision">
        <span>Recommendation</span>
        <strong>{result.decision}</strong>
        <p>{result.reason}</p>
        {result.conditions.length > 0 && <ol>{result.conditions.map((c) => <li key={c}>{c}</li>)}</ol>}
      </div>
      {result.sections.map(({ title, lines }) => (
        <div className="clause" key={title}>
          <h3>{title}</h3>
          {LISTS.includes(title) ? <ul>{lines.map((l) => <li key={l}>{l}</li>)}</ul> : <div>{lines.map((l) => <p key={l}>{l}</p>)}</div>}
        </div>
      ))}
      <h3>How the recommendation is made</h3>
      <div className="scroll"><table>
        <thead><tr><th>Test</th><th>This deal</th><th>Good</th><th>Declined if</th><th>Result</th></tr></thead>
        <tbody>{result.tests.map((t) => (
          <tr key={t.name} className={t.result}><td>{t.name}</td><td>{t.value}</td><td>{t.good}</td><td>{t.weak}</td><td>{VERDICT[t.result]}</td></tr>
        ))}</tbody>
      </table></div>
      <p className="lead">One fail means decline. A result between the two limits means approve with a condition. These limits are teaching rules chosen for this site. Real lenders set their own, and they look at far more than six numbers.</p>
    </section>
  );
}
