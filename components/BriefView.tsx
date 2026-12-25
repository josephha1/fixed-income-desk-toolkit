"use client";

import { useEffect, useRef, useState } from "react";
import type { Brief, Fact } from "@/lib/brief";
import { formatDate } from "@/lib/format";
import { signed } from "@/lib/money";
import { animateWhileVisible, useMotion } from "@/lib/motion";

/** The exact stored value, before the brief rounded it. */
function exact({ value, unit, change }: Fact): string {
  if (typeof value === "string") return unit === "date" ? formatDate(value) : value;
  if (unit === "percentile") return `${value} out of 100`;
  if (unit === "x") return `${value} times`;
  const text = change ? signed(value, Number.isInteger(value) ? 0 : 1) : String(value).replace("-", "−");
  return unit === "%" ? `${text}%` : unit === "number" ? text : `${text} ${unit}`;
}

const PERIODS = [["day", "1 day"], ["week", "1 week"], ["month", "1 month"], ["quarter", "1 quarter"]];

function Num({ id, picked, pick, children }: { id: string; picked: string; pick: (id: string, from: HTMLElement) => void; children: React.ReactNode }) {
  const choose = (e: React.SyntheticEvent<HTMLElement>) => pick(id, e.currentTarget);
  // A span, because a real button cannot wrap onto a second line in the middle of a sentence
  return <span className="num" role="button" tabIndex={0} aria-pressed={id === picked} onPointerEnter={choose} onFocus={choose} onClick={choose}>{children}</span>;
}

export default function BriefView({ data }: { data: Brief }) {
  const { brief, facts } = data;
  const [picked, setPicked] = useState("y10");
  const fact = facts[picked];
  const page = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null), thread = useRef<SVGPathElement>(null), knot = useRef<SVGCircleElement>(null);
  const from = useRef<HTMLElement | null>(null); // the number the thread starts at
  const height = useRef<number | null>(null); // where the card floats now
  const [pull, setPull] = useState(0); // goes up when the same fact is picked from another place
  const moving = useMotion();
  const pick = (id: string, element: HTMLElement) => {
    if (from.current === element) return;
    from.current = element;
    setPicked(id); setPull((n) => n + 1);
  };

  // The card glides to the height of the number, and a thread joins the two. On a phone the card stays at the bottom of the screen.
  useEffect(() => {
    const root = page.current!, box = card.current!, line = thread.current!, end = knot.current!;
    from.current ??= root.querySelector<HTMLElement>(".num[aria-pressed='true']");
    let goal = 0, speed = 0, drawn = moving ? 0 : 1; // drawn is the share of the thread that shows
    let stop: (() => void) | null = null;

    /** Finds the height beside the number, but keeps the card on the screen when the number scrolls away. */
    function aim() {
      const area = root.getBoundingClientRect(), spot = from.current!.getBoundingClientRect(), size = box.offsetHeight;
      const beside = spot.top + spot.height / 2 - area.top - size / 2;
      const onScreen = Math.max(74 - area.top, Math.min(innerHeight - 12 - size - area.top, beside));
      goal = Math.max(0, Math.min(area.height - size, onScreen));
    }
    function draw() {
      const phone = innerWidth <= 960;
      box.style.transform = phone ? "" : `translateY(${height.current}px)`;
      const area = root.getBoundingClientRect(), to = box.getBoundingClientRect(), parts = from.current!.getClientRects();
      const spot = parts[parts.length - 1] ?? area; // a number can wrap onto a second line
      const x1 = spot.right - area.left, y1 = spot.bottom - area.top + 1;
      const x2 = to.left - area.left + (phone ? to.width * 0.8 : 0), y2 = to.top - area.top + (phone ? 0 : to.height / 2);
      const edge = Math.max(x1, x2 - 96); // run between two lines of text, then curve across the gap
      line.setAttribute("d", phone
        ? `M${x1},${y1}C${x1 + 40},${y1 + 30} ${x2 + 20},${(y1 + y2) / 2} ${x2},${y2}`
        : `M${x1},${y1}L${edge},${y1}C${edge + 62},${y1} ${x2 - 62},${y2} ${x2},${y2}`);
      line.style.strokeDasharray = `${drawn} 2`;
      end.setAttribute("cx", String(x2)); end.setAttribute("cy", String(y2));
      end.style.opacity = drawn < 1 ? "0" : "1";
    }
    function step(dt: number) {
      speed += (90 * (goal - height.current!) - 14 * speed) * dt;
      height.current! += speed * dt;
      drawn = Math.min(1, drawn + dt * 2.6);
      if (drawn === 1 && Math.abs(goal - height.current!) < 0.4 && Math.abs(speed) < 4) {
        height.current = goal; speed = 0;
        queueMicrotask(() => { stop?.(); stop = null; }); // arrived, so nothing runs until the next move
      }
      draw();
    }
    const go = () => {
      aim();
      const old = height.current;
      if (old == null || !moving) { height.current = goal; draw(); }
      else if (Math.abs(goal - old) > innerHeight) height.current = goal + Math.sign(old - goal) * innerHeight; // after a long jump, come in from the edge
      if (moving) stop ??= animateWhileVisible(root, step);
    };
    go();
    const resize = new ResizeObserver(go);
    resize.observe(root);
    addEventListener("scroll", go, { passive: true });
    return () => { stop?.(); resize.disconnect(); removeEventListener("scroll", go); };
  }, [picked, pull, moving]);

  /** Turns "[5.04%|y10]" into a number that shows its fact. */
  const write = (text: string) => text.split(/(\[[^[\]|]+\|\w+\])/).map((part, i) => {
    const marker = part.match(/^\[([^|]+)\|(\w+)\]$/);
    return marker ? <Num key={i} id={marker[2]} picked={picked} pick={pick}>{marker[1]}</Num> : part;
  });

  return (
    <div className="brief" ref={page}>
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
                {["2y", "10y", "slope"].map((c) => <td key={c}><Num id={`${key}_${c}`} picked={picked} pick={pick}>{exact(facts[`${key}_${c}`])}</Num></td>)}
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

      <svg className="thread" key={pull} aria-hidden="true"><path ref={thread} pathLength="1" /><circle ref={knot} r="5" /></svg>
      <aside aria-live="polite">
        <div ref={card}>
        <span>Where this number comes from</span>
        <b className={fact.unit === "text" ? "words" : ""}>{exact(fact)}</b>
        <p>{fact.label}</p>
        <p>{formatDate(fact.date)}</p>
        <p>{fact.source}</p>
        {fact.made_up && <p><strong>Made-up data.</strong></p>}
        </div>
      </aside>
    </div>
  );
}
