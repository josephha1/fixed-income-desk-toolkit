"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMotion } from "@/lib/motion";
import { ROUND, weakest, type Question, type Skill } from "@/lib/quiz";
import Term from "./Term";
import Words from "./Words";

type Props<Q extends Question> = {
  title: string;
  /** Ten new questions. */
  deal: () => Q[];
  /** One line on how to read the picture. */
  how: string;
  /** The picture beside a question. `picked` is null until there is an answer. */
  picture: (question: Q, picked: number | null) => React.ReactNode;
  skills: Record<string, Skill>;
  best: number | null;
  onFinish: (score: number) => void;
  onOther: () => void;
};

/** One round of ten questions. Every game but the interview uses it: only the questions and the picture differ. */
export default function GameRound<Q extends Question>({ title, deal, how, picture, skills, best, onFinish, onOther }: Props<Q>) {
  const [round, setRound] = useState<Q[] | null>(null); // dealt in the browser, because the server and the browser would draw different questions
  const [picks, setPicks] = useState<number[]>([]);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null), ask = useRef<HTMLHeadingElement>(null), onward = useRef<HTMLButtonElement>(null);
  const [before, setBefore] = useState<number | null>(null); // the best score until this round ended

  const begin = () => { setRound(deal()); setPicks([]); setAt(0); };
  useEffect(begin, [deal]);

  const moving = useMotion();
  const question = round?.[at], picked = picks[at] ?? null, score = picks.filter((p, i) => p === round?.[i].right).length;
  const choose = (i: number, keyboard: boolean) => {
    if (!question || picked != null || !question.answers[i]) return;
    const next = [...picks, i];
    setPicks(next);
    if (next.length === ROUND) { setBefore(best); onFinish(next.filter((p, n) => p === round![n].right).length); }
    if (keyboard) requestAnimationFrame(() => onward.current?.focus({ preventScroll: true }));
  };
  const next = () => {
    setAt(at + 1);
    requestAnimationFrame(() => {
      ask.current?.focus({ preventScroll: true });
      // On a phone the new picture lies above the button that was pressed
      if (box.current!.getBoundingClientRect().top < 0) box.current!.scrollIntoView({ behavior: moving ? "smooth" : "auto", block: "start" });
    });
  };

  // Keys 1 to 4 answer from anywhere on the page, while the game is on screen
  const press = useRef(choose);
  useLayoutEffect(() => { press.current = choose; });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!/^[1-4]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.repeat || (e.target as HTMLElement).closest?.("input, select, textarea, dialog")) return;
      const { top, bottom } = box.current!.getBoundingClientRect();
      if (top < innerHeight * 0.7 && bottom > innerHeight * 0.3) press.current(Number(e.key) - 1, true);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const done = at >= ROUND, right = picked != null && picked === question?.right;
  return (
    <div className="round" ref={box}>
      <div className="round-top">
        <Words>{title}</Words>
        <p>{done ? "Round finished" : `Question ${at + 1} of ${ROUND}`}{best != null && `. Best so far ${best}`}</p>
        {!done && <Run marks={picks.map((p, i) => p === round![i].right)} />}
      </div>

      {done && round ? <Ending {...{ round, picks, score, skills, before, onOther }} again={begin} /> : !question ? <div className="round-wait" /> : (
        <div className="round-body">
          <div className="round-picture">
            {picture(question, picked)}
            <p className="how">{how}</p>
          </div>
          <div className="round-ask">
            <h3 ref={ask} tabIndex={-1}>{explained(question.ask)}</h3>
            <p className="from">{question.source}</p>
            <div className="stones">
              {question.answers.map((a, i) => {
                const mark = picked == null ? "" : i === question.right ? "right" : i === picked ? "wrong" : "left";
                return (
                  <button key={a.text} type="button" className={mark} aria-disabled={picked != null} onClick={(e) => choose(i, e.detail === 0)}>
                    <small>{mark === "right" ? "Right answer" : mark === "wrong" ? "Your answer" : i + 1}</small>
                    <span>{a.text}</span>
                  </button>
                );
              })}
            </div>
            <div className="told">
              {picked != null && (
                <div className="told-top">
                  <b>{right ? "Right." : "Not quite."}</b>
                  <button type="button" className="btn primary" ref={onward} onClick={next}>{at + 1 === ROUND ? "See how you did" : "Next question"}</button>
                </div>
              )}
              <div aria-live="polite">
                {picked == null ? <p className="hint">Tap an answer, or press 1 to 4.</p> : (
                  <>
                    {!right && <p className="slip">{question.answers[picked].slip}</p>}
                    <ul>{question.working.filter((line) => right || !(line.includes(question.answers[picked].slip) || question.answers[picked].slip.includes(line))).map((line) => <li key={line}>{line}</li>)}</ul>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Desk words in a question open their meaning on a tap. The ids are in lib/terms.ts
const WORDS: Record<string, string> = { DV01: "dv01", SOFR: "sofr", "2s10s": "2s10s", duration: "duration", "basis points": "basis-point", steepener: "steepener", spread: "spread", hedge: "hedge" };
function explained(text: string) {
  const seen = new Set<string>();
  return text.split(new RegExp(`(${Object.keys(WORDS).join("|")})`)).map((part, i) => {
    if (i % 2 === 0 || seen.has(part)) return part;
    seen.add(part);
    return <Term key={i} id={WORDS[part]}>{part}</Term>;
  });
}

/** The round as ten candles: filled and one step up for a right answer, hollow and one step down for a wrong one. */
function Run({ marks, large = false }: { marks: boolean[]; large?: boolean }) {
  let level = 0;
  const steps = marks.map((good) => { const from = level; level += good ? 1 : -1; return { good, top: Math.max(from, level) }; });
  const high = Math.max(3, ...steps.map((s) => s.top)), low = Math.min(-1, ...steps.map((s) => s.top - 1)), tall = 60 / (high - low);
  const y = (n: number) => 4 + (high - n) * tall;
  return (
    <svg className={large ? "run large" : "run"} viewBox="0 0 240 68" role="img" aria-label={`${marks.filter(Boolean).length} right out of ${marks.length} so far. Each right answer is a filled candle one step up, each wrong one a hollow candle one step down.`}>
      <line className="base" x1="0" x2="240" y1={y(0)} y2={y(0)} />
      {Array.from({ length: ROUND }, (_, i) => (steps[i]
        ? <rect key={i} className={steps[i].good ? "good" : "miss"} x={i * 24 + 4} width="16" y={y(steps[i].top) + 1} height={tall - 2} rx={Math.min(5, tall / 2 - 1)} />
        : <circle key={i} className="to-come" cx={i * 24 + 12} cy={y(level)} r="2" />))}
    </svg>
  );
}

type EndingProps = { round: Question[]; picks: number[]; score: number; skills: Record<string, Skill>; before: number | null; again: () => void; onOther: () => void };

/** The end of a round: the score, what to practice next, and every answer. */
function Ending({ round, picks, score, skills, before, again, onOther }: EndingProps) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  const worst = weakest(round.map((question, i) => ({ question, picked: picks[i] }))), skill = worst && skills[worst.skill];
  return (
    <div className="ending">
      <div>
        <h3 ref={title} tabIndex={-1}><strong>{score}</strong> of {ROUND} right</h3>
        <Run marks={picks.map((p, i) => p === round[i].right)} large />
        <p>{before == null ? "That is your first score in this game." : score > before ? `A new best. The old one was ${before}.` : score === before ? "The same as your best." : `Your best is ${before}.`}</p>
        <div className="moments">
          <button type="button" className="btn primary" onClick={again}>Play ten more</button>
          <button type="button" className="btn" onClick={onOther}>Pick another game</button>
        </div>
      </div>
      <div className="practice">
        <h4>What to practice next</h4>
        {skill ? (
          <><b>{skill.name}</b><p>{skill.tip}</p><p>You missed this {worst.missed === 1 ? "once" : `${worst.missed} times`}. <Link href={skill.href}>{skill.link}</Link></p></>
        ) : <><b>Nothing missed</b><p>All ten were right. Try another game, or do ten more and see if it holds.</p></>}
        <details>
          <summary>All ten answers</summary>
          <ol>{round.map((q, i) => <li key={i} className={picks[i] === q.right ? "good" : "miss"}><span>{q.ask}</span> <b>{q.answers[q.right].text}</b>{picks[i] !== q.right && <em>Your answer: {q.answers[picks[i]].text}</em>}</li>)}</ol>
        </details>
      </div>
    </div>
  );
}
