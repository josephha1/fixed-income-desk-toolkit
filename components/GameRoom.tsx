"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GameCandle from "./GameCandle";
import GameRound from "./GameRound";
import GameSum from "./GameSum";
import Interview from "./Interview";
import MoveTrainer from "./MoveTrainer";
import Reveal from "./Reveal";
import { Ring } from "./RingLink";
import { words } from "./Words";
import { bars, CANDLE_KINDS, CANDLE_SKILLS, candleQuestion, LINE_KEYS, type Bar, type CandleQuestion } from "@/lib/candleQuiz";
import { loadCandles } from "@/lib/candles";
import { KINDS, makeSum, SUM_SKILLS, type Overnight, type Sum } from "@/lib/deskMath";
import type { Chapter } from "@/lib/interview";
import { useMotion } from "@/lib/motion";
import { clearWeeks, MOVE_SKILLS, moveQuestion, MOVES, type MoveQuestion } from "@/lib/moves";
import { useMarks } from "@/lib/progress";
import { arrange, deal, pick, readBest, ROUND, saveBest, type Best, type GameId } from "@/lib/quiz";
import type { Tenor, Week } from "@/lib/types";

const GAMES: { id: GameId; name: string; about: string }[] = [
  { id: "moves", name: "Name the move", about: "Two real curves, three months apart. Did yields rise or fall, and did the gap grow?" },
  { id: "candles", name: "Read the candle", about: "One real week or month. Where did it begin, where did it end, and what did the price do?" },
  { id: "math", name: "Desk math", about: "Sums a trader does in the head: basis points, DV01, hedges and prices in 32nds." },
  { id: "interview", name: "Interview", about: "Answer out loud while a candle burns down. Then tick the points you made." },
];

/** Ten draws that differ from each other. `make` may be called more often than that. */
function ten<K, Q>(kinds: K[], make: (kind: K) => Q, name: (question: Q) => string): Q[] {
  const seen = new Set<string>();
  return kinds.map((kind) => {
    let question = make(kind);
    while (seen.has(name(question))) question = make(kind);
    seen.add(name(question));
    return question;
  });
}

type Props = { tenors: Tenor[]; weeks: Week[]; sofr: Overnight[]; chapters: Chapter[] };

