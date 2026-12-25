"use client";

import { useState } from "react";
import type { Brief, Fact } from "@/lib/brief";
import { formatDate } from "@/lib/format";
import { signed } from "@/lib/money";

/** The exact stored value, before the brief rounded it. */
function exact({ value, unit, change }: Fact): string {
  if (typeof value === "string") return unit === "date" ? formatDate(value) : value;
  if (unit === "percentile") return `${value} out of 100`;
  if (unit === "x") return `${value} times`;
  const text = change ? signed(value, Number.isInteger(value) ? 0 : 1) : String(value).replace("-", "−");
  return unit === "%" ? `${text}%` : unit === "number" ? text : `${text} ${unit}`;
}

const PERIODS = [["day", "1 day"], ["week", "1 week"], ["month", "1 month"], ["quarter", "1 quarter"]];

function Num({ id, picked, pick, children }: { id: string; picked: string; pick: (id: string) => void; children: React.ReactNode }) {
  const choose = () => pick(id);
  // A span, because a real button cannot wrap onto a second line in the middle of a sentence
  return <span className="num" role="button" tabIndex={0} aria-pressed={id === picked} onPointerEnter={choose} onFocus={choose} onClick={choose}>{children}</span>;
}

export default function BriefView({ data }: { data: Brief }) {
  const { brief, facts } = data;
  const [picked, setPicked] = useState("y10");
  const fact = facts[picked];

  /** Turns "[5.04%|y10]" into a number that shows its fact. */
  const write = (text: string) => text.split(/(\[[^[\]|]+\|\w+\])/).map((part, i) => {
    const marker = part.match(/^\[([^|]+)\|(\w+)\]$/);
    return marker ? <Num key={i} id={marker[2]} picked={picked} pick={setPicked}>{marker[1]}</Num> : part;
  });

  return (
    <div className="brief">
      <article>
        <div className="title">
          <p className="byline">{formatDate(data.date)}. {data.written_by === "rules" ? "Written by rules" : `Written by ${data.written_by}`}.</p>
          <button className="btn primary" onClick={() => window.print()}>Print one page</button>
        </div>
        {data.note && <p className="lead">{data.note}</p>}
        <h2 className="headline">{write(brief.headline)}</h2>

        {([["Rates", brief.rates], ["Money markets", brief.money_markets], ["Credit", brief.credit]] as const).map(([name, text]) => (
          <section className="clause" key={name}><h3>{name}</h3><p>{write(text)}</p></section>
        ))}

        <section className="clause">
          <h3>Curve moves</h3>
          <div className="scroll"><table>
            <thead><tr><th>Over</th><th>2-year</th><th>10-year</th><th>2s10s</th><th>Name</th></tr></thead>
            <tbody>{PERIODS.map(([key, label]) => (
              <tr key={key}><td>{label}</td>
                {["2y", "10y", "slope"].map((c) => <td key={c}><Num id={`${key}_${c}`} picked={picked} pick={setPicked}>{exact(facts[`${key}_${c}`])}</Num></td>)}
                <td>{facts[`${key}_move`].value}</td></tr>
            ))}</tbody>
          </table></div>
        </section>

        <section className="clause">
          <h3>What to watch</h3>
          <ol>{brief.watch.map((item) => <li key={item}>{write(item)}</li>)}</ol>
        </section>

        <section className="trades">
          {brief.trades.map((t, i) => (
            <div key={i}>
              <h3>Trade idea {i + 1}, for learning</h3>
              <h2>{write(t.title)}</h2>
              <p>{write(t.idea)}</p>
              <dl>
                <dt>Why</dt><dd>{write(t.reasoning)}</dd>
                <dt>Risk</dt><dd>{write(t.risk)}</dd>
                <dt>Wrong if</dt><dd>{write(t.wrong)}</dd>
              </dl>
            </div>
          ))}
        </section>
        <p className="lead">The trade ideas are exercises and not advice. Bonds and companies are made up. Treasury yields, SOFR and the credit measures are real, and they are end-of-day or older.</p>
      </article>

      <aside aria-live="polite">
        <span>Where this number comes from</span>
        <b className={fact.unit === "text" ? "words" : ""}>{exact(fact)}</b>
        <p>{fact.label}</p>
        <p>{formatDate(fact.date)}</p>
        <p>{fact.source}</p>
        {fact.made_up && <p><strong>Made-up data.</strong></p>}
      </aside>
    </div>
  );
}
