// Run with: npm run test:site
import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import { calendarFile, fromNewYork, inNewYork, twelveHour, upcoming, weekdays } from "../lib/calendar.ts";
import { kindOf, loadNews, parseFeed, parseList, plainText, safeLink, SOURCES, tidy, TOPICS, topicsOf, topStories } from "../lib/news.ts";

const NOW = Date.parse("2026-12-25T00:00:00Z");
const rss = (items) => `\uFEFF<?xml version="1.0"?><rss version="2.0"><channel><title>Channel</title><link>https://a.gov/</link>${items}</channel></rss>`;
const item = (title, link = "https://a.gov/1", rest = "") => `<item><title>${title}</title><link>${link}</link>${rest}</item>`;

test("reads RSS with CDATA and entities", () => {
  const xml = rss(`<item><title>Minutes of the Board&#39;s meeting &amp; more</title>
    <link><![CDATA[https://a.gov/x?a=1&b=2]]></link><description><![CDATA[A <b>short</b> note]]></description>
    <pubDate><![CDATA[Fri, 18 Dec 2026 16:00:00 GMT]]></pubDate></item>`);
  assert.deepEqual(parseFeed(xml, "fed", NOW), [{
    title: "Minutes of the Board's meeting & more", link: "https://a.gov/x?a=1&b=2", source: "fed",
    date: "2026-12-18T16:00:00.000Z", summary: "A short note",
  }]);
});

test("reads Atom, choosing the alternate link and the published date", () => {
  const xml = `<feed xmlns="http://www.w3.org/2005/Atom"><title>Feed</title><link href="https://a.gov/"/>
    <entry><title type="text">CPI falls</title><link rel="self" href="https://a.gov/self"/><link rel="alternate" href="https://a.gov/cpi?a=1&amp;b=2"/>
    <link rel="edit" href="https://a.gov/edit"/><published>2026-12-10T08:00:44.161-05:00</published><updated>2026-12-11T08:00:00Z</updated>
    <author><title>Not the headline</title></author></entry></feed>`;
  assert.deepEqual(parseFeed(xml, "bls", NOW), [
    { title: "CPI falls", link: "https://a.gov/cpi?a=1&b=2", source: "bls", date: "2026-12-10T13:00:44.161Z" },
  ]);
});

test("keeps article text only for the Fed", () => {
  const xml = rss(item("Headline", undefined, "<description>Article text</description>"));
  assert.equal(parseFeed(xml, "fed", NOW)[0].summary, "Article text");
  assert.equal("summary" in parseFeed(xml, "treasury", NOW)[0], false);
});

test("removes scripts and tags, however they are hidden", () => {
  for (const hostile of [
    "Rates <script>alert(1)</script>rise",
    "<![CDATA[Rates <script>alert(1)</script>rise]]>",
    "Rates &lt;script&gt;alert(1)&lt;/script&gt;rise",
    "Rates &amp;lt;script&amp;gt;alert(1)&amp;lt;/script&amp;gt;rise",
    "Rates <![CDATA[<img src=x onerror=alert(1)>]]>rise",
  ]) assert.equal(parseFeed(rss(item(hostile)), "fed", NOW)[0].title, "Rates rise", hostile);
  assert.equal(plainText("Yields < 5% and > 4%"), "Yields < 5% and > 4%");
  assert.equal(plainText("safe\u202Etxt.exe"), "safe txt.exe");
});

test("only allows http and https links", () => {
  for (const bad of ["javascript:alert(1)", " JavaScript:alert(1)", "java\nscript:alert(1)", "data:text/html,x", "file:///etc/passwd", "//a.gov", "/news", "https://user:pw@a.gov", ""]) {
    assert.equal(safeLink(bad), null, bad);
    assert.deepEqual(parseFeed(rss(item("Headline", bad)), "fed", NOW), [], bad);
  }
  assert.equal(safeLink(" https://a.gov/x "), "https://a.gov/x");
});

test("a missing, broken or far future date becomes null", () => {
  for (const date of ["", "<pubDate></pubDate>", "<pubDate>soon</pubDate>", "<pubDate>Fri, 01 Jan 2100 00:00:00 GMT</pubDate>"]) {
    assert.equal(parseFeed(rss(item("Headline", undefined, date)), "fed", NOW)[0].date, null, date);
  }
});

test("survives broken and very repetitive XML quickly", () => {
  const started = Date.now();
  for (const bad of ["", "not xml", "<html><body>404</body></html>", "<item>".repeat(100_000), "<".repeat(300_000), `<item a="`.repeat(50_000), rss("<item><title>Cut o")]) {
    assert.deepEqual(parseFeed(bad, "fed", NOW), []);
  }
  assert.ok(Date.now() - started < 2000);
});

