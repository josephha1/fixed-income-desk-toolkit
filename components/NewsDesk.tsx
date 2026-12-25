"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import ComingUp from "./Calendar";
import Feed, { ALL, labels, nameOf, type Story } from "./Feed";
import NewsRiver from "./NewsRiver";
import Reveal from "./Reveal";
import { Ring } from "./RingLink";
import Wipe from "./Wipe";
import { words } from "./Words";
import { inNewYork, longDay, twelveHour, type BondCalendar } from "@/lib/calendar";
import { IMAGES, type ImageName } from "@/lib/images";
import { useMotion } from "@/lib/motion";
import { safeLink, SOURCES, tidy, TOPICS, topicsOf, topStories, type News, type NewsItem } from "@/lib/news";
import { saveVisit, startVisit, type Visit } from "@/lib/visit";

const FIVE_MINUTES = 300_000;
const OPENING = 2500; // milliseconds after opening the page in which nobody has started to read yet
const PICTURES: Record<string, ImageName> = { fed: "boardroom", supply: "treasury", inflation: "coins", credit: "chrysler", global: "floorToday" };

/** "Dec 23, 2026, 1:30 PM" in New York, because that is the clock these offices use. */
function stamp(moment: string | number) {
  const { day, time } = inNewYork(moment);
  return `${longDay(day, { month: "short", day: "numeric", year: "numeric" })}, ${twelveHour(time)}`;
}
function ago(iso: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "less than a minute ago";
  const [count, unit] = minutes < 60 ? [minutes, "minute"] : [Math.floor(minutes / 60), "hour"];
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}
const and = (names: string[]) => new Intl.ListFormat("en-US").format(names);

/** Gets fresh news. The address is relative, so the site also works from a subfolder. */
async function getNews(signal: AbortSignal): Promise<News> {
  const response = await fetch(new URL("api/news", document.baseURI), { signal, cache: "no-store" });
  if (!response.ok) throw new Error(`News answered ${response.status}`);
  const news = (await response.json()) as News;
  if (!Array.isArray(news.items) || !Array.isArray(news.sources) || Number.isNaN(Date.parse(news.checked))) throw new Error("News was not readable");
  // The server has checked all of this already. We check again, because a bad link would sit under a trusted headline.
  const items = tidy(news.items
    .filter((item) => typeof item.title === "string" && safeLink(String(item.link)))
    .map((item) => ({ ...item, date: Number.isNaN(Date.parse(item.date ?? "")) ? null : item.date })));
  if (!items.length) throw new Error("News had no stories");
  return { ...news, items };
}

