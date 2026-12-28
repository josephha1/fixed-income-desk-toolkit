// Run with: npm run test:site
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { quizOf, questionOf } from "../lib/dailyQuiz.ts";
import { answer, readAddress, readForm, tooMany } from "../lib/letter/door.ts";
import { forget, known, sendOne, sendToAll, subscribe } from "../lib/letter/resend.ts";
import { letterSettings } from "../lib/letter/settings.ts";
import { makeToken, readToken } from "../lib/letter/token.ts";
import { dates, LEAVE, recap, stories, writeConfirmation, writeGoodbye, writeLetter } from "../lib/letter/write.ts";
import { PAGES } from "../lib/pages.ts";

const read = (path) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), "utf8"));
const market = read("live.json").market, calendar = read("calendar.json");
const env = { RESEND_API_KEY: "re_test", CRON_SECRET: "a-long-random-text-of-40-letters-or-more", LETTER_FROM: "daily@example.com", LETTER_REPLY_TO: "owner@example.com", LETTER_ADDRESS: "PO Box 1, New York, NY 10001" };
const settings = letterSettings(env);
const site = { name: "Desk Toolkit", address: "https://www.example.com", owner: "JHA", linkedin: null, year: "2026", postal: env.LETTER_ADDRESS };
const item = (title, date, source = "fed") => ({ title, date, source, link: `https://example.com/${encodeURIComponent(title)}` });
const facts = { day: "2026-12-28", market, news: read("news.json").items, calendar, companies: { month: "2026-11-01", spread: 108.47 }, quiz: quizOf("2026-12-28")[0], tool: PAGES[0], site };
const curve = (date, two, ten) => ({ date, yields: { "2Y": two, "10Y": ten, "30Y": ten + 0.4 }, real: { "10Y": ten - 2.2 } });
const between = (before, latest) => ({ ...facts, day: "2026-12-28", market: { ...market, before, latest } });

/* The words */

test("the sentences are true on every trading day since 2006", () => {
  const [head, ...rows] = readFileSync(new URL("../public/daily.csv", import.meta.url), "utf8").trim().split("\n").map((line) => line.split(","));
  const at = (row, name) => { const i = head.findIndex((h) => h.trim().toLowerCase() === name); assert.ok(i >= 0, name); return row[i]; };
  const days = rows.map((r) => [r[0], at(r, "2y"), at(r, "10y")]).filter((r) => r[1] && r[2]);
  assert.ok(days.length > 5000);
  for (let i = 1; i < days.length; i++) {
    const [[d0, a0, b0], [d1, a1, b1]] = [days[i - 1], days[i]], { title, prices, curve: says } = recap(between(curve(d0, +a0, +b0), curve(d1, +a1, +b1)));
    // the same facts worked out in whole hundredths, from the text of the file
    const cents = (t) => Number(t) < 0 ? -cents(t.slice(1)) : Math.round(Number(t) * 100), ten = cents(b1) - cents(b0), two = cents(a1) - cents(a0);
    assert.ok(title.includes(ten > 0 ? `rose ${ten} bp` : ten < 0 ? `fell ${-ten} bp` : "held at"), `${d1} ${title}`);
    assert.ok(prices.includes(ten > 0 ? "already exist falls" : ten < 0 ? "already exist rises" : "barely moved"));
    assert.ok(says.includes(two > 0 ? `2-year rose ${two} bp` : two < 0 ? `2-year fell ${-two} bp` : "2-year held"), `${d1} ${says}`);
    assert.ok(says.includes(ten > two ? "steeper" : ten < two ? "flatter" : "stayed at"), `${d1} ${says}`);
    assert.ok(says.includes(`${cents(b1) - cents(a1)} bp`.replace("-", "−")));
  }
});

test("a missing yield stops the email", () => {
  const broken = between(curve("2026-12-23", 4.8, 5), curve("2026-12-24", 4.8, 5));
  delete broken.market.latest.yields["10Y"];
  assert.throws(() => recap(broken), /10Y yield is missing/);
});

