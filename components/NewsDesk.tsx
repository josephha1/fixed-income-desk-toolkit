"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Hero from "./Hero";
import NewsRiver, { easternDate, type Current } from "./NewsRiver";
import { formatDate } from "@/lib/format";
import { safeLink, SOURCES, TOPICS, topicsOf, type News, type NewsItem } from "@/lib/news";

const FIVE_MINUTES = 300_000;
const PAGE = 12;
const PER_CURRENT = 12; // slips on one current of the river
const SEEN = "news-seen"; // the browser remembers which links it has shown before
const nameOf = (id: string) => SOURCES.find((s) => s.id === id)?.name ?? id;

/** Washington time, because that is when these offices publish. */
function stamp(iso: string | null) {
  if (!iso) return "No date given";
  const time = new Date(iso).toLocaleTimeString("en-GB", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit" });
  return `${easternDate(iso)}, ${time} ET`;
}
function ago(iso: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "less than a minute ago";
  const [count, unit] = minutes < 60 ? [minutes, "minute"] : [Math.floor(minutes / 60), "hour"];
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}

/** Private browsing can block storage, so both of these may quietly do nothing. */
function readSeen(): string[] | null {
  try {
    const links: unknown = JSON.parse(localStorage.getItem(SEEN) ?? "null");
    return Array.isArray(links) ? links : null;
  } catch { return null; }
}
function saveSeen(links: string[]) {
  try { localStorage.setItem(SEEN, JSON.stringify(links.slice(0, 500))); } catch { /* not remembered */ }
}

/** Gets fresh news. The address is relative, so the site also works from a subfolder. */
async function getNews(signal: AbortSignal): Promise<News> {
  const response = await fetch(new URL("api/news", document.baseURI), { signal, cache: "no-store" });
  if (!response.ok) throw new Error(`News answered ${response.status}`);
  const news = (await response.json()) as News;
  if (!Array.isArray(news.items) || !Array.isArray(news.sources) || !news.items.length) throw new Error("News was not readable");
  return { ...news, items: news.items.filter((item) => safeLink(item.link)) };
}

export default function NewsDesk({ snapshot }: { snapshot: News }) {
  const [news, setNews] = useState(snapshot);
  const [live, setLive] = useState(false);
  const [check, setCheck] = useState<"busy" | "done" | "failed">("busy");
  const [now, setNow] = useState<number | null>(null);
  const [next, setNext] = useState<number | null>(null); // when the next check is due
  const [topic, setTopic] = useState("");
  const [search, setSearch] = useState("");
  const [hidden, setHidden] = useState<string[]>([]);
  const [count, setCount] = useState(PAGE);
  const [fresh, setFresh] = useState<string[]>([]);
  const seen = useRef<string[] | null>(null); // links known before this visit

  useEffect(() => {
    const stop = new AbortController();
    let last = 0;
    const load = async () => {
      last = Date.now();
      setNext(last + FIVE_MINUTES);
      setCheck("busy");
      try {
        const answer = await getNews(stop.signal);
        const links = answer.items.map((item) => item.link);
        // On a first visit nothing is marked. Only stories that arrive later are.
        seen.current ??= readSeen() ?? links;
        const known = new Set(seen.current);
        setFresh(links.filter((link) => !known.has(link)));
        saveSeen([...new Set([...links, ...known])]);
        setNews(answer);
        setLive(true);
        setCheck("done");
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
    load();
    const timer = setInterval(tick, 1000); // each second, so a check starts when the countdown ends
    document.addEventListener("visibilitychange", tick);
    return () => { stop.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, []);

  const tagged = useMemo(() => news.items.map((item) => ({ ...item, topics: topicsOf(item) })), [news]);
  const matches = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return tagged.filter((item) => {
      const text = `${item.title} ${item.summary ?? ""} ${nameOf(item.source)}`.toLowerCase();
      return !hidden.includes(item.source) && words.every((word) => text.includes(word));
    });
  }, [tagged, search, hidden]);
  // One current for each topic. When a topic is chosen, one for each source inside it.
  const currents = useMemo<Current[]>(() => {
    const groups = topic
      ? SOURCES.map((s) => ({ id: s.id, name: s.name, items: matches.filter((item) => item.source === s.id && item.topics.includes(topic)) }))
      : [...TOPICS, { id: "", name: "Everything else" }].map((t) => ({ id: `topic-${t.id}`, name: t.name, items: matches.filter((item) => (item.topics[0] ?? "") === t.id) }));
    return groups.filter((g) => g.items.length).map((g) => ({ ...g, items: g.items.slice(0, PER_CURRENT) }));
  }, [matches, topic]);
  const shown = topic ? matches.filter((item) => item.topics.includes(topic)) : matches;
  // The lead is the newest headline that fits a topic, so routine notices do not take the front page.
  const lead = shown.find((item) => item.topics.length) ?? shown[0];
  const rest = shown.filter((item) => item !== lead);
  const about = TOPICS.find((t) => t.id === (topic || lead?.topics[0]));
  const change = (apply: () => void) => { apply(); setCount(PAGE); };
  const statusOf = (id: string) => news.sources.find((s) => s.id === id);
  const answered = SOURCES.filter((s) => statusOf(s.id)?.ok), silent = SOURCES.filter((s) => !statusOf(s.id)?.ok);
  const sourceBox = ({ id, name }: { id: string; name: string }, note = "") => (
    <label className="check" key={id}>
      <input type="checkbox" checked={!hidden.includes(id)}
        onChange={(e) => change(() => setHidden(e.target.checked ? hidden.filter((h) => h !== id) : [...hidden, id]))} />
      {name}{note}
    </label>
  );
  const clear = () => change(() => { setTopic(""); setSearch(""); setHidden([]); });

  return (
    <>
      <Hero title="Off the wire" image="newspaper">
        Headlines straight from the offices that move bond prices. The page looks for new ones every five minutes while it is open.
      </Hero>

      <div className="wire">
        <Pulse busy={check === "busy"} next={next} />
        <div className="wire-state">
          <p role="status">
            {live
              ? <><b>Updated {ago(news.checked, now ?? Date.parse(news.checked))}.</b>{check === "failed" && " The last check did not get through, so these are the headlines from the one before."}</>
              : check === "busy"
                ? <span className="checking">Checking for new headlines</span>
                : <>Showing the saved copy from <b>{stamp(news.checked)}</b>. Live updates are not available here.</>}
            {fresh.length > 0 && ` ${fresh.length} new since your last visit.`}
          </p>
          <p>Last successful check of the feeds: <time dateTime={news.checked}>{stamp(news.checked)}</time></p>
        </div>
        <input type="text" inputMode="search" aria-label="Search headlines" placeholder="Search headlines" value={search}
          onChange={(e) => change(() => setSearch(e.target.value))} />
      </div>

      <div className="springs" role="group" aria-label="Topic">
        {[{ id: "", name: "All" }, ...TOPICS].map((t) => {
          const total = t.id ? matches.filter((item) => item.topics.includes(t.id)).length : matches.length;
          return (
            <button key={t.id} aria-pressed={topic === t.id} onClick={() => change(() => setTopic(t.id))}>
              {/* The area of the shape follows the story count, so the width follows its square root. */}
              <span className={total ? "spring" : "spring none"}><i style={{ transform: `scale(${total ? Math.sqrt(total / Math.max(1, matches.length)) : 0.14})` }} /></span>
              <b>{total}</b> {t.name}
            </button>
          );
        })}
      </div>

      <NewsRiver currents={currents} fresh={fresh} nameOf={nameOf} />

      <div className="wire-filters">
        {answered.length > 0 && (
          <fieldset>
            <legend>Sources</legend>
            {answered.map((s) => sourceBox(s))}
          </fieldset>
        )}
        {silent.length > 0 && (
          <details>
            <summary>{silent.length} of {SOURCES.length} sources did not answer the last check</summary>
            <fieldset>
              <legend>Their stories appear here when they answer.</legend>
              {silent.map((s) => {
                const read = statusOf(s.id)?.checked;
                return sourceBox(s, read ? `, last read ${formatDate(read.slice(0, 10))}` : ", not reached yet");
              })}
            </fieldset>
          </details>
        )}
      </div>

      <div className="front">
        <div className="lead-story">
          {lead ? <Story item={lead} fresh={fresh.includes(lead.link)} large /> : (
            <>
              <h2>No headlines match</h2>
              <p>{topic === "inflation" && news.sources.some((s) => s.id === "bls" && !s.checked)
                ? "Most inflation and jobs news comes from the Bureau of Labor Statistics, which has not been reached yet."
                : "Try another topic, a shorter search or more sources."}</p>
              <button className="btn" onClick={clear}>Clear the filters</button>
            </>
          )}
          {about && (
            <aside>
              <h3>Why this matters to a bond desk</h3>
              <p>{about.why}</p>
              <Link href={about.href}>Open the {about.tool} page</Link>
            </aside>
          )}
        </div>
        <div className="column-stories">
          <ol>
            {rest.slice(0, count).map((item) => <li key={item.link}><Story item={item} fresh={fresh.includes(item.link)} /></li>)}
          </ol>
          {rest.length > count && (
            <button className="btn" onClick={() => setCount(count + PAGE)}>Show {Math.min(PAGE, rest.length - count)} more</button>
          )}
        </div>
      </div>

      <section className="meanders" aria-label="What each topic means for bonds">
        {TOPICS.map((t) => (
          <div key={t.id}>
            <h2>{t.name}</h2>
            <p>{t.why} <Link href={t.href}>Open the {t.tool} page</Link></p>
          </div>
        ))}
      </section>

      <p className="lead">
        We wrote the topic notes above as general background. They are not comments on any one story. Topics are picked by matching
        words in the headline, so some will be wrong. The large story is the newest one that fits a topic. All times are in
        Washington, D.C. Our server reads the feeds again at most once every ten minutes. Headlines and links come from{" "}
        {SOURCES.map((s, i) => <span key={s.id}>{i > 0 && (i === SOURCES.length - 1 ? " and " : ", ")}<a href={s.home} rel="noreferrer">{s.name}</a></span>)}.
        Short descriptions appear only for the Federal Reserve, whose text is in the public domain. None of these offices is
        connected to this site.
      </p>
    </>
  );
}

function Story({ item, fresh, large }: { item: NewsItem & { topics: string[] }; fresh: boolean; large?: boolean }) {
  const Heading = large ? "h2" : "h3";
  return (
    <article>
      <p className="stamp">{fresh && <mark>New</mark>}<time dateTime={item.date ?? undefined}>{stamp(item.date)}</time><span>{nameOf(item.source)}</span></p>
      <Heading><a href={item.link} target="_blank" rel="noreferrer">{item.title}</a></Heading>
      {item.summary && <p>{item.summary}</p>}
      {item.topics.length > 0 && (
        <p className="stamp">
          {TOPICS.filter((t) => item.topics.includes(t.id)).map((t) => <Link key={t.id} href={t.href} title={`Open the ${t.tool} page`}>{t.name}: {t.tool}</Link>)}
        </p>
      )}
    </article>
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
      <p>{busy ? <><b>Now</b>checking</> : <>Next check<b>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</b></>}</p>
    </div>
  );
}
