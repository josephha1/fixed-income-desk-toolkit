"use client";

import { useState } from "react";

type Props = { label: string; formula: string; /** Words in the formula, and what each one means. */ parts: Record<string, string> };

/** A formula whose parts explain themselves when you point at them, tab to them or tap them. */
export default function FormulaParts({ label, formula, parts }: Props) {
  const [active, setActive] = useState<string | null>(null);
  // Longest first, so "dirty price" is found before "price"
  const names = Object.keys(parts).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);

  return (
    <div className="parts">
      <pre tabIndex={0} aria-label={`${label} formulas`}>
        {formula.split(pattern).map((text, i) => (parts[text] ? (
          <button key={i} className={text === active ? "on" : ""} onPointerEnter={() => setActive(text)} onFocus={() => setActive(text)} onClick={() => setActive(text)}>{text}</button>
        ) : text))}
      </pre>
      <p aria-live="polite">{active ? <><b>{active}</b> {parts[active]}</> : "Point at an underlined part to see what it means."}</p>
    </div>
  );
}