test("the email says when its numbers are old, and when bonds rest", () => {
  assert.deepEqual(recap(facts).notes, facts.market.latest.date < "2026-12-24" ? recap(facts).notes : []);
  assert.match(recap({ ...facts, market: { ...market, latest: curve("2026-12-22", 4, 5), before: curve("2026-12-21", 4, 5) } }).notes[0], /December 24 were not there/);
  assert.match(recap({ ...facts, day: "2027-10-11", market: { ...market, latest: curve("2027-10-08", 4, 5), before: curve("2027-10-07", 4, 5) } }).notes[0], /bond market is closed today/);
});

test("the calendar shows today, or else what comes next", () => {
  const kinds = { big: { weight: 3, what: "Big." }, small: { weight: 1, what: "Small." } };
  const e = (date, kind, time = null, starts) => ({ date, kind, time, starts, title: kind, short: kind, source: "fed" });
  const on = (day, ...events) => dates({ ...facts, day, calendar: { kinds, events } }).map((d) => `${d.when} ${d.title}`);
  assert.deepEqual(on("2027-01-05", e("2027-01-05", "small", "08:30"), e("2027-01-05", "big", "14:00")), ["Today, 2:00 PM ET big", "Today, 8:30 AM ET small"]);
  assert.deepEqual(on("2027-01-05", e("2027-01-06", "big", "14:00", "2027-01-05")), ["Until January 6 big"]);
  assert.deepEqual(on("2027-01-05", e("2027-01-09", "big"), e("2027-01-07", "small")), ["Next: Thursday, January 7 small"]);
  assert.deepEqual(on("2027-01-05", e("2027-01-04", "big")), []);
});

test("a big report without a date is named", () => {
  const { text, html } = writeLetter({ ...facts, calendar: { ...calendar, events: [], unlisted: ["Jobs report"] } });
  assert.match(text, /no coming date yet for: Jobs report\./); assert.ok(html.includes("Jobs report"));
  assert.ok(!/no coming date|ON THE CALENDAR/.test(writeLetter({ ...facts, calendar: { ...calendar, events: [], unlisted: [] } }).text));
});

