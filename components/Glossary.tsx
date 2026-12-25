"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWidth } from "./BondGlide";
import FlashCards from "./FlashCards";
import Huge from "./Huge";
import RingLink from "./RingLink";
import Words from "./Words";
import { mixList, useGlide } from "@/lib/glide";
import { useMotion } from "@/lib/motion";
import { PAGES } from "@/lib/pages";
import { quietFocus } from "@/lib/quiet";
import { TERM, TERMS } from "@/lib/terms";

const FIRST = "basis-point";
/** Every letter that starts a word, with its words. */
const LETTERS = [...new Set(TERMS.map((t) => t.term[0].toUpperCase()))].map((letter) => ({ letter, terms: TERMS.filter((t) => t.term[0].toUpperCase() === letter) }));

/** The page address can name the word to open, for example /glossary?word=dv01 */
export function GlossaryFromAddress() {
  return <Glossary asked={useSearchParams().get("word")} />;
}

export default function Glossary({ asked = null }: { asked?: string | null }) {
  const wanted = asked && TERM[asked] ? asked : FIRST;
  const [id, setId] = useState(wanted);
  const [running, setRunning] = useState(false); // a finger is running along the alphabet
  const [search, setSearch] = useState("");
  const stage = useRef<HTMLElement>(null), title = useRef<HTMLHeadingElement>(null);
  const moving = useMotion();
  useEffect(() => setId(wanted), [wanted]);

  const word = TERM[id]!, page = PAGES.find((p) => p.href === word.page);
  const address = (next: string) => history.replaceState(null, "", `?word=${next}`);
  function open(next: string) {
    setId(next); address(next);
    stage.current?.scrollIntoView({ behavior: moving ? "smooth" : "auto", block: "start" });
    title.current?.focus({ preventScroll: true });
  }

  const found = useMemo(() => {
    const text = search.trim().toLowerCase();
    if (!text) return [];
    const score = (t: (typeof TERMS)[number]) => {
      const name = t.term.toLowerCase();
      return name.startsWith(text) ? 0 : name.includes(text) ? 1 : t.short.toLowerCase().includes(text) ? 2 : t.desk.toLowerCase().includes(text) ? 3 : 9;
    };
    return TERMS.map((t) => ({ t, s: score(t) })).filter((x) => x.s < 9).sort((a, b) => a.s - b.s).map((x) => x.t);
  }, [search]);

  return (
    <>
      <section className="gl-stage" ref={stage} aria-label="One word at a time">
        <div className="gl-find">
          <label htmlFor="gl-search">Find a word</label>
          <input
            id="gl-search" type="search" value={search} placeholder="Try duration" autoComplete="off" spellCheck={false}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && found[0]) open(found[0].id); }}
          />
          {search.trim() && (
            <p role="status">
              {found.length === 0 ? "No word here has that in it." : found.slice(0, 6).map((t) => <button key={t.id} className="btn" aria-pressed={t.id === id} onClick={() => { setId(t.id); address(t.id); }}>{t.term}</button>)}
            </p>
          )}
        </div>
        <Alphabet id={id} onRun={(next) => { setRunning(true); setId(next); }} onRest={(next) => { setRunning(false); setId(next); address(next); }} />
        <article>
          <h2 ref={title} tabIndex={-1}><Huge key={running ? "running" : id} term={word.term} still={running} /></h2>
          <p className="gl-short">{word.short}</p>
          <div className="gl-more">
            <div className="gl-desk">
              <h3>What the desk adds</h3><p>{word.desk}</p>
              {word.example && <><h3>With small numbers</h3><p>{word.example}</p></>}
            </div>
            {word.value && (
              <div className="gl-value" style={{ "--n": word.value.length } as React.CSSProperties}>
                <h3>Latest number</h3><b>{word.value}</b><p>{word.of}</p>
              </div>
            )}
          </div>
          <div className="gl-next">
            <div>
              <span>Related words</span>
              {word.also?.map((next) => <button key={next} className="btn" onClick={() => open(next)}>{TERM[next]!.term}</button>)}
            </div>
            {page && <RingLink href={page.href}>See it on the {page.name} page</RingLink>}
          </div>
        </article>
      </section>

      <section className="mo-band deep gl-wall">
        <Words className="mo-big">Every word</Words>
        <dl>
          {LETTERS.map(({ letter, terms }) => (
            <div key={letter}>
              <dt>{letter}</dt>
              <dd>{terms.map((t) => (
                <Link key={t.id} href={`/glossary?word=${t.id}`} scroll={false} aria-current={t.id === id ? "true" : undefined}
                  onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); open(t.id); }}>{t.term}</Link>
              ))}</dd>
            </div>
          ))}
        </dl>
      </section>

      <FlashCards onOpen={open} />
    </>
  );
}

