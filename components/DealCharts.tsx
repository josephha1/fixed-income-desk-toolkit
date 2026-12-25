"use client";

import { useState } from "react";
import { million, percent, times, type Run, type Table } from "@/lib/deal";

export const LAYERS = [
  { key: "revolver", name: "Revolver", color: "grey" },
  { key: "loan", name: "Term loan", color: "s1" },
  { key: "secured", name: "Secured notes", color: "now" },
  { key: "unsecured", name: "Unsecured notes", color: "then" },
] as const;
const SOURCE_COLORS: Record<string, string> = { "Term loan": "s1", "Secured notes": "now", "Unsecured notes": "then", "Sponsor equity": "s2" };

/** Two towers of equal height: where the money comes from and where it goes. */
export function SourcesAndUses({ run }: { run: Run }) {
  const total = Object.values(run.uses).reduce((a, b) => a + b, 0);
  const tower = (title: string, parts: [string, number][], color: (name: string, i: number) => string) => (
    <div className="tower">
      <h3>{title}</h3>
      {parts.filter(([, v]) => v > 0).map(([name, value], i) => (
        <div key={name} className="block" style={{ flexGrow: value / total }}>
          <i className={color(name, i)} /><span>{name}</span><b>{million(value)}</b>
          {value / total > 0.06 && <small>{times(value / run.ebitda)}, {Math.round((value / total) * 100)}%</small>}
        </div>
      ))}
    </div>
  );
  return (
    <div className="chart towers">
      {tower("Sources", Object.entries(run.sources).reverse(), (n) => SOURCE_COLORS[n])}
      {tower("Uses", Object.entries(run.uses), (_, i) => (i ? "grey" : "pale"))}
    </div>
  );
}

/** Debt left at close and at the end of each year, stacked by who is owed. */
export function DebtColumns({ run }: { run: Run }) {
  const [on, setOn] = useState<number | null>(null);
  const start = { revolver: 0, loan: run.sources["Term loan"], secured: run.sources["Secured notes"], unsecured: run.sources["Unsecured notes"] };
  const columns = [{ label: "Close", leverage: run.debt / run.ebitda, ...start }, ...run.years.map((y) => ({ label: `Year ${y.year}`, ...y }))];
  const top = Math.max(...columns.map((c) => c.revolver + c.loan + c.secured + c.unsecured), 1);
  return (
    <div className="chart">
      <div className="legend">{LAYERS.map((l) => <span key={l.key}><i className={l.color} />{l.name}</span>)}</div>
      <div className="columns" onPointerLeave={() => setOn(null)}>
        {columns.map((c, n) => (
          <button key={c.label} className="column" onPointerEnter={() => setOn(n)} onFocus={() => setOn(n)} onBlur={() => setOn(null)}
            aria-label={`${c.label}: ${LAYERS.map((l) => `${l.name} ${million(c[l.key])}`).join(", ")}`}>
            <b>{times(c.leverage)}</b>
            <span className="pile">
              {[...LAYERS].reverse().filter((l) => c[l.key] > 0.5).map((l) => <i key={l.key} className={l.color} style={{ height: `${(c[l.key] / top) * 100}%` }} />)}
            </span>
            <span>{c.label}</span>
          </button>
        ))}
      </div>
      <p className="readout" aria-live="polite">
        {on == null ? "Point at a column to see each layer. The figure on top is debt divided by EBITDA."
          : LAYERS.filter((l) => columns[on][l.key] > 0.5).map((l) => `${l.name} ${million(columns[on][l.key])}`).join(" · ") || "No debt left"}
      </p>
    </div>
  );
}

/** Steps from the sponsor's cheque to what it gets back. */
export function Bridge({ start, parts, end }: { start: number; parts: [string, number][]; end: number }) {
  let level = start;
  const steps = parts.map(([name, value]) => { const from = level; level += value; return { name, value, low: Math.min(from, level), high: Math.max(from, level) }; });
  const bars = [{ name: "Equity in", value: start, low: 0, high: start, end: true }, ...steps, { name: "Equity out", value: end, low: 0, high: end, end: true }];
  const top = Math.max(...bars.map((b) => b.high), 1), bottom = Math.min(0, ...bars.map((b) => b.low));
  return (
    <div className="chart bridge">
      {bars.map((b) => (
        <div key={b.name}>
          <span>{b.name}</span>
          <span className="track"><i className={"end" in b ? "s2" : b.value < 0 ? "then" : "now"} style={{ left: `${((b.low - bottom) / (top - bottom)) * 100}%`, width: `${Math.max(((b.high - b.low) / (top - bottom)) * 100, 0.4)}%` }} /></span>
          <b>{"end" in b ? million(b.value) : `${b.value > 0 ? "+" : ""}${million(b.value)}`}</b>
        </div>
      ))}
    </div>
  );
}

type HeatProps = {
  title: string; note: string; table: Table; rowName: string; columnName: string;
  row: (v: number) => string; column: (v: number) => string; show?: "irr" | "cover";
};
/** A sensitivity table. Shade shows good or bad, and the number is always printed. */
export function HeatTable({ title, note, table, rowName, columnName, row, column, show = "irr" }: HeatProps) {
  const level = (v: number) => (show === "irr" ? (v >= 20 ? 4 : v >= 15 ? 3 : v >= 10 ? 2 : v >= 0 ? 1 : 0) : v >= 2 ? 4 : v >= 1.5 ? 3 : v >= 1.2 ? 2 : v >= 1 ? 1 : 0);
  return (
    <section className="panel">
      <h2>{title}</h2>
      <p className="lead">{note}</p>
      <div className="scroll">
        <table className="heat">
          <thead>
            <tr><td /><th colSpan={table.columns.length}>{columnName}</th></tr>
            <tr><th>{rowName}</th>{table.columns.map((c) => <th key={c}>{column(c)}</th>)}</tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => (
              <tr key={r}><th>{row(r)}</th>
                {table.cells[i].map((v, j) => v == null ? <td key={j}>n/a</td>
                  : <td key={j} className={`h${level(v)}${i === 2 && (show === "irr" ? j === 2 : j === 1) ? " base" : ""}`}>{show === "irr" ? percent(v) : times(v, 2)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