export default function GameRoom({ tenors, weeks, sofr, chapters }: Props) {
  const [game, setGame] = useState<GameId>("moves");
  const [best, setBest] = useState<Best>({});
  const [candles, setCandles] = useState<Bar[] | "late" | null>(null);
  const table = useRef<HTMLElement>(null), menu = useRef<HTMLElement>(null);
  const moving = useMotion(), marks = useMarks(), talks = chapters.flatMap((chapter) => chapter.talks);
  useEffect(() => setBest(readBest()), []);

  // An address such as /trainer?game=interview opens that game
  useEffect(() => {
    const asked = GAMES.find(({ id }) => id === new URL(location.href).searchParams.get("game"));
    if (asked) { setGame(asked.id); table.current?.scrollIntoView(); }
  }, []);

  // The candle files are only fetched when someone picks that game
  const fetchCandles = useCallback(() => {
    setCandles(null);
    Promise.all(LINE_KEYS.map(loadCandles)).then((files) => setCandles(files.flatMap(bars)), () => setCandles("late"));
  }, []);
  useEffect(() => { if (game === "candles" && candles == null) fetchCandles(); }, [game, candles, fetchCandles]);

  const facts = useMemo(() => ({
    sofr, closes: weeks.map((w) => ({ date: w.date, two: Math.round(w.yields["2Y"]! * 100), ten: Math.round(w.yields["10Y"]! * 100) })),
  }), [weeks, sofr]);
  const dealMoves = useCallback(() => {
    const pools = Object.fromEntries(MOVES.map((name) => [name, clearWeeks(weeks, name)]));
    return ten(deal(MOVES, Math.random), (name) => moveQuestion(weeks, pick(pools[name], Math.random)), (q) => String(Math.round(q.week / 6))); // never two weeks that look alike
  }, [weeks]);
  const dealCandles = useCallback(() => (Array.isArray(candles)
    ? ten(deal(CANDLE_KINDS, Math.random), (kind) => candleQuestion(kind, candles, arrange, Math.random), (q) => q.bar.line + q.bar.start) : []), [candles]);
  const dealSums = useCallback(() => ten(deal(KINDS, Math.random), (kind) => makeSum(kind, facts), (q) => q.ask), [facts]);

  const finish = useCallback((score: number) => setBest((old) => {
    const next = { ...old, [game]: Math.max(score, old[game] ?? 0) };
    saveBest(next);
    return next;
  }), [game]);
  const scrollTo = (place: HTMLElement | null) => place?.scrollIntoView({ behavior: moving ? "smooth" : "auto", block: "start" });
  const start = (id: GameId) => { setGame(id); scrollTo(table.current); table.current?.focus({ preventScroll: true }); };
  const shared = { best: best[game] ?? null, onFinish: finish, onOther: () => { scrollTo(menu.current); menu.current?.querySelector("button")?.focus({ preventScroll: true }); } };

  return (
    <>
      <section className="games" ref={menu} aria-labelledby="games">
        <Reveal className="games-say">
          <h1 id="games">{words("Three short games and an interview")}</h1>
          <p>A game asks ten questions about real yields and tells you what went wrong. The interview asks one question at a time, against a clock. Your scores stay on this device.</p>
        </Reveal>
        <Reveal as="ul" className="games-list">
          {GAMES.map(({ id, name, about }, i) => (
            <li key={id} style={{ "--i": i } as React.CSSProperties}>
              <button type="button" aria-pressed={game === id} onClick={() => start(id)}>
                <Emblem id={id} />
                <b>{name}</b>
                <span>{about}</span>
                <small>{id === "interview" ? `${talks.filter((talk) => marks.includes(talk.id)).length} of ${talks.length} answered` : best[id] == null ? "Not played yet" : `Best: ${best[id]} of ${ROUND}`}</small>
                <Ring size={52} />
              </button>
            </li>
          ))}
        </Reveal>
      </section>

      <section className="table" ref={table} tabIndex={-1} aria-label={GAMES.find((g) => g.id === game)!.name}>
        {game === "moves" && (
          <GameRound<MoveQuestion>
            key="moves" title="Name the move" deal={dealMoves} skills={MOVE_SKILLS} {...shared}
            how="White is before, lime is three months later. Short loans are on the left, long loans on the right."
            picture={(question, picked) => <MoveTrainer tenors={tenors} weeks={weeks} question={question} answered={picked != null} missed={picked != null && picked !== question.right} />}
          />
        )}
        {game === "candles" && (Array.isArray(candles) ? (
          <GameRound<CandleQuestion>
            key="candles" title="Read the candle" deal={dealCandles} skills={CANDLE_SKILLS} {...shared}
            how="A filled body ended higher than it began, a hollow one lower. The thin lines reach the highest and lowest daily number."
            picture={(question, picked) => <GameCandle question={question} answered={picked != null} />}
          />
        ) : (
          <div className="fetching" role="status">
            {candles === "late" ? <><p>The candles did not arrive. Check your connection.</p><button className="btn primary" onClick={fetchCandles}>Try again</button></> : <p>Fetching twenty years of candles.</p>}
          </div>
        ))}
        {game === "math" && (
          <GameRound<Sum>
            key="math" title="Desk math" deal={dealSums} skills={SUM_SKILLS} {...shared}
            how="The drawing shows the same sum. The missing part appears once you answer."
            picture={(question, picked) => <GameSum picture={question.picture} answered={picked != null} />}
          />
        )}
        {game === "interview" && <Interview chapters={chapters} />}
      </section>
    </>
  );
}

/** A small drawing for each game. Decoration, so it is hidden from screen readers. */
function Emblem({ id }: { id: GameId }) {
  return (
    <svg className="emblem" viewBox="0 0 96 60" width="96" height="60" aria-hidden="true">
      {id === "moves" && <><path className="faint" d="M4 44C28 42 44 38 92 34" /><path d="M4 40C28 34 44 22 92 10" /></>}
      {id === "candles" && <><path d="M18 14V52M48 6V44M78 12V54" /><rect className="solid" x="9" y="24" width="18" height="20" rx="5" /><rect className="solid" x="39" y="13" width="18" height="22" rx="5" /><rect className="hollow" x="69" y="20" width="18" height="24" rx="5" /></>}
      {id === "math" && <><path d="M6 42H90M6 34V50M90 34V50M48 36V48" /><path className="faint" d="M27 38V46M69 38V46" /><path d="M14 14L26 26M26 14L14 26M44 20H58M74 15H88M74 25H88" /></>}
      {id === "interview" && <><path d="M48 26V20M48 52V58" /><rect className="solid" x="37" y="26" width="22" height="26" rx="6" /><path d="M48 2C54 9 55 12 55 14A7 7 0 0 1 41 14C41 10 46 8 48 2Z" /><path className="faint" d="M22 12C17 22 17 36 22 46M74 12C79 22 79 36 74 46M10 6C2 20 2 38 10 52M86 6C94 20 94 38 86 52" /></>}
    </svg>
  );
}