export default function NewsDesk({ snapshot, calendar }: { snapshot: News; calendar: BondCalendar }) {
  const moving = useMotion();
  const [items, setItems] = useState(snapshot.items); // the headlines on the page
  const [waiting, setWaiting] = useState<NewsItem[]>([]); // a newer list, held back until the reader asks for it
  const [feeds, setFeeds] = useState({ live: false, checked: snapshot.checked, sources: snapshot.sources });
  const [check, setCheck] = useState<"busy" | "done" | "failed">("busy");
  const [now, setNow] = useState<number | null>(null);
  const [next, setNext] = useState<number | null>(null); // when the next check is due
  const [visit, setVisit] = useState<Visit | null>(null);
  const [remembers, setRemembers] = useState(true);
  const [arrived, setArrived] = useState<string[]>([]); // links that came in while the page was open
  const [view, setView] = useState(ALL);
  const list = useRef<HTMLDivElement>(null);
  const onPage = useRef(new Set(snapshot.items.map((item) => item.link)));

  // Ask for news when the page opens, and then every five minutes while someone can see it.
  useEffect(() => {
    const stop = new AbortController(), opened = performance.now();
    let last = 0, touched = false;
    const touch = () => { touched = true; };
    const signs = ["pointerdown", "keydown", "wheel"];
    signs.forEach((sign) => addEventListener(sign, touch, { passive: true }));
    const nobodyReads = () => document.querySelector(".loader:not(.done)") != null || (!touched && scrollY < 80 && performance.now() - opened < OPENING);

    const load = async () => {
      last = Date.now();
      setNext(last + FIVE_MINUTES);
      setCheck("busy");
      try {
        const answer = await getNews(stop.signal);
        setFeeds({ live: true, checked: answer.checked, sources: answer.sources });
        setCheck("done");
        if (answer.items.some((item) => !onPage.current.has(item.link))) {
          // Never move the list under someone who is reading. New stories wait behind a button.
          if (nobodyReads()) { onPage.current = new Set(answer.items.map((item) => item.link)); setItems(answer.items); }
          else setWaiting(answer.items);
        }
      } catch {
        if (!stop.signal.aborted) setCheck("failed"); // keep what is on screen
      }
      setNow(Date.now());
    };
    const tick = () => {
      // The page only needs a new time every 20 seconds, to keep "minutes ago" right.
      const step = Math.floor(Date.now() / 20_000) * 20_000;
      setNow((old) => Math.max(old ?? 0, step));
      if (document.visibilityState === "visible" && Date.now() - last >= FIVE_MINUTES) load();
    };
    setVisit(startVisit());
    load();
    const timer = setInterval(tick, 1000); // each second, so a check starts when the countdown ends
    document.addEventListener("visibilitychange", tick);
    return () => {
      stop.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", tick);
      signs.forEach((sign) => removeEventListener(sign, touch));
    };
  }, []);

  // Only headlines that were on the page count as seen. Those still behind the button stay new for next time.
  useEffect(() => { if (visit) setRemembers(saveVisit(visit, items.map((item) => item.link))); }, [visit, items, feeds]);

  const stories = useMemo<Story[]>(() => items.map((item) => ({ ...item, topics: topicsOf(item) })), [items]);
  const fresh = useMemo(() => {
    const before = visit?.before && new Set(visit.before);
    return new Set([...arrived, ...(before ? items.filter((item) => !before.has(item.link)).map((item) => item.link) : [])]);
  }, [visit, items, arrived]);
  const [lead] = useMemo(() => topStories(stories, 1), [stories]);
  const older = useMemo(() => {
    const own = stories.slice(ALL.count, ALL.count + 24);
    return [0, 1].map((lane) => ({ id: `older-${lane}`, name: ["From earlier weeks", "More from earlier weeks"][lane], items: own.filter((_, i) => i % 2 === lane) })).filter((c) => c.items.length);
  }, [stories]);
  const held = waiting.filter((item) => !items.some((shown) => shown.link === item.link));

  function showNew() {
    flushSync(() => {
      setArrived([...arrived, ...held.map((item) => item.link)]);
      setItems(waiting);
      setWaiting([]);
      setView(ALL); // a filter could hide the new ones
    });
    onPage.current = new Set(waiting.map((item) => item.link));
    list.current?.scrollIntoView({ block: "start", behavior: moving ? "smooth" : "auto" });
    list.current?.querySelector("a")?.focus({ preventScroll: true });
  }

  const silent = SOURCES.filter((s) => !feeds.sources.find((f) => f.id === s.id)?.ok).map((s) => s.name);
  const checked = <time dateTime={feeds.checked}>{stamp(feeds.checked)}</time>;
  const newSince = visit?.before ? items.filter((item) => fresh.has(item.link) && !arrived.includes(item.link)).length : 0;

  return (
    <>
      {lead && <TopStory story={lead} fresh={fresh.has(lead.link)} />}

      <div className="arrivals" role="status">
        {held.length > 0 && (
          <button onClick={showNew}>
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 16V4M4.5 9.5L10 4L15.5 9.5" /></svg>
            {held.length} new {held.length === 1 ? "headline" : "headlines"}
          </button>
        )}
      </div>

      <Feed {...{ stories, view, setView, fresh, arrived, list }} today={now ? inNewYork(now).day : null}>
        <div className="checked">
          {/* For screen readers: the text beside the clock changes every minute, which would be read out each time. */}
          <p className="unseen" role="status">{check === "failed" ? "The last check for headlines failed." : feeds.live ? "The headlines are up to date." : ""}</p>
          <Pulse busy={check === "busy"} next={next} />
          <div>
            <p>
              {feeds.live
                ? check === "failed"
                  ? <><b>The last check did not get through.</b> These headlines are from the one before, on {checked}, New York time.</>
                  : <><b>Checked {ago(feeds.checked, now ?? Date.parse(feeds.checked))}</b>, on {checked}, New York time.</>
                : check === "failed"
                  ? <><b>Live updates are not available right now.</b> This is the copy we saved on {checked}, New York time.</>
                  : <><b>Checking for newer headlines.</b> Until then, this is the copy we saved on {checked}, New York time.</>}
              {newSince > 0 && ` ${newSince} new since your last visit${visit?.last ? ` on ${stamp(visit.last)}` : ""}.`}
            </p>
            <p>
              {silent.length > 0
                ? `${silent.length} of ${SOURCES.length} sources did not answer: ${and(silent)}. Their stories appear once they do. `
                : `All ${SOURCES.length} sources answered. `}
              {!remembers && "Your browser does not let this page remember your visits, so it cannot mark what is new since the last one."}
            </p>
          </div>
        </div>
      </Feed>

      <ComingUp calendar={calendar} now={now} />

      <NewsRiver currents={older} fresh={[]} nameOf={nameOf} />

      <p className="small-print">
        This page only links to the offices. It copies the headline, the date and the address, and for the Federal Reserve, whose text is
        in the public domain, a short description to search in. Our server reads each source at most once every ten minutes, and this page asks
        our server every five. Topics are picked by matching words in the headline, so some will be wrong. The notes on why a topic
        matters are general background, not comments on a story. The story at the top comes from the last three days of headlines: one about
        the Fed if there is one, or else about US prices and jobs, Treasury supply or credit. Sources:{" "}
        {SOURCES.map((s, i) => <span key={s.id}>{i > 0 && (i === SOURCES.length - 1 ? " and " : ", ")}<a href={s.home} rel="noreferrer">{s.name}</a></span>)}.
        New York Fed headlines are used subject to the Terms of Use at newyorkfed.org. None of these offices is connected to this site.
      </p>
    </>
  );
}

