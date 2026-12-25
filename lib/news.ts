// Reads headlines from official offices. Shared by app/api/news/route.ts, scripts/snapshot-news.mjs and the tests.
// It has no imports, so plain Node can run it too.

export type NewsItem = {
  title: string; link: string; date: string | null; source: string; summary?: string;
  /** True when the office gives a day but no time. `date` is then the middle of that day in New York. */
  dayOnly?: boolean;
};
/** checked is the last time the feed answered. null means it never has. ok is false when the last try failed. */
export type SourceStatus = { id: string; ok: boolean; checked: string | null };
export type News = { checked: string; sources: SourceStatus[]; items: NewsItem[] };

type Source = {
  id: string; name: string; home: string; feeds: string[];
  /** Web pages that list headlines, for an office whose feeds no longer work. parseList reads them. */
  pages?: string[];
  /** Topic given to every story from this source, on top of the keyword rules. */
  topic?: string;
  /** Only the Fed: its text is in the public domain. Everyone else gets a headline and a link. */
  summaries?: boolean;
};

export const SOURCES: Source[] = [
  { id: "fed", name: "Federal Reserve", home: "https://www.federalreserve.gov/feeds/feeds.htm", summaries: true,
    feeds: ["press_all", "speeches", "testimony"].map((name) => `https://www.federalreserve.gov/feeds/${name}.xml`) },
  { id: "nyfed", name: "New York Fed", home: "https://www.newyorkfed.org/press", feeds: [],
    pages: ["news", "speeches"].map((name) => `https://www.newyorkfed.org/newsevents/${name}/index.html`) },
  { id: "treasury", name: "US Treasury", home: "https://home.treasury.gov/news/press-releases",
    feeds: ["https://home.treasury.gov/news/press-releases/index.xml"] },
  { id: "bls", name: "Bureau of Labor Statistics", home: "https://www.bls.gov/feed/", topic: "inflation",
    feeds: ["cpi", "empsit", "ppi", "jolts"].map((name) => `https://www.bls.gov/feed/${name}.rss`) },
  { id: "bea", name: "Bureau of Economic Analysis", home: "https://www.bea.gov/news", feeds: ["https://apps.bea.gov/rss/rss.xml"] },
  { id: "sec", name: "SEC", home: "https://www.sec.gov/about/secrss.shtml", topic: "credit",
    feeds: ["https://www.sec.gov/rss/news/press.xml"] },
  { id: "ecb", name: "European Central Bank", home: "https://www.ecb.europa.eu/rss", topic: "global",
    feeds: ["https://www.ecb.europa.eu/rss/press.html"] },
  { id: "boe", name: "Bank of England", home: "https://www.bankofengland.co.uk/news", topic: "global",
    feeds: ["https://www.bankofengland.co.uk/rss/news"] },
];

/* Topics. A headline joins a topic when it contains one of the whole words or phrases below, or its plural. */

type Topic = {
  id: string; name: string; words: string[];
  /** Why it matters on a bond desk, and to someone who has never bought a bond. */
  why: string; you: string;
  /** The page of this site that shows it. */
  href: string; tool: string;
};