test("sorts headlines into topics", () => {
  const topics = (title, source = "treasury") => topicsOf({ title, source });
  assert.deepEqual(topics("Federal Reserve issues FOMC statement", "fed"), ["fed"]);
  assert.deepEqual(topics("Treasury announces quarterly refunding"), ["supply"]);
  assert.deepEqual(topics("CPI for all items decreases 0.1% in November", "bls"), ["inflation"]);
  assert.deepEqual(topics("Agencies finalize rule on bank loans", "fed"), ["credit"]);
  assert.deepEqual(topics("Monetary policy decisions", "ecb"), ["global"]);
  assert.deepEqual(topics("Report reveals $319 billion in payments"), []);
});

test("the stories to read first are about the Fed, then prices and jobs, unless they are old", () => {
  const story = (title, source, date) => ({ title, source, date, link: `https://a.gov/${title.length}` });
  const items = [
    story("Interview about monetary policy", "ecb", "2026-12-24T07:00:00.000Z"),
    story("Treasury sanctions a network", "treasury", "2026-12-23T18:00:00.000Z"),
    story("Personal Income and Outlays, November 2026", "bea", "2026-12-23T13:30:00.000Z"),
    story("CPI for all items decreases 0.1%", "bls", "2026-12-22T13:30:00.000Z"),
    story("Federal Reserve issues FOMC statement", "fed", "2026-12-09T19:00:00.000Z"),
    story("A page without a date", "nyfed", null),
  ];
  const order = (list, count = 9) => topStories(list, count).map((s) => items.indexOf(s));
  assert.deepEqual(order(items), [2, 3, 0, 1, 4, 5]);
  assert.deepEqual(order(items, 1), [2]);
  assert.deepEqual(order([items[0], items[4]]), [0, 4]); // the Fed's is two weeks older
  assert.deepEqual(order([items[5]]), [5]);
  assert.deepEqual(order([]), []);
});

test("one failing feed keeps its old stories and does not stop the rest", async () => {
  const old = { title: "Old", link: "https://a.gov/old", date: "2026-12-01T00:00:00.000Z", source: "treasury" };
  const previous = { checked: "2026-12-01T00:00:00.000Z", sources: [{ id: "treasury", ok: true, checked: "2026-12-01T00:00:00.000Z" }], items: [old] };
  const news = await loadNews(previous, async (url) => {
    if (!url.includes("federalreserve")) throw new Error("down");
    return rss(item("New", "https://a.gov/new", "<pubDate>Fri, 18 Dec 2026 16:00:00 GMT</pubDate>"));
  });
  assert.deepEqual(news.items.map((i) => i.title), ["New", "Old"]);
  const status = Object.fromEntries(news.sources.map((s) => [s.id, s]));
  assert.equal(news.sources.length, SOURCES.length);
  assert.equal(status.fed.ok, true);
  assert.deepEqual(status.treasury, { id: "treasury", ok: false, checked: previous.checked });
  assert.deepEqual(status.sec, { id: "sec", ok: false, checked: null });
});

test("a feed that answers keeps its older stories too", async () => {
  const old = [1, 2].map((n) => ({ title: `Old ${n}`, link: `https://a.gov/old${n}`, date: `2026-11-0${n}T00:00:00.000Z`, source: "fed" }));
  const news = await loadNews({ checked: "", sources: [], items: old }, async (url) => {
    if (!url.includes("federalreserve")) throw new Error("down");
    return rss(item("New", "https://a.gov/new", "<pubDate>Fri, 18 Dec 2026 16:00:00 GMT</pubDate>") + item("Old 2, corrected", "https://a.gov/old2", "<pubDate>Mon, 02 Nov 2026 00:00:00 GMT</pubDate>"));
  });
  assert.deepEqual(news.items.map((i) => i.title), ["New", "Old 2, corrected", "Old 1"]); // the office's newest version wins
});

/* The New York Fed has no feed that answers, so we read its web page of headlines. */
const PAGE = "https://www.newyorkfed.org/newsevents/speeches/index.html";
const row = (day, href, title) => `<tr class=" " valign="top"><td width="96" class="dirColL"><div>
    ${day}
  </div></td><td class="dirColR"><div class="tablTitle"> <a href="${href}" class="paraHeader"> ${title} </a> </div></td></tr>`;

test("reads a web page of headlines, which gives days but no times", () => {
  const html = `<table><tr valign="top" class="yrHead"><td><div class="tablDate">2026</div></td></tr>
    ${row("Dec 15, 2026", "/newsevents/speeches/2026/wil261215", "Williams: Undiscovered Country")}
    ${row("Jul 1, 2026", "/newsevents/news/research/2026/20260701?a=1&amp;b=2", "Prices &amp; <i>Pay</i>")}<tr><td><div>Jun 1, 2026</div></td><td><a href="/cut-o`;
  assert.deepEqual(parseList(html, "nyfed", PAGE, NOW), [
    { title: "Williams: Undiscovered Country", link: "https://www.newyorkfed.org/newsevents/speeches/2026/wil261215", source: "nyfed", date: "2026-12-15T17:00:00.000Z", dayOnly: true },
    { title: "Prices & Pay", link: "https://www.newyorkfed.org/newsevents/news/research/2026/20260701?a=1&b=2", source: "nyfed", date: "2026-07-01T17:00:00.000Z", dayOnly: true },
  ]);
  for (const { date } of parseList(html, "nyfed", PAGE, NOW)) assert.ok(["2026-12-15", "2026-07-01"].includes(inNewYork(date).day));
});

