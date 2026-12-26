"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Ring } from "./RingLink";
import { inNewYork, longDay } from "@/lib/calendar";
import { questionOf, quizOf } from "@/lib/dailyQuiz";
import { useMotion } from "@/lib/motion";
import type { Quick } from "@/lib/quizBank";
import { give, lastDays, load, NOTHING, runOf, save, type Saved } from "@/lib/streak";

const LEVELS = { 1: "Warm-up", 2: "Needs a moment", 3: "Tricky" };
const DAYS = 14; // candles in the row

/** The cards on the table. `extra` is a question from an older email: it comes first and does not count for today. */
type Table = { day: string; three: Quick[]; cards: Quick[]; extra: { id: string; pick: number } | null; note: string };

/** An email links to /quiz?q=<question>&a=<answer>. Anything else in the address is ignored. */
function fromEmail() {
  const asked = new URLSearchParams(location.search), question = questionOf(asked.get("q")), a = asked.get("a") ?? "";
  return question && /^\d$/.test(a) && question.answers[Number(a)] ? { question, pick: Number(a) } : null;
}

/** Three questions a day, the same for everyone in the world, and a run of days as candles. */
export default function QuickQuiz() {
  const [table, setTable] = useState<Table | null>(null); // dealt in the browser, because the page is older than today
  const [saved, setSaved] = useState<Saved>(NOTHING);
  const [kept, setKept] = useState(true); // false when the browser blocks storage
  const [at, setAt] = useState(0); // the card on top. After the last one comes the result
  const box = useRef<HTMLElement>(null), title = useRef<HTMLHeadingElement>(null), onward = useRef<HTMLButtonElement>(null), told = useRef<HTMLDivElement>(null);
  const moving = useMotion();

  const picks = (table && saved.picks[table.day]) ?? {};
  const pickOf = (card: Quick | undefined) => (!card ? null : table?.extra?.id === card.id ? table.extra.pick : picks[card.id] ?? null);
  const card = table?.cards[at], picked = pickOf(card), over = table != null && !card;
  const keep = (next: Saved) => { setSaved(next); setKept(save(next)); };

  useEffect(() => {
    const deal = (link: ReturnType<typeof fromEmail>) => {
      const day = inNewYork(Date.now()).day, three = quizOf(day);
      let now = load(), cards = three, extra: Table["extra"] = null, note = "";
      if (link && three.some((q) => q.id === link.question.id)) {
        cards = [link.question, ...three.filter((q) => q.id !== link.question.id)];
        const next = give(now, day, three, link.question.id, link.pick);
        if (next !== now) setKept(save(next));
        else if (now.picks[day]?.[link.question.id] !== link.pick) note = "You answered this one earlier today. The first answer counts.";
        now = next;
      } else if (link) {
        extra = { id: link.question.id, pick: link.pick };
        cards = [link.question, ...three];
        note = "This question is from an earlier email, so it does not count for today.";
      }
      const first = cards.findIndex((q) => now.picks[day]?.[q.id] == null);
      setSaved(now);
      setTable({ day, three, cards, extra, note });
      setAt(link ? 0 : first < 0 ? cards.length : first);
      return day;
    };
    const link = fromEmail();
    let day = deal(link);
    // The answer was given in the email, so on a small screen the page goes straight to what it says about it
    if (link) requestAnimationFrame(() => requestAnimationFrame(() => {
      if (told.current && told.current.getBoundingClientRect().bottom > innerHeight) told.current.scrollIntoView({ block: "nearest" });
    }));
    // A page left open overnight gets the new quiz when someone comes back to it
    const back = () => { if (document.visibilityState === "visible" && inNewYork(Date.now()).day !== day) day = deal(null); };
    const elsewhere = (e: StorageEvent) => { if (e.key === "daily-quiz") setSaved(load()); }; // another tab
    document.addEventListener("visibilitychange", back);
    addEventListener("storage", elsewhere);
    return () => { document.removeEventListener("visibilitychange", back); removeEventListener("storage", elsewhere); };
  }, []);

  const choose = (i: number, keyboard: boolean) => {
    if (!table || !card || picked != null || !card.answers[i]) return;
    keep(give(load(), table.day, table.three, card.id, i));
    requestAnimationFrame(() => {
      if (keyboard) onward.current?.focus({ preventScroll: true });
      if (told.current!.getBoundingClientRect().bottom > innerHeight) told.current!.scrollIntoView({ behavior: moving ? "smooth" : "auto", block: "nearest" });
    });
  };
  const next = () => {
    const rest = table!.cards.findIndex((q, i) => i > at && pickOf(q) == null);
    setAt(rest < 0 ? table!.cards.length : rest);
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      if (box.current!.getBoundingClientRect().top < 0) box.current!.scrollIntoView({ behavior: moving ? "smooth" : "auto", block: "start" });
    });
  };

  // Keys 1 to 4 answer from anywhere on the page, while the quiz is on screen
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

  const number = table && card ? table.three.findIndex((q) => q.id === card.id) + 1 : 0;
  const place = !card ? "" : table!.extra?.id === card.id ? "From an earlier email" : `Question ${table!.extra ? number : at + 1} of ${table!.three.length}`;
  const left = table ? table.cards.filter((q) => pickOf(q) == null).length : 0;

  return (
    <section className="play" ref={box} aria-labelledby="quiz">
      <div className="play-top">
        <h1 id="quiz">Daily quiz</h1>
        <p>{table ? longDay(table.day, { weekday: "long", month: "long", day: "numeric" }) : "Three quick questions"}</p>
      </div>

      {over ? <Result three={table.three} picks={picks} title={title} /> : !card ? (
        <div className="play-wait"><noscript><p>The quiz needs JavaScript, and it is turned off in your browser.</p></noscript></div>
      ) : (
        <div className="card" key={card.id}>
          <div className="card-ask">
            <p>{place}. {LEVELS[card.level]}.</p>
            <h2 ref={title} tabIndex={-1} className={card.ask.length > 95 ? "long" : undefined}>{card.ask}</h2>
          </div>
          <ol className="card-answers">
            {card.answers.map((answer, i) => {
              const mark = picked == null ? "" : i === card.right ? "right" : i === picked ? "wrong" : "rest";
              return (
                <li key={answer}>
                  <button type="button" className={mark} aria-disabled={picked != null || undefined} onClick={(e) => choose(i, e.detail === 0)}>
                    <i aria-hidden="true">{i + 1}</i>
                    <span>{answer}{(mark === "right" || mark === "wrong") && <small>{mark === "wrong" ? "Your answer" : picked === i ? "Your answer, and it is right" : "The right answer"}</small>}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="card-told" ref={told}>
            <div aria-live="polite">
              {picked == null ? <p className="hint">Tap an answer, or press 1 to {card.answers.length}.</p> : (
                <>
                  <b>{picked === card.right ? "Right." : "Not quite."}</b>
                  <p>{card.why} <Link href={card.href}>{card.link}</Link></p>
                  {at === 0 && table!.note && <p className="hint">{table!.note}</p>}
                </>
              )}
            </div>
            {picked != null && <button type="button" className="btn primary" ref={onward} onClick={next}>{left ? "Next question" : "See how you did"}</button>}
          </div>
        </div>
      )}
      <Run saved={saved} table={table} kept={kept} />
    </section>
  );
}

/** The end of the day: how many were right, and what the right answers were. */
function Result({ three, picks, title }: { three: Quick[]; picks: Record<string, number>; title: React.RefObject<HTMLHeadingElement | null> }) {
  const score = three.filter((q) => picks[q.id] === q.right).length;
  return (
    <div className="result">
      <div>
        <h2 ref={title} tabIndex={-1}><strong>{score}</strong> of {three.length} right</h2>
        <p>The next three questions come at midnight in New York.</p>
        <Link href="/trainer" className="ring-link"><span>Play more in the trainer</span><Ring /></Link>
      </div>
      <ol>
        {three.map((q) => (
          <li key={q.id} className={picks[q.id] === q.right ? "good" : "miss"}>
            <i aria-hidden="true" />
            <p>{q.ask} <b>{q.answers[q.right]}</b>{picks[q.id] !== q.right && q.answers[picks[q.id]] && <small>Your answer: {q.answers[picks[q.id]]}</small>} <Link href={q.href}>{q.link}</Link></p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The last two weeks as candles. Each finished day is one step up from the day before, and as full as its share of right answers. */
function Run({ saved, table, kept }: { saved: Saved; table: Table | null; kept: boolean }) {
  if (!table) return <div className="days" />;
  const days = lastDays(saved, table.day, DAYS), run = runOf(saved, table.day), done = table.day in saved.days;
  const picks = saved.picks[table.day] ?? {}, given = table.three.filter((q) => q.id in picks), right = given.filter((q) => picks[q.id] === q.right).length;
  // A finished day is one step up from the day before, and a missed one starts again at the bottom. Today has its place already
  const steps: number[] = [];
  for (const { day, score } of days) steps.push(score != null || day === table.day ? (steps[steps.length - 1] ?? 0) + 1 : 0);
  const levels = Math.max(5, ...steps);
  const words = done ? `Come back tomorrow to make it ${run + 1}.` : run ? `Answer all three today to make it ${run + 1}.` : "Answer all three and today becomes your first candle.";
  return (
    <div className="days">
      <div className="days-say">
        <p>{run ? <><b>{run}</b> {run === 1 ? "day" : "days"} in a row</> : "Start a run today"}</p>
        <p>{kept ? words : "Your browser does not let this page keep your days, so they last for this visit only."}</p>
      </div>
      <div className="days-row" role="img" aria-label={`The last ${DAYS} days as candles. Days finished: ${days.filter((d) => d.score != null).length}. Each finished day is one step up from the day before. A candle is as full as the share of answers that were right.`}>
        {days.map(({ day, score }, i) => {
          const now = day === table.day;
          return (
            <div key={day} className={now ? "now" : undefined}>
              <span>
                {steps[i] > 0 ? <i className={`fill-candle${now && !done ? " open" : ""}`} style={{ "--from": (steps[i] - 1) / levels, "--size": 1 / levels, "--fill": `${((score ?? right) / 3) * 100}%` } as React.CSSProperties} /> : <i className="none" />}
              </span>
              <small>{Number(day.slice(8))}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}
