"use client";

import Link from "next/link";
import type { RefObject } from "react";
import { flushSync } from "react-dom";
import Reveal from "./Reveal";
import { Ring } from "./RingLink";
import Words from "./Words";
import { daysBetween, inNewYork, longDay, twelveHour } from "@/lib/calendar";
import { kindOf, SOURCES, TOPICS, type NewsItem } from "@/lib/news";

const PAGE = 15; // stories shown at first, and added by the button

export type Story = NewsItem & { topics: string[] };
export type View = { topic: string; source: string; search: string; count: number };
export const ALL: View = { topic: "", source: "", search: "", count: PAGE };
export const nameOf = (id: string) => SOURCES.find((s) => s.id === id)?.name ?? id;

/** The words that describe a story: its New York time, who published it, and its main topic. */
export function labels({ date, dayOnly, link, source, topics }: Story) {
  const kind = kindOf(link);
  return {
    day: date ? inNewYork(date).day : "",
    time: date && !dayOnly ? twelveHour(inNewYork(date).time) : "No time",
    from: nameOf(source) + (kind ? `, ${kind.toLowerCase()}` : ""),
    topic: TOPICS.find((t) => t.id === topics[0])?.name ?? "Other",
  };
}

function matches(story: Story, { topic, source, search }: View) {
  const text = `${story.title} ${story.summary ?? ""} ${nameOf(story.source)}`.toLowerCase();
  return (!topic || story.topics.includes(topic)) && (!source || story.source === source)
    && search.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

function howLongAgo(day: string, today: string) {
  const days = daysBetween(day, today);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : days > 1 && days < 15 ? `${days} days ago` : "";
}

type Props = {
  stories: Story[]; view: View; setView: (view: View) => void;
  fresh: Set<string>; arrived: string[]; today: string | null;
  list: RefObject<HTMLDivElement | null>; children: React.ReactNode;
};

/** Every headline, newest first and grouped by day, with filters. The children tell how old the list is. */
export default function Feed({ stories, view, setView, fresh, arrived, today, list, children }: Props) {
  const found = stories.filter((story) => matches(story, view));
  const count = (change: Partial<View>) => stories.filter((story) => matches(story, { ...view, ...change })).length;
  const filter = (change: Partial<View>) => setView({ ...view, ...change, count: PAGE });
  const about = TOPICS.find((t) => t.id === view.topic);

  const days = new Map<string, Story[]>();
  for (const story of found.slice(0, view.count)) {
    const { day } = labels(story);
    days.set(day, [...(days.get(day) ?? []), story]);
  }

  function showMore() {
    flushSync(() => setView({ ...view, count: view.count + PAGE }));
    // The keyboard goes on from the first story that was added.
    list.current?.querySelectorAll<HTMLElement>("li a")[view.count]?.focus({ preventScroll: true });
  }

  return (
    <section className="feed" aria-label="The feed">
      <div className="feed-head">
        <div>
          <Words>The feed</Words>
          <label className="search">
            Search the headlines
            <input type="search" placeholder="A word, such as inflation" autoComplete="off" value={view.search} onChange={(e) => filter({ search: e.target.value })} />
          </label>
        </div>
        {children}
      </div>

      <div className="tools">
        <span id="news-topics">Topic</span>
        <div className="choices" role="group" aria-labelledby="news-topics">
          {[{ id: "", name: "All topics" }, ...TOPICS].map(({ id, name }) => (
            <Choice key={id} on={view.topic === id} count={count({ topic: id })} of={stories.length} onClick={() => filter({ topic: id })}>{name}</Choice>
          ))}
        </div>
        <span id="news-sources">Source</span>
        <div className="choices" role="group" aria-labelledby="news-sources">
          {[{ id: "", name: "All sources" }, ...SOURCES.filter((s) => stories.some((story) => story.source === s.id))].map(({ id, name }) => (
            <Choice key={id} on={view.source === id} count={count({ source: id })} of={stories.length} onClick={() => filter({ source: id })}>{name}</Choice>
          ))}
        </div>
      </div>

      {about && (
        <div className="why" key={about.id}>
          <h3>Why {about.name.replace(/^[A-Z](?=[a-z])/, (letter) => (/^(Fed|Treasury)/.test(about.name) ? letter : letter.toLowerCase()))} news matters</h3>
          <p><b>On a bond desk.</b> {about.why}</p>
          <p><b>For everyone else.</b> {about.you} <Link href={about.href}>See it on the {about.tool} page</Link></p>
        </div>
      )}

      <p className="found" role="status">
        {found.length === stories.length ? `${stories.length} headlines, newest first.` : `${found.length} of ${stories.length} headlines match.`}
        {" "}Times are in New York. Each one opens the original page.
      </p>

      <div className="days" ref={list}>
        {[...days].map(([day, own]) => (
          <Reveal as="section" className="day" key={day}>
            {day ? (
              <h3>
                <b>{Number(day.slice(8))}</b>
                <span>{longDay(day, { weekday: "long" })}<br />{longDay(day, { month: "long", year: "numeric" })}{today && howLongAgo(day, today) && <><br />{howLongAgo(day, today)}</>}</span>
              </h3>
            ) : <h3><span>No date given</span></h3>}
            <ol>
              {own.map((story, i) => {
                const { time, from, topic } = labels(story);
                return (
                  <li key={story.link} className={arrived.includes(story.link) ? "arrived" : undefined} style={{ "--n": i % PAGE } as React.CSSProperties}>
                    <time dateTime={story.date ?? undefined} title={story.dayOnly ? "This office gives the day, not the time" : undefined}>{time}</time>
                    <span className="labels"><span>{from}</span><span>{topic}</span></span>
                    <a href={story.link} target="_blank" rel="noreferrer">
                      {fresh.has(story.link) && <><mark>New</mark>{" "}</>}{story.title}<Ring size={34} />
                    </a>
                  </li>
                );
              })}
            </ol>
          </Reveal>
        ))}
      </div>

      {!found.length && (
        <div className="nothing">
          <p>No headline matches. Try another topic or a shorter search.</p>
          <button className="btn" onClick={() => setView(ALL)}>Clear the filters</button>
        </div>
      )}
      {found.length > view.count && (
        <button className="btn primary more" onClick={showMore}>Show {Math.min(PAGE, found.length - view.count)} more of {found.length - view.count}</button>
      )}
    </section>
  );
}

/** One filter. The area of its pebble follows the number of stories, so the width follows the square root. */
function Choice({ on, count, of, onClick, children }: { on: boolean; count: number; of: number; onClick: () => void; children: string }) {
  return (
    <button className="choice" aria-pressed={on} onClick={onClick}>
      <span className={count ? "pebble" : "pebble empty"} style={{ "--s": Math.max(0.5, Math.sqrt(count / Math.max(1, of))) } as React.CSSProperties}>{count}</span>
      <span className="name">{children}</span>
    </button>
  );
}