test("a link on that page must stay on the office's own site", () => {
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.example/x", "https://evil.example/x", "https://user:pw@www.newyorkfed.org/x", "https://www.newyorkfed.org.evil.example/x"]) {
    assert.deepEqual(parseList(row("Dec 15, 2026", bad, "Headline"), "nyfed", PAGE, NOW), [], bad);
  }
});

test("tells speeches from other stories", () => {
  assert.equal(kindOf("https://www.federalreserve.gov/newsevents/speech/bowman20261218a.htm"), "Speech");
  assert.equal(kindOf("https://www.newyorkfed.org/newsevents/speeches/2026/wil261215"), "Speech");
  assert.equal(kindOf("https://www.federalreserve.gov/newsevents/testimony/bowman20261215a.htm"), "Testimony");
  assert.equal(kindOf("https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm"), null);
});

test("every topic says why it matters, on a desk and at home", () => {
  for (const topic of TOPICS) assert.ok(topic.why.endsWith(".") && topic.you.endsWith("."), topic.name);
});

/* New York time and the calendar file */

test("turns New York time into world time, in winter and in summer", () => {
  assert.equal(fromNewYork("2026-12-30", "14:00").toISOString(), "2026-12-30T19:00:00.000Z");
  assert.equal(fromNewYork("2026-07-02", "08:30").toISOString(), "2026-07-02T12:30:00.000Z");
  assert.deepEqual(inNewYork("2026-12-24T03:30:00Z"), { day: "2026-12-23", time: "22:30" });
  assert.deepEqual(["00:05", "08:30", "12:00", "14:00"].map(twelveHour), ["12:05 AM", "8:30 AM", "12:00 PM", "2:00 PM"]);
});

test("weeks start on Monday, and a weekend looks ahead", () => {
  assert.deepEqual(weekdays("2026-12-25", 2), [["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"], ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"]]);
  for (const weekend of ["2026-12-26", "2026-12-27"]) assert.equal(weekdays(weekend, 1)[0][0], "2026-12-28");
});

test("an event is over once its time has passed, or its day when it has no time", () => {
  const events = [{ date: "2026-12-30", time: "14:00" }, { date: "2026-12-30", time: null }, { date: "2026-12-29", time: null }];
  assert.equal(upcoming(events, { day: "2026-12-29", time: "23:00" }).length, 3);
  assert.deepEqual(upcoming(events, { day: "2026-12-30", time: "13:59" }).map((e) => e.time), ["14:00", null]);
  assert.deepEqual(upcoming(events, { day: "2026-12-30", time: "14:00" }).map((e) => e.time), [null]);
});

const calendar = JSON.parse(fs.readFileSync(new URL("../data/calendar.json", import.meta.url), "utf8"));

test("the calendar file follows the rules of its format", () => {
  const file = calendarFile(calendar.events, calendar, new Date("2026-12-25T12:00:00Z"));
  const lines = file.split("\r\n");
  assert.ok(lines.every((line) => Buffer.byteLength(line) <= 75 && !line.includes("\n")));
  const whole = file.replaceAll("\r\n ", "");
  const ids = whole.match(/^UID:.*$/gm);
  assert.equal(ids.length, calendar.events.length);
  assert.equal(new Set(ids).size, ids.length); // two events with one id would replace each other
  const meeting = { date: "2027-01-27", starts: "2027-01-26", time: null, kind: "fomc", title: "Fed decision; a, b", short: "Fed", source: "fed" };
  const own = calendarFile([meeting, { ...meeting, date: "2026-12-30", starts: undefined, time: "14:00" }], calendar).replaceAll("\r\n ", "");
  assert.match(own, /DTSTART;VALUE=DATE:20270126\r\nDTEND;VALUE=DATE:20270128\r\n/); // the end day itself is not included
  assert.match(own, /DTSTART:20261230T190000Z\r\nDTEND:20261230T193000Z\r\n/);
  assert.match(own, /SUMMARY:Fed decision\\; a\\, b\r\n/);
});

test("the saved data is complete", () => {
  for (const e of calendar.events) assert.ok(calendar.kinds[e.kind] && calendar.sources.some((s) => s.id === e.source) && /^\d{4}-\d\d-\d\d$/.test(e.date), e.title);
  const news = JSON.parse(fs.readFileSync(new URL("../data/news.json", import.meta.url), "utf8"));
  assert.deepEqual(news.items, tidy(news.items));
  for (const story of news.items) assert.ok(story.title && safeLink(story.link) === story.link && SOURCES.some((s) => s.id === story.source), story.link);
});