export const TOPICS: Topic[] = [
  { id: "fed", name: "Fed and rates", href: "/credit", tool: "Credit",
    words: ["FOMC", "Federal Open Market Committee", "monetary policy", "interest rate", "discount rate", "reserve balance", "economic projection", "balance sheet"],
    why: "The Fed sets the overnight rate. Two-year yields follow where traders think that rate is going, so a change in tone can move bond prices before any change in the rate.",
    you: "When the Fed moves its rate, what banks pay on savings and charge on credit cards and car loans tends to move too." },
  { id: "supply", name: "Treasury supply", href: "/curve-lab", tool: "Curve lab",
    words: ["auction", "refunding", "marketable borrowing", "borrowing estimate", "Treasury bill", "Treasury note", "Treasury bond", "Treasury securities", "buyback", "debt limit", "debt management"],
    why: "The Treasury sells new debt at auction. If it sells more long bonds than buyers want, long yields may have to rise to bring them in, which steepens the curve.",
    you: "What the government pays to borrow is the starting point for other long loans, such as a 30-year mortgage." },
  { id: "inflation", name: "Inflation and jobs", href: "/rates", tool: "Rates",
    words: ["inflation", "CPI", "PPI", "PCE", "consumer price", "producer price", "price index", "payroll", "employment", "unemployment", "jobless", "job", "job opening", "labor market", "wage", "GDP", "personal income"],
    why: "Inflation eats into fixed coupons, so buyers ask for higher yields when it runs hot. Weak jobs data often pushes yields down, because it makes rate cuts more likely.",
    you: "Prices and pay decide what your money buys. They also steer the Fed, and with it the rates on loans and savings." },
  { id: "credit", name: "Credit and regulation", href: "/deal-lab", tool: "Deal lab",
    words: ["bank", "banking", "capital requirement", "capital framework", "enforcement action", "supervision", "loan", "lending", "mortgage", "credit market", "consumer credit", "household debt", "delinquency", "delinquencies", "credit union", "private credit", "stablecoin", "GENIUS Act", "financial stability", "bankruptcy"],
    why: "Bank rules shape how many bonds a dealer can hold and how freely banks lend. That feeds into the extra yield companies pay over Treasuries.",
    you: "These rules can change how easily people and companies get a loan, and what it costs them." },
  { id: "global", name: "Global", href: "/time-machine", tool: "Time machine",
    words: ["global", "international", "foreign", "sanction", "G7", "G20", "IMF", "euro area", "Europe", "China", "Japan", "Iran", "Russia", "tariff", "trade", "exchange rate", "FX"],
    why: "Foreign investors own a large share of Treasuries and can choose other governments' bonds. In a crisis they often buy Treasuries for safety, which pushes US yields down.",
    you: "Trouble abroad can change the price of fuel and imports, and the rate you are offered on a loan at home." },
];

const RULES = TOPICS.map((t) => ({ id: t.id, rule: new RegExp(`\\b(${t.words.join("|")})(s|es)?\\b`, "i") }));

export function topicsOf(item: Pick<NewsItem, "title" | "source">): string[] {
  const always = SOURCES.find((s) => s.id === item.source)?.topic;
  // "Federal Reserve Bank" and "Bank of England" are names, not stories about banks.
  const title = item.title.replace(/Federal Reserve Banks?|Bank of England|European Central Bank/gi, "");
  // The first topic is about the Fed, so a rate decision in Frankfurt or London does not belong there.
  return RULES.filter(({ id, rule }) => id === always || (rule.test(title) && !(id === "fed" && always === "global"))).map(({ id }) => id);
}

/** Which topics come first at the top of a page. The order is our own judgement of what moves Treasury yields most. */
const FIRST = ["fed", "inflation", "supply", "credit"];
const RECENT = 3 * 86_400_000;

/**
 * The stories to read first. Of those within three days of the newest one, stories about the Fed lead, then US inflation
 * and jobs, Treasury supply, and credit. Inside a topic, and after it, the newest comes first.
 */
export function topStories<Item extends NewsItem>(items: Item[], count: number): Item[] {
  const rank = (item: Item) => {
    const topics = topicsOf(item), place = FIRST.findIndex((id) => topics.includes(id));
    return place < 0 || topics.includes("global") ? FIRST.length : place;
  };
  const newest = Math.max(...items.map((item) => Date.parse(item.date ?? "") || 0));
  const recent = items.filter((item) => item.date != null && newest - Date.parse(item.date) <= RECENT);
  const rest = items.filter((item) => !recent.includes(item));
  return [...recent.map((item) => ({ item, place: rank(item) })).sort((a, b) => a.place - b.place).map(({ item }) => item), ...rest].slice(0, count);
}

/** Speeches have short titles, such as "Opening Remarks", so the page says what they are. The address tells us. */
export function kindOf(link: string): "Speech" | "Testimony" | null {
  const kind = /\/(speech|speeches|testimony)\//.exec(link)?.[1];
  return kind ? (kind === "testimony" ? "Testimony" : "Speech") : null;
}

/* Cleaning. Feed text comes from other people's servers, so none of it is trusted. */

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…", pound: "£", euro: "€", reg: "®", trade: "™",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (whole, name: string) => {
    if (name[0] !== "#") return NAMED[name.toLowerCase()] ?? whole;
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