test("SOFR is held against the Fed's range of the same day only", () => {
  const cash = (sofr, target) => recap({ ...facts, market: { ...market, sofr: { date: sofr, value: 3.94, before: null }, target: { date: target, low: 4, high: 4.25 } } }).more.find((m) => m.path === "/credit").text;
  assert.match(cash("2027-01-28", "2027-01-28"), /below the Fed's range of 4\.00% to 4\.25% that day\.$/);
  assert.match(cash("2027-01-28", "2027-01-27"), /3\.94% on January 28\.$/);
});

test("headlines about US bonds from the last day come first", () => {
  const news = [item("ECB interest rate decision", "2026-12-28T10:00:00Z", "ecb"), item("Old FOMC statement", "2026-12-20T18:00:00Z"), item("Treasury auction results", "2026-12-24T18:00:00Z", "treasury"), item("Consumer price index", "2026-12-24T13:30:00Z", "bls"), item("From tomorrow", "2026-12-30T13:30:00Z")];
  assert.deepEqual(stories({ day: "2026-12-28", news }).map((n) => n.title), ["Consumer price index", "Treasury auction results", "Old FOMC statement"]);
});

test("the email has every link it needs, and nothing strange gets in", () => {
  const bad = item(`<img src=x onerror=alert(1)> {{{RESEND_UNSUBSCRIBE_URL}}} "Fed" interest rate`, "2026-12-24T18:00:00Z");
  const { subject, html, text } = writeLetter({ ...facts, news: [bad] });
  assert.ok(!html.includes("<img src=x") && html.split(LEAVE).length === 2 && text.split(LEAVE).length === 2);
  assert.ok(html.includes("https://www.example.com/letter/logo.png") && html.includes(env.LETTER_ADDRESS) && text.includes(env.LETTER_ADDRESS));
  for (let i = 0; i < facts.quiz.answers.length; i++) assert.ok(html.includes(`/quiz?q=${facts.quiz.id}&#38;a=${i}"`));
  assert.ok(subject.length < 78 && !/undefined|NaN|null/.test(subject + html + text));
  assert.ok(Buffer.byteLength(html) < 100_000); // Gmail cuts an email off at about 102 kB
  const paths = [...html.matchAll(/href="https:\/\/www\.example\.com(\/[a-z-]*)/g)].map((m) => m[1]).filter((p) => !["/", "/letter", "/quiz"].includes(p));
  for (const path of paths) assert.ok(PAGES.some((page) => page.href === path), path);
});

test("the email can be written for every day of a year", () => {
  for (let i = 0; i < 366; i++) {
    const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), three = quizOf(day);
    assert.deepEqual(three.map((q) => q.level), [1, 2, 3]);
    assert.equal(questionOf(three[0].id), three[0]);
    for (const quiz of three) assert.ok(!/undefined|NaN/.test(writeLetter({ ...facts, day, quiz }).html));
  }
});

/* Signing up */

test("sign-up stays closed until every setting is there", () => {
  for (const name of Object.keys(env)) assert.equal(letterSettings({ ...env, [name]: "" }), null, name);
  assert.equal(letterSettings({ ...env, CRON_SECRET: "only-31-letters-are-not-enough!" }), null);
  assert.equal(letterSettings({ ...env, LETTER_FROM: "not an address" }), null);
});

test("a link works for at least a day, for one address, and cannot be changed", () => {
  const now = Date.parse("2026-12-28T23:00:00Z"), token = makeToken("a@example.com", settings.secret, now), DAY = 86_400_000;
  assert.equal(readToken(token, settings.secret, now + DAY), "a@example.com");
  assert.equal(readToken(token, settings.secret, now + 2 * DAY), null);
  assert.equal(readToken(token, "another-long-random-text", now), null);
  const other = `${makeToken("b@example.com", "guess-guess-guess", now).split(".")[0]}.${token.split(".")[1]}`;
  for (const wrong of [other, "", "a.b", `${token}.x`, null, 7, "x".repeat(2000)]) assert.equal(readToken(wrong, settings.secret, now), null);
});

test("a link to sign up cannot delete anyone, and a link to delete cannot sign anyone up", () => {
  const join = makeToken("a@example.com", settings.secret), leave = makeToken("a@example.com", settings.secret, Date.now(), "forget");
  assert.equal(readToken(leave, settings.secret, Date.now(), "forget"), "a@example.com");
  assert.equal(readToken(join, settings.secret, Date.now(), "forget"), null);
  assert.equal(readToken(leave, settings.secret), null);
});

test("an address is written one way, and a wrong one is refused", () => {
  assert.equal(readAddress("  Me+News@Example.COM "), "me+news@example.com");
  for (const wrong of ["", null, undefined, {}, "me", "me@home", "a b@example.com", "me@example.com\nbcc:x@example.com", `${"x".repeat(250)}@example.com`]) assert.equal(readAddress(wrong), null);
});

test("the form only takes messages from this site, and not too many", async () => {
  const send = (body, headers = {}) => readForm(new Request("https://www.example.com/api", { method: "POST", body, headers: { host: "www.example.com", ...headers } }));
  assert.deepEqual(await send(`{"email":"a@b.co"}`, { origin: "https://www.example.com" }), { email: "a@b.co" });
  assert.equal(await send(`{"email":"a@b.co"}`, { origin: "https://other.example" }), null);
  assert.equal(await send(`{"email":"a@b.co"}`, { origin: "null" }), null);
  for (const body of ["", "null", "7", "{", `{"x":"${"y".repeat(5000)}"}`]) assert.equal(await send(body), null);
  const from = (ip) => new Request("https://x.example", { headers: { "x-real-ip": ip } });
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(() => tooMany(from("1.1.1.1"), "join", 1000)), [false, false, false, false, false, true]);
  assert.equal(tooMany(from("2.2.2.2"), "join", 1000), false);
  assert.equal(tooMany(from("1.1.1.1"), "confirm", 1000), false); // the other door has its own count
  assert.equal(tooMany(from("1.1.1.1"), "join", 1000 + 11 * 60_000), false);
  const block = ["2001:db8:1:2::1", "2001:DB8:1:2:aaaa::9", "2001:0db8:0001:0002:1:2:3:4", "2001:db8:1:2:ffff:ffff:ffff:ffff", "2001:db8:1:2::", "2001:db8:1:2::77"];
  assert.deepEqual(block.map((ip) => tooMany(from(ip), "join", 1000)), [false, false, false, false, false, true]); // one household
  assert.equal(tooMany(from("2001:db8:1:3::1"), "join", 1000), false);
  assert.equal(answer(429, "busy").status, 429);
});

/* Resend, played by a small copy of its rules: https://resend.com/docs/api-reference */

function pretendResend({ fail, loose } = {}) {
  const box = { contacts: new Map(), segments: [], broadcasts: [], emails: new Map(), sends: 0, calls: [] };
  let count = 0;
  const id = () => `id-${String(++count).padStart(4, "0")}`, no = (status, name) => [status, { statusCode: status, name, message: name }];
  const page = (rows, url) => { const from = url.searchParams.get("after"), at = from ? rows.findIndex((r) => r.id === from) + 1 : 0; return [200, { object: "list", data: rows.slice(at, at + 100), has_more: at + 100 < rows.length }]; };
  const reply = (method, url, body, headers) => {
    const path = url.pathname.split("/").slice(1).map(decodeURIComponent), key = `${method} ${path.map((p, i) => (i % 2 ? "*" : p)).join("/")}`;
    box.calls.push(key);
    const refused = fail?.(key, box); if (refused) return no(...refused);
    if (key === "GET segments") return page(box.segments, url);
    if (key === "POST segments") { const s = { id: id(), name: body.name, created_at: new Date().toISOString() }; box.segments.push(s); return [201, s]; }
    if (key === "PATCH contacts/*") { const c = box.contacts.get(path[1]); if (!c) return no(404, "not_found"); c.unsubscribed = body.unsubscribed; return [200, { id: c.id }]; }
    if (key === "GET contacts/*") { const c = box.contacts.get(path[1]); return c ? [200, c] : no(404, "not_found"); }
    if (key === "DELETE contacts/*") return box.contacts.delete(path[1]) ? [200, { object: "contact", deleted: true }] : no(404, "not_found");
    if (key === "POST contacts") { const c = { id: id(), email: body.email, unsubscribed: body.unsubscribed, segments: body.segments.map((s) => s.id) }; box.contacts.set(body.email, c); return [201, { id: c.id }]; }
    if (key === "POST contacts/*/segments/*" || (method === "POST" && path[2] === "segments")) { const c = box.contacts.get(path[1]); if (!c.segments.includes(path[3])) c.segments.push(path[3]); return [200, { id: path[3] }]; }
    if (key === "GET segments/*/contacts") return page([...box.contacts.values()].filter((c) => c.segments.includes(path[1])), url);
    if (key === "GET broadcasts") return page([...box.broadcasts].reverse(), url);
    if (key === "POST broadcasts") { const b = { ...body, id: id(), status: "draft", created_at: new Date(Date.now() - (box.age ?? 0)).toISOString().replace("T", " ").replace("Z", "456+00") }; box.broadcasts.push(b); return [201, { id: b.id }]; }
    if (key === "POST broadcasts/*/send") { const b = box.broadcasts.find((x) => x.id === path[1]); if (b.status !== "draft" && !loose) return no(422, "validation_error"); b.status = "queued"; box.sends++; return [200, { id: b.id }]; }
    if (key === "POST emails") { const k = headers["Idempotency-Key"], text = JSON.stringify(body); if (box.emails.has(k)) return box.emails.get(k) === text ? [200, {}] : no(409, "invalid_idempotent_request"); box.emails.set(k, text); return [200, { id: id() }]; }
    return no(404, "not_found");
  };
  globalThis.fetch = async (url, { method, body, headers }) => {
    await new Promise((done) => setTimeout(done, Math.random() * 3)); // answers can overtake each other
    const [status, answer] = reply(method, new URL(url), body && JSON.parse(body), headers);
    return Response.json(answer, { status });
  };
  return box;
}
const mail = async () => ({ subject: "s", html: "h", text: "t" });
const realFetch = globalThis.fetch;
test.afterEach(() => { globalThis.fetch = realFetch; });

test("a person joins once, can leave, and can come back", async () => {
  const box = pretendResend();
  await subscribe(settings, "a+1@example.com"); await subscribe(settings, "a+1@example.com");
  const person = box.contacts.get("a+1@example.com");
  assert.equal(box.contacts.size, 1); assert.equal(box.segments.length, 1); assert.equal(person.segments.length, 1);
  person.unsubscribed = true;
  await subscribe(settings, "a+1@example.com");
  assert.equal(person.unsubscribed, false);
});

test("a person can be deleted, on the list or after leaving it, and can come back", async () => {
  const box = pretendResend(), who = "a+1@example.com";
  assert.equal(await known(settings, who), false);
  await forget(settings, who); // nothing to delete is no error
  await subscribe(settings, who); await subscribe(settings, "b@example.com");
  box.contacts.get(who).unsubscribed = true;
  assert.equal(await known(settings, who), true);
  await forget(settings, who);
  assert.equal(await known(settings, who), false); assert.deepEqual([...box.contacts.keys()], ["b@example.com"]);
  await subscribe(settings, who);
  assert.equal(box.contacts.get(who).unsubscribed, false);
});

test("a deletion that Resend refused is not reported as done", async () => {
  pretendResend({ fail: (key) => key.endsWith("contacts/*") && [500, "application_error"] });
  await assert.rejects(forget(settings, "secret@example.com"), (e) => /500/.test(e.message) && !/secret/.test(e.message));
  await assert.rejects(known(settings, "secret@example.com"), /500/);
});

test("the message that deletes an address has its link and the postal address", () => {
  const { html, text, subject } = writeGoodbye(site, "https://www.example.com/letter/delete#x.y");
  for (const part of [html, text]) assert.ok(part.includes("https://www.example.com/letter/delete#x.y") && part.includes(env.LETTER_ADDRESS));
  assert.match(subject, /^Delete your address/);
});

test("the email of a day goes out once, even when four calls come at the same moment", async () => {
  for (let i = 0; i < 25; i++) {
    const box = pretendResend();
    await subscribe(settings, "a@example.com");
    await Promise.allSettled([1, 2, 3, 4].map(() => sendToAll(settings, "Desk", "2026-12-28", mail)));
    assert.equal(box.sends, 1);
    assert.equal(await sendToAll(settings, "Desk", "2026-12-28", mail), "sent before");
    assert.equal(await sendToAll(settings, "Desk", "2026-12-29", mail), "sent");
    assert.equal(box.sends, 2);
  }
});

test("it still goes out once after 250 earlier mornings", async () => {
  const box = pretendResend();
  await subscribe(settings, "a@example.com");
  for (let i = 0; i < 250; i++) box.broadcasts.push({ id: `old-${i}`, name: `Daily email old ${i}`, status: "sent", created_at: "2026-01-01" });
  box.broadcasts.unshift({ id: "first", name: "Daily email 2026-12-28", status: "sent", created_at: "2025-01-01" }); // on the last page
  assert.equal(await sendToAll(settings, "Desk", "2026-12-28", mail), "sent before");
  assert.equal(box.sends, 0);
});

test("it goes out once even if Resend would let a draft be sent twice", async () => {
  for (let i = 0; i < 25; i++) {
    const box = pretendResend({ loose: true });
    await subscribe(settings, "a@example.com");
    await Promise.allSettled([1, 2, 3, 4].map(() => sendToAll(settings, "Desk", "2026-12-28", mail)));
    assert.equal(box.sends, 1);
  }
});

test("two people who confirm at the same moment end up on the same list", async () => {
  for (let i = 0; i < 25; i++) {
    const box = pretendResend();
    await Promise.all(["a@example.com", "b@example.com"].map((who) => subscribe(settings, who)));
    assert.equal(new Set([...box.contacts.values()].flatMap((c) => c.segments)).size, 1);
  }
});

test("a try that breaks off is finished by the next one", async () => {
  let broken = true;
  const box = pretendResend({ fail: (key) => broken && key === "POST broadcasts/*/send" && [500, "application_error"] });
  await subscribe(settings, "a@example.com");
  await assert.rejects(sendToAll(settings, "Desk", "2026-12-28", mail), /500 application_error/);
  broken = false;
  assert.equal(await sendToAll(settings, "Desk", "2026-12-28", mail), "another call is sending it"); // too early to tell
  assert.equal(box.sends, 0);
  box.broadcasts[0].created_at = new Date(Date.now() - 3 * 60_000).toISOString();
  assert.equal(await sendToAll(settings, "Desk", "2026-12-28", mail), "sent");
  assert.equal(box.broadcasts.length, 1); assert.equal(box.sends, 1);
});

test("nothing is sent while nobody is on the list, or when everybody left", async () => {
  const box = pretendResend();
  assert.equal(await sendToAll(settings, "Desk", "2026-12-28", mail), "nobody yet");
  await subscribe(settings, "a@example.com"); box.contacts.get("a@example.com").unsubscribed = true;
  assert.equal(await sendToAll(settings, "Desk", "2026-12-28", mail), "nobody yet");
  assert.equal(box.broadcasts.length, 0);
});

test("one address gets one confirmation a day, however often the button is pressed", async () => {
  const box = pretendResend(), link = "https://www.example.com/letter/confirm#x";
  for (let i = 0; i < 3; i++) await sendOne(settings, "Desk", "a@example.com", writeConfirmation(site, link + (i > 1 ? "new" : "")), "confirm 2026-12-28");
  assert.equal(box.emails.size, 1);
  await sendOne(settings, "Desk", "b@example.com", writeConfirmation(site, link), "confirm 2026-12-28");
  assert.equal(box.emails.size, 2);
  for (const alias of ["A+news@example.com", "a+1@example.com"]) await sendOne(settings, "Desk", alias, writeConfirmation(site, link), "confirm 2026-12-28");
  assert.equal(box.emails.size, 2); // the same mailbox
  for (const alias of ["jane.doe@gmail.com", "janedoe+x@gmail.com", "j.anedoe@gmail.com"]) await sendOne(settings, "Desk", alias, writeConfirmation(site, link), "confirm 2026-12-28");
  assert.equal(box.emails.size, 3);
});

test("a request that Resend never carried out does not count as done", async () => {
  const box = pretendResend({ fail: (key) => key === "POST emails" && [409, "concurrent_idempotent_requests"] });
  await assert.rejects(sendOne(settings, "Desk", "a@example.com", await mail(), "k"), /concurrent/);
  assert.ok(box.calls.length > 1);
});

test("too many questions a second only cost a moment", async () => {
  let first = true;
  pretendResend({ fail: () => first && !(first = false) && [429, "rate_limit_exceeded"] });
  await subscribe(settings, "a@example.com");
});

test("an address never appears in an error message", async () => {
  pretendResend({ fail: (key) => key.startsWith("PATCH") && [500, "application_error"] });
  await assert.rejects(subscribe(settings, "secret@example.com"), (e) => !/secret/.test(e.message));
});
