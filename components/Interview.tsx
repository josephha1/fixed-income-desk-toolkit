"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import BurningCandle from "./BurningCandle";
import Ticks from "./Ticks";
import Words from "./Words";
import { clock, nextOf, NUMBERS_FROM, pointsMade, SECONDS, type Chapter, type Talk } from "@/lib/interview";
import { useMotion } from "@/lib/motion";
import { answer, toggle, useMarks } from "@/lib/progress";
import { useRecorder } from "@/lib/recorder";

const TIMES = [SECONDS, (SECONDS * 2) / 3, SECONDS / 3, 0].map(clock);
const sum = (talks: Talk[]) => talks.reduce((all, talk) => all + talk.points.length, 0);

/** A practice interview. A candle burns down while you answer out loud, and grows back with every point of a strong answer that you made. */
export default function Interview({ chapters }: { chapters: Chapter[] }) {
  const talks = chapters.flatMap((chapter) => chapter.talks), marks = useMarks();
  const [talk, setTalk] = useState(() => nextOf(talks, marks));
  const [stage, setStage] = useState<"ready" | "asking" | "talking" | "told">("ready"); // asking: the browser wants to know if it may use the microphone
  const [spent, setSpent] = useState(0); // seconds since the clock started
  const [taping, setTaping] = useState(false); // record the answer too
  const tape = useRecorder(), moving = useMotion();
  const box = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), told = useRef<HTMLHeadingElement>(null), reveal = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (stage !== "talking") return;
    const start = performance.now(), timer = setInterval(() => setSpent((performance.now() - start) / 1000), 200);
    return () => clearInterval(timer);
  }, [stage]);

  /** Moves the keyboard to a new part of the page, and the page too when that part is out of sight. */
  const go = (to: React.RefObject<HTMLElement | null>, place = to) => requestAnimationFrame(() => {
    to.current?.focus({ preventScroll: true });
    const top = place.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > innerHeight * 0.7) place.current?.scrollIntoView({ behavior: moving ? "smooth" : "auto", block: "start" });
  });
  function ask(next: Talk) {
    tape.drop(); setTalk(next); setStage("ready"); setSpent(0);
    go(title, box);
  }
  async function begin() {
    if (taping) { setStage("asking"); if (!(await tape.start())) return; }
    talkNow();
  }
  function talkNow() {
    setStage("talking");
    requestAnimationFrame(() => reveal.current?.focus({ preventScroll: true })); // the button that was pressed is gone
  }
  function tell() {
    if (stage === "talking") answer(talk.id); // a new try starts with no points
    else if (!marks.includes(talk.id)) toggle(talk.id);
    tape.stop(); setStage("told");
    go(told);
  }

  const chapter = chapters.find(({ talks }) => talks.includes(talk))!, made = pointsMade(talk, marks), all = talk.points.length;
  const left = SECONDS - spent, over = left <= 0, tallest = Math.max(...chapters.map(({ talks }) => sum(talks)));
  // The candle is the clock first, and the points afterwards. It lights up again when every point was made
  const candle = stage === "told"
    ? { share: made / all, levels: Array.from({ length: all + 1 }, (_, i) => String(all - i)), lit: made === all, smoking: spent > 0 && made < all }
    : { share: Math.max(0, left) / SECONDS, levels: TIMES, lit: stage === "talking" && !over, smoking: over };
  const [big, small] = stage === "told" ? [`${made}/${all}`, `points made${spent ? `, in ${clock(spent)}` : ""}`]
    : stage === "asking" ? [clock(left), "Your browser asks to use the microphone. The clock waits for you"]
    : stage === "ready" ? [clock(left), "for your answer"]
    : over ? [`+${clock(-left)}`, "over. Finish your sentence"] : [clock(Math.ceil(left)), "left"];
  return (
    <div className="round" ref={box}>
      <div className="round-top">
        <Words>Interview</Words>
        <p>{talks.filter(({ id }) => marks.includes(id)).length} of {talks.length} answered. {talks.reduce((n, each) => n + pointsMade(each, marks), 0)} of {sum(talks)} points made</p>
      </div>

      <div className="talk">
        <div className="talk-ask" key={talk.id}>
          <p>{chapter.day}, {chapter.name}</p>
          <h3 ref={title} tabIndex={-1}>{talk.ask}</h3>
        </div>

        <div className="talk-clock">
          <BurningCandle {...candle} />
          <p role="timer" className={stage === "talking" && left <= 10 ? "late" : undefined}><b>{big}</b><span>{small}</span></p>
          <div className="talk-buttons">
            {stage === "ready" && <button type="button" className="btn primary" onClick={begin}>Start the clock</button>}
            {stage === "asking" && <button type="button" className="btn primary" onClick={() => { tape.drop(); setTaping(false); talkNow(); }}>Start without it</button>}
            {stage === "told"
              ? <>{tape.sound && <Hear sound={tape.sound} />}<button type="button" className="btn" onClick={() => ask(talk)}>Answer it again</button></>
              : <button type="button" className={stage === "talking" ? "btn primary" : "btn"} ref={reveal} onClick={tell}>Show the answer</button>}
          </div>
          {stage === "ready" && <label><input type="checkbox" checked={taping} onChange={(e) => setTaping(e.target.checked)} /><span>Record me, so I can hear my answer. The sound stays in this tab.</span></label>}
          {(stage === "talking" || stage === "told") && taping && (tape.refused ? <p>Your browser gave no microphone, so there is no recording.</p> : stage === "talking" && <p className="on-air">Recording</p>)}
        </div>

        <div className="talk-told">
          {stage !== "told" ? <p>{stage === "talking" ? "Lead with your answer. Then give the reason, and one number if you have it." : "Say it out loud, as if someone sat across the table. Then see which points you made."}</p> : (
            <>
              <h4 ref={told} tabIndex={-1}>A strong answer</h4>
              <p>Tick each point you made. Your own words are fine.{/\d/.test(talk.points.join()) && ` The numbers are from ${NUMBERS_FROM}.`}</p>
              <Ticks of={talk.id} lines={talk.points} />
              <div className="talk-next">
                <button type="button" className="btn primary" onClick={() => ask(nextOf(talks, marks, talk))}>Next question</button>
                <p><b role="status">{made} of {all} points.</b> {made === all ? "You made every one." : <Link href={`/lessons/${chapter.slug}`}>Read the lesson again</Link>}</p>
              </div>
            </>
          )}
        </div>
      </div>

      <section className="board" aria-labelledby="board">
        <div>
          <h3 id="board">All {talks.length} questions</h3>
          <p>Each candle is a question, as tall as its answer is long. It fills with the points you make. Tap one to answer it.</p>
        </div>
        <ol className="talks">
          {chapters.map(({ slug, day, stage, talks }) => (
            <li key={slug}>
              <div>
                {talks.map((each, i) => {
                  const points = each.points.length, good = pointsMade(each, marks), tried = marks.includes(each.id);
                  return (
                    <button key={each.id} type="button" className={tried ? "tried" : undefined} aria-current={each.id === talk.id || undefined} onClick={() => ask(each)}
                      aria-label={`${day}, question ${i + 1}. ${each.ask} ${tried ? `${good} of ${points} points made` : "Not answered yet"}`}
                      style={{ "--from": sum(talks.slice(0, i)) / tallest, "--size": points / tallest, "--fill": `${(good / points) * 100}%` } as React.CSSProperties}>
                      <i className="fill-candle" />
                    </button>
                  );
                })}
              </div>
              <Link href={`/lessons/${slug}`}>{day}</Link>
              <small>{stage}</small>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** Plays the recording. A second press pauses it. */
function Hear({ sound }: { sound: string }) {
  const player = useRef<HTMLAudioElement>(null), [playing, setPlaying] = useState(false);
  return (
    <>
      <audio ref={player} src={sound} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button type="button" className="btn primary" onClick={() => { if (playing) player.current!.pause(); else player.current!.play(); }}>{playing ? "Pause" : "Hear your answer"}</button>
    </>
  );
}