const stripTags = (text: string) => text
  .replace(/<(script|style)\b[^>]*>[\s\S]*?(<\/\1\s*>|$)/gi, " ")
  .replace(/<[/!a-z][^>]*(>|$)/gi, " ");

/** Turns markup into one line of plain text. Tags can hide behind entities, so it strips before and after decoding. */
export function plainText(markup: string, limit = 300): string {
  const text = stripTags(decodeEntities(stripTags(markup.slice(0, 5000))))
    // Control characters and marks that reverse the reading direction can disguise a headline.
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ").trim();
  return text.length > limit ? text.slice(0, limit).replace(/\s+\S*$/, "") + "…" : text;
}

/** Returns the address if it is a normal web link, or null. This is what stops javascript: links. */
export function safeLink(text: string): string | null {
  try {
    const url = new URL(text.trim());
    const web = url.protocol === "https:" || url.protocol === "http:";
    return web && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** ISO date, or null if it is missing, unreadable or more than a day in the future. */
function cleanDate(text: string | undefined, now: number): string | null {
  const time = Date.parse(text?.trim() ?? "");
  return Number.isNaN(time) || time > now + 86_400_000 ? null : new Date(time).toISOString();
}

/* Parsing. */

type Entry = Record<string, string>;

/** Walks through the XML once and collects the direct children of each RSS <item> or Atom <entry>. */
function readEntries(xml: string): Entry[] {
  const entries: Entry[] = [];
  const open: string[] = []; // names of the tags we are inside
  const tag = /<(\/?)([\w:.-]+)((?:"[^"]*"|'[^']*'|[^'">])*)>/y;
  let entry: Entry | null = null;
  let level = 0; // how deep the current entry is
  let at = 0;
  const add = (text: string) => { // file text under the child of the entry that we are inside
    const child = open[level];
    if (entry && child) entry[child] = (entry[child] ?? "") + text;
  };
  const skipTo = (end: string, from: number) => {
    const found = xml.indexOf(end, from);
    return found < 0 ? xml.length : found + end.length;
  };

  while (at < xml.length) {
    const next = xml.indexOf("<", at);
    if (next < 0) break;
    add(decodeEntities(xml.slice(at, next)));
    if (xml.startsWith("<![CDATA[", next)) {
      at = skipTo("]]>", next);
      add(xml.slice(next + 9, at - 3));
    } else if (xml.startsWith("<!--", next)) {
      at = skipTo("-->", next);
    } else if (xml[next + 1] === "?" || xml[next + 1] === "!") {
      at = skipTo(">", next);
    } else {
      tag.lastIndex = next;
      const match = tag.exec(xml);
      if (!match) break; // broken XML: keep what we have
      at = tag.lastIndex;
      const [whole, slash, name, attributes] = match;
      if (slash) {
        const depth = open.lastIndexOf(name);
        if (depth < 0) continue;
        if (depth > level) add(whole); // the end of a tag inside the text
        open.length = depth;
        if (entry && depth < level) { entries.push(entry); entry = null; }
        continue;
      }
      if (!entry && (name === "item" || name === "entry")) {
        entry = Object.create(null) as Entry;
        level = open.length + 1;
      } else if (entry && open.length === level) {
        // A repeated child starts again. Atom keeps its link in an attribute: <link rel="alternate" href="..."/>
        if (name !== "link") entry[name] = "";
        const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(attributes);
        const rel = /\brel\s*=\s*["']([^"']*)/.exec(attributes)?.[1] ?? "alternate";
        if (name === "link" && href && rel === "alternate") entry.link = decodeEntities(href[1] ?? href[2]);
      } else {
        add(whole); // a tag inside the text, which plainText removes later
      }
      if (!attributes.endsWith("/")) open.push(name);
    }
  }
  return entries;
}

/** Reads RSS or Atom. Entries without a usable headline or link are dropped. */
export function parseFeed(xml: string, source: string, now = Date.now()): NewsItem[] {
  const summaries = SOURCES.find((s) => s.id === source)?.summaries;
  return readEntries(xml).flatMap((entry) => {
    const title = plainText(entry.title ?? "");
    const link = safeLink(entry.link ?? "");
    if (!title || !link) return [];
    const item: NewsItem = { title, link, source, date: cleanDate(entry.pubDate ?? entry.published ?? entry["dc:date"] ?? entry.updated, now) };
    const summary = summaries ? plainText(entry.description ?? "") : "";
    if (summary && summary !== title) item.summary = summary;
    return [item];
  });
}

/** Reads a web page with one story in each table row: a day such as "Dec 7, 2026", then a linked headline. */
export function parseList(html: string, source: string, page: string, now = Date.now()): NewsItem[] {
  return html.split("<tr").flatMap((all) => {
    const row = all.slice(0, 5000); // one row is far shorter, so this only guards against a broken page
    const day = /<div>\s*([A-Z][a-z]{2} \d{1,2}, \d{4})\s*<\/div>/.exec(row)?.[1];
    const found = /<a\s[^>]*?href="([^"]*)"[^>]*>([^]*?)<\/a>/.exec(row);
    if (!day || !found) return [];
    const title = plainText(found[2]);
    const link = linkOnSite(found[1], page);
    // 17:00 UTC is 12:00 or 1:00 PM in New York, so the story keeps its day there.
    return title && link ? [{ title, link, source, date: cleanDate(`${day} 17:00 UTC`, now), dayOnly: true }] : [];
  });
}

