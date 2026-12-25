"use client";

// The opening of every lab: one large sentence that rewrites itself, a few cases to try, and three ways to keep your numbers.
import { Children, Fragment, useState } from "react";
import { Figure } from "./DealParts";
import Reveal from "./Reveal";

/** A number set into the sentence. It glides to its new value. */
export const LabNumber = ({ value, format }: { value: number; format: (v: number) => string }) => (
  <span className="lab-n"><Figure value={value} format={format} /></span>
);

/** The large sentence. Its words settle one after the other. `shape` names the wording, so a new wording settles again. */
export function LabSay({ shape, children }: { shape: string; children: React.ReactNode }) {
  // A word is everything between two spaces, so a full stop stays with the number before it
  const words: React.ReactNode[][] = [[]];
  Children.toArray(children).forEach((part) => {
    if (typeof part !== "string" && typeof part !== "number") { words[words.length - 1].push(part); return; }
    String(part).split(/\s+/).forEach((piece, i) => { if (i) words.push([]); if (piece) words[words.length - 1].push(piece); });
  });
  return (
    <Reveal as="p" key={shape} className="lab-say">
      {words.filter((word) => word.length).map((word, i) => (
        <Fragment key={i}>{i > 0 && " "}<span className="word" style={{ "--i": i / 4 } as React.CSSProperties}>{word}</span></Fragment>
      ))}
    </Reveal>
  );
}

/** `says` tells in one sentence what the case changes. `on` is true while the inputs match it. */
export type Choice = { name: string; hint: string; says: string; on: boolean; pick: () => void };
type Props = {
  say: React.ReactNode; children: React.ReactNode; choices: Choice[];
  /** Shown when the inputs match none of the cases. */
  own: string;
  /** The inputs. A new object means a new case, so the note about a copied link goes away. */
  now: object;
  disabled: boolean; link: () => string; save: () => void; restart: () => void;
};

export default function LabCase({ say, children, choices, own, now, disabled, link, save, restart }: Props) {
  return (
    <section className="lab-case">
      {say}
      <div className="lab-try">
        <h2>Try a case</h2>
        <div className="lab-cases" role="group" aria-label="Cases to try">
          {choices.map((c) => (
            <button key={c.name} aria-pressed={c.on} disabled={disabled} onClick={c.pick}><b>{c.name}</b><span>{c.hint}</span></button>
          ))}
        </div>
      </div>
      <p className="lab-changed" role="status">{choices.find((c) => c.on)?.says ?? own}</p>
      <div className="lab-under">{children}</div>
      <Keep now={now} link={link} save={save} restart={restart} disabled={disabled} />
    </section>
  );
}

function Keep({ now, link, save, restart, disabled }: Pick<Props, "now" | "link" | "save" | "restart" | "disabled">) {
  const [copied, setCopied] = useState<{ now: object; blocked: string } | null>(null);
  async function copy() {
    const text = link();
    try { await navigator.clipboard.writeText(text); setCopied({ now, blocked: "" }); }
    catch { setCopied({ now, blocked: text }); }
  }
  const fresh = copied?.now === now ? copied : null;
  return (
    <div className="lab-keep">
      <button className="btn" onClick={copy}>Copy a link to this case</button>
      <button className="btn" disabled={disabled} onClick={save}>Download the numbers</button>
      <button className="btn" disabled={disabled} onClick={restart}>Start again</button>
      <p role="status">{fresh && (fresh.blocked ? "Your browser did not allow copying. Here is the link:" : "Copied. The link opens exactly this case.")}</p>
      {fresh?.blocked && <input type="text" readOnly value={fresh.blocked} aria-label="Link to this case" onFocus={(e) => e.currentTarget.select()} />}
    </div>
  );
}