/** A ruler with one mark for each word. Run a finger along it: the marks rise like a wave, and the word changes. */
function Alphabet({ id, onRun, onRest }: { id: string; onRun: (id: string) => void; onRest: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box, 1168), H = 140, last = TERMS.length - 1, gap = W / TERMS.length;
  const index = TERMS.findIndex((t) => t.id === id);
  const at = useMemo(() => [index], [index]);
  const [crest] = useGlide<(number | null)[]>(at, mixList, box, { ms: 420 }) as number[];
  const small = W < 520, reach = small ? 4.5 : 3, rise = (i: number) => Math.exp(-(((i - crest) / reach) ** 2));
  const x = (i: number) => gap * (i + 0.5);
  const near = (e: React.PointerEvent) => TERMS[Math.max(0, Math.min(last, Math.floor((e.clientX - box.current!.getBoundingClientRect().left) / gap)))].id;
  // Each letter stands over the middle of its words, but never closer than `room` to the next letter.
  const room = small ? 13 : 24, letters = LETTERS.map(({ letter, terms }) => {
    const from = TERMS.indexOf(terms[0]), to = from + terms.length - 1;
    return { letter, from, to, x: x((from + to) / 2) };
  });
  letters.forEach((one, i) => { if (i) one.x = Math.max(one.x, letters[i - 1].x + room); });
  letters.reverse().forEach((one, i) => { one.x = Math.min(one.x, W - room * (i + 0.5)); });
  return (
    <div className="gl-ruler" ref={box}>
      <p>Run a finger along the alphabet</p>
      <svg
        {...quietFocus} width={W} height={H} role="slider" tabIndex={0} aria-label="Words from A to Z. Use the arrow keys"
        aria-valuemin={1} aria-valuemax={last + 1} aria-valuenow={index + 1} aria-valuetext={TERMS[index].term}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onRun(near(e)); }}
        onPointerMove={(e) => { if (e.buttons) onRun(near(e)); }}
        onPointerUp={(e) => onRest(near(e))} onPointerCancel={() => onRest(id)}
        onKeyDown={(e) => {
          const to = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, Home: 0, End: last }[e.key];
          if (to == null) return;
          e.preventDefault(); onRest(TERMS[Math.max(0, Math.min(last, to))].id);
        }}
      >
        {TERMS.map((t, i) => {
          const tall = 12 + 44 * rise(i), thick = Math.min(9, gap * 0.42);
          return <rect key={t.id} className={i === index ? "on" : ""} x={x(i) - thick / 2} y={H - 8 - tall} width={thick} height={tall} rx={thick / 2} />;
        })}
        {letters.map(({ letter, from, to, x: across }) => {
          // The letter of the word on show grows and steps up, clear of its neighbours.
          const away = Math.max(from - crest, crest - to, 0), now = Math.exp(-((away / 0.7) ** 2));
          return <text key={letter} x={across} y={H - 28 - 44 * rise((from + to) / 2) - now * (small ? 13 : 8)} style={{ fontSize: small ? 11 + 17 * now : 17 + 25 * now }}>{letter}</text>;
        })}
      </svg>
    </div>
  );
}