/** Makes a short address such as /newsevents/x complete. The link must stay on the office's own site. */
function linkOnSite(href: string, page: string): string | null {
  try {
    const url = new URL(decodeEntities(href), page);
    return url.host === new URL(page).host ? safeLink(url.href) : null;
  } catch {
    return null;
  }
}

/** Newest first, with undated stories at the end and repeated links removed. */
export function tidy(items: NewsItem[]): NewsItem[] {
  const byLink = new Map<string, NewsItem>();
  for (const item of items) if (!byLink.has(item.link)) byLink.set(item.link, item);
  return [...byLink.values()].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

/* Fetching. */

const TIMEOUT = 8000; // milliseconds for each feed
const PER_SOURCE = 35;
const TOO_LARGE = 2_000_000; // characters
const TOP_OF_PAGE = 150_000; // a list page has decades of stories, newest first, so we stop reading here

export async function fetchFeed(url: string, enough = Infinity): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": "rss-reader/1.0", Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8" },
    signal: AbortSignal.timeout(TIMEOUT),
    cache: "no-store",
  });
  if (!response.ok || !response.body) throw new Error(`${url} answered ${response.status}`);
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    text += decoder.decode(value, { stream: !done });
    if (done) return text;
    if (text.length >= enough) { await reader.cancel(); return text; }
    if (text.length > TOO_LARGE) { await reader.cancel(); throw new Error(`${url} is too large`); }
  }
}

/** Asks every office at once. One that fails does not stop the others. A feed may hold only the last ten stories,
    so older ones from `previous` stay too, up to PER_SOURCE. */
export async function loadNews(previous: News, read = fetchFeed): Promise<News> {
  const checked = new Date().toISOString();
  const results = await Promise.all(SOURCES.map(async ({ id, feeds, pages = [] }) => {
    const answers = await Promise.allSettled([
      ...feeds.map(async (url) => some(parseFeed(await read(url), id), url)),
      ...pages.map(async (url) => some(parseList(await read(url, TOP_OF_PAGE), id, url), url)),
    ]);
    const fresh = answers.flatMap((a) => (a.status === "fulfilled" ? a.value : []));
    const kept = previous.items.filter((item) => item.source === id);
    const status: SourceStatus = fresh.length
      ? { id, ok: true, checked }
      : { id, ok: false, checked: previous.sources.find((s) => s.id === id)?.checked ?? null };
    return { status, items: tidy([...fresh, ...kept]).slice(0, PER_SOURCE) };
  }));
  return { checked, sources: results.map((r) => r.status), items: tidy(results.flatMap((r) => r.items)) };
}

/** An answer without a single story means the feed moved or changed its layout, so it counts as a failure. */
function some(items: NewsItem[], url: string): NewsItem[] {
  if (!items.length) throw new Error(`${url} had no stories`);
  return items;
}
