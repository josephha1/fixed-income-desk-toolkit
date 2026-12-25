// Run with: npm run test:news
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadNews, parseFeed, plainText, safeLink, SOURCES, topicsOf } from "../lib/news.ts";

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
  assert.deepEqual(topics("Monetary policy decisions", "ecb"), ["fed", "global"]);
  assert.deepEqual(topics("Report reveals $319 billion in payments"), []);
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