/** The story to read first, set as large as its length allows, beside a picture. */
function TopStory({ story, fresh }: { story: Story; fresh: boolean }) {
  const { time, from, topic: topicName, day } = labels(story);
  const topic = TOPICS.find((t) => t.id === story.topics[0]);
  const { src, credit } = IMAGES[PICTURES[story.topics[0]] ?? "newspaper"];
  const fit = Math.min(1, Math.sqrt(46 / story.title.length)); // a headline twice as long gets letters 0.7 times the size
  return (
    <section className="top-story" aria-label="The story to read first">
      <Wipe key={src} className="top-picture">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" />
      </Wipe>
      <div className="top-words">
        <h1>News</h1>
        <Reveal key={story.link}>
          <a href={story.link} target="_blank" rel="noreferrer">
            <h2 style={{ "--fit": fit } as React.CSSProperties}>{words(story.title)}</h2>
            <span className="go"><Ring size={56} />Read it at {new URL(story.link).hostname.replace(/^www\./, "")}</span>
          </a>
          <p className="top-labels">
            {fresh && <mark>New</mark>}
            <time dateTime={story.date ?? undefined}>{day ? `${longDay(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}${story.dayOnly ? "" : `, ${time} New York time`}` : "No date given"}</time>
            <span>{from}</span><span>{topicName}</span>
          </p>
        </Reveal>
        {topic && (
          <div className="top-why">
            <p><b>On a bond desk.</b> {topic.why}</p>
            <p><b>For everyone else.</b> {topic.you}</p>
          </div>
        )}
      </div>
      <span className="top-credit">Photo: {credit}. It does not show this story.</span>
    </section>
  );
}

/** Counts down to the next check. It keeps its own clock, so the rest of the page does not redraw every second. */
function Pulse({ busy, next }: { busy: boolean; next: number | null }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    setNow(Date.now());
    return () => clearInterval(timer);
  }, [next]);
  const left = next && now ? Math.min(FIVE_MINUTES, Math.max(0, next - now)) : FIVE_MINUTES;
  const seconds = Math.ceil(left / 1000);
  return (
    <div className={busy ? "pulse busy" : "pulse"} role="timer" aria-label="Time to the next check for headlines">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="ripple" cx="60" cy="60" r="50" />
        <circle className="pool" cx="60" cy="60" r="50" />
        {/* The ring empties over five minutes */}
        <circle className="ring" cx="60" cy="60" r="50" pathLength="1" strokeDasharray={`${left / FIVE_MINUTES} 1`} transform="rotate(-90 60 60)" />
      </svg>
      <p>{busy ? <><b>Now</b>checking</> : <><b>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</b>next check</>}</p>
    </div>
  );
}
