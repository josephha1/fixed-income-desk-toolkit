"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Hero from "./Hero";
import { formatDate } from "@/lib/format";
import { safeLink, SOURCES, TOPICS, topicsOf, type News, type NewsItem } from "@/lib/news";

const FIVE_MINUTES = 300_000;
const PAGE = 12;
const SEEN = "news-seen"; // the browser remembers which links it has shown before
const nameOf = (id: string) => SOURCES.find((s) => s.id === id)?.name ?? id;

/** Washington time, because that is when these offices publish. */
function stamp(iso: string | null) {
  if (!iso) return "No date given";
  const zone = { timeZone: "America/New_York" };
  const date = new Date(iso).toLocaleDateString("en-US", { ...zone, month: "short", day: "numeric", year: "numeric" });
  return `${date}, ${new Date(iso).toLocaleTimeString("en-GB", { ...zone, hour: "2-digit", minute: "2-digit" })} ET`;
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
      setCheck("busy");
      try {
        const next = await getNews(stop.signal);
        const links = next.items.map((item) => item.link);
        // On a first visit nothing is marked. Only stories that arrive later are.
        seen.current ??= readSeen() ?? links;
        const known = new Set(seen.current);
        setFresh(links.filter((link) => !known.has(link)));
        saveSeen([...new Set([...links, ...known])]);
        setNews(next);
        setLive(true);
        setCheck("done");
      } catch {
        if (!stop.signal.aborted) setCheck("failed"); // keep what is on screen
      }
      setNow(Date.now());
    };
    const tick = () => {
      setNow(Date.now());
      if (document.visibilityState === "visible" && Date.now() - last >= FIVE_MINUTES) load();
    };
    load();
    const timer = setInterval(tick, 20_000);
    document.addEventListener("visibilitychange", tick);
    return () => { stop.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, []);

  const tagged = useMemo(() => news.items.map((item) => ({ ...item, topics: topicsOf(item) })), [news]);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = tagged.filter((item) => {
    const text = `${item.title} ${item.summary ?? ""} ${nameOf(item.source)}`.toLowerCase();
    return !hidden.includes(item.source) && words.every((word) => text.includes(word));
  });
  const shown = topic ? matches.filter((item) => item.topics.includes(topic)) : matches;
  // The lead is the newest headline that fits a topic, so routine notices do not take the front page.
  const lead = shown.find((item) => item.topics.length) ?? shown[0];
  const rest = shown.filter((item) => item !== lead);
  const about = TOPICS.find((t) => t.id === (topic || lead?.topics[0]));
  const change = (apply: () => void) => { apply(); setCount(PAGE); };
  const clear = () => change(() => { setTopic(""); setSearch(""); setHidden([]); });

  return (
    <>
      <Hero title="Off the wire" image="newspaper">
        Headlines straight from the offices that move bond prices. The page looks for new ones every five minutes while it is open.
      </Hero>

      <div className="title wire">
        <p role="status">
          {live
            ? <><b>Updated {ago(news.checked, now ?? Date.parse(news.checked))}.</b>{check === "failed" && " The last check did not get through, so these are the headlines from the one before."}</>
            : check === "busy"
              ? <span className="checking">Checking for new headlines</span>
              : <>Showing the saved copy from <b>{stamp(news.checked)}</b>. Live updates are not available here.</>}
          {fresh.length > 0 && ` ${fresh.length} new since your last visit.`}
        </p>
        <input type="text" inputMode="search" aria-label="Search headlines" placeholder="Search headlines" value={search}
          onChange={(e) => change(() => setSearch(e.target.value))} />
      </div>

      <div className="wire-filters">
        <div className="switch" role="group" aria-label="Topic">
          {[{ id: "", name: "All" }, ...TOPICS].map((t) => (
            <button key={t.id} aria-pressed={topic === t.id} onClick={() => change(() => setTopic(t.id))}>
              {t.name} {t.id ? matches.filter((item) => item.topics.includes(t.id)).length : matches.length}
            </button>
          ))}
        </div>
        <fieldset>
          <legend>Sources</legend>
          {SOURCES.map(({ id, name }) => {
            const status = news.sources.find((s) => s.id === id);
            const note = status?.ok ? "" : status?.checked ? `, last read ${formatDate(status.checked.slice(0, 10))}` : ", not reached yet";
            return (
              <label className="check" key={id}>
                <input type="checkbox" checked={!hidden.includes(id)}
                  onChange={(e) => change(() => setHidden(e.target.checked ? hidden.filter((h) => h !== id) : [...hidden, id]))} />
                {name}{note}
              </label>
            );
          })}
        </fieldset>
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

      <section className="panel three" aria-label="What each topic means for bonds">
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
