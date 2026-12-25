"use client";

import { useEffect, useRef, useState } from "react";
import Huge from "./Huge";
import Words from "./Words";
import { TERM, TERMS } from "@/lib/terms";

const SIZE = 10;

/** Ten words at a time. Say what the word means, turn the card, and say honestly whether you knew it. */
export default function FlashCards({ onOpen }: { onOpen: (id: string) => void }) {
  const [deck, setDeck] = useState<string[]>([]);
  const [marks, setMarks] = useState<boolean[]>([]); // one for each card answered: true if you knew it
  const [turned, setTurned] = useState(false);
  const card = useRef<HTMLButtonElement>(null), score = useRef<HTMLDivElement>(null);
  const at = marks.length, word = TERM[deck[at] ?? ""], over = deck.length > 0 && at === deck.length;
  // Each new card takes the keyboard, so Space always turns it and never scrolls the page.
  useEffect(() => { if (deck.length) (card.current ?? score.current)?.focus({ preventScroll: true }); }, [deck, at]);

  function deal(ids: string[]) { setDeck(ids); setMarks([]); setTurned(false); }
  function shuffled(ids: string[]) {
    const left = [...ids], out: string[] = [];
    while (left.length) out.push(...left.splice(Math.floor(Math.random() * left.length), 1));
    return out;
  }
  function mark(knew: boolean) {
    if (!turned) { setTurned(true); return; } // look at the meaning before you grade yourself
    setMarks([...marks, knew]); setTurned(false);
  }

  const missed = deck.filter((_, i) => marks[i] === false);
  return (
    <section
      className="mo-band lime last gl-cards"
      onKeyDown={(e) => {
        if (!word || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
        e.preventDefault(); mark(e.key === "ArrowRight");
      }}
    >
      <div>
        <Words className="mo-big">Could you say it out loud?</Words>
        <p className="mo-lede">In an interview nobody hands you the definition. Read the word, say what it means, then turn the card and be honest.</p>
        <p className="gl-keys"><kbd>Space</kbd> turns the card <kbd>Right</kbd> I knew it <kbd>Left</kbd> not yet</p>
        <button className="btn" onClick={() => deal(shuffled(TERMS.map((t) => t.id)).slice(0, SIZE))}>{deck.length ? "Deal ten new words" : "Deal ten words"}</button>
      </div>
      <div className="gl-table">
        {deck.length > 0 && <p className="gl-dots" role="img" aria-label={`${at} of ${deck.length} done, ${marks.filter(Boolean).length} known`}>{deck.map((id, i) => <i key={id} className={marks[i] === true ? "yes" : marks[i] === false ? "no" : i === at ? "now" : ""} />)}</p>}
        {word && (
          <>
            <button key={word.id} ref={card} className="gl-card" onClick={() => setTurned(!turned)} aria-label={turned ? undefined : `${word.term}. Turn the card`}>
              <span className={turned ? "gl-turn turned" : "gl-turn"}>
                <span className="gl-face" aria-hidden={turned}><Huge term={word.term} still /><small>Say it, then tap to turn</small></span>
                <span className="gl-face back" aria-hidden={!turned}><b>{word.term}</b><span>{word.short}</span><small>{word.desk}</small></span>
              </span>
            </button>
            <p className="gl-marks" aria-live="polite">
              <button className="btn" disabled={!turned} onClick={() => mark(false)}>Not yet</button>
              <button className="btn" disabled={!turned} onClick={() => mark(true)}>I knew it</button>
            </p>
          </>
        )}
        {!deck.length && <div className="gl-card waiting" aria-hidden="true"><span className="gl-turn"><span className="gl-face"><Huge term="DV01" still /></span></span></div>}
        {over && (
          <div className="gl-over" ref={score} tabIndex={-1}>
            <b>{marks.filter(Boolean).length} of {deck.length}</b>
            {missed.length === 0 ? <p>You knew them all.</p> : <>
              <p>Read these once more:</p>
              <p>{missed.map((id) => <button key={id} className="btn" onClick={() => onOpen(id)}>{TERM[id]!.term}</button>)}</p>
              <button className="btn dark" onClick={() => deal(shuffled(missed))}>Try only these again</button>
            </>}
          </div>
        )}
      </div>
    </section>
  );
}
