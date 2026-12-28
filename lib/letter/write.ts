// Writes the daily email. Fixed rules turn numbers into sentences, so nothing in it is guessed: tests/letter.test.mjs
// tries them on many days. It has no access to the network. lib/letter/today.ts collects what goes in.
import { longDay, twelveHour, type BondCalendar } from "../calendar.ts";
import type { Market } from "../market.ts";
import { bondDayBefore, bondsOpen } from "../marketDays.ts";
import { SOURCES, topStories, topicsOf, type NewsItem } from "../news.ts";
import type { Page } from "../pages.ts";
import type { Quick } from "../quizBank.ts";
import type { Mail } from "./resend.ts";

export type Facts = {
  /** The New York day on which the email goes out. */
  day: string;
  market: Market; news: NewsItem[]; calendar: Pick<BondCalendar, "events" | "kinds"> & Partial<Pick<BondCalendar, "unlisted">>;
  /** What companies pay over Treasuries, in hundredths of a point, and its month. */
  companies: { month: string; spread: number };
  quiz: Quick; tool: Page;
  site: { name: string; address: string; owner: string; linkedin: string | null; year: string; postal: string };
};

/** Resend puts each reader's own link here, and then also shows an unsubscribe button in the mail program. */
export const LEAVE = "{{{RESEND_UNSUBSCRIBE_URL}}}";

const BP = "One basis point, or bp, is 0.01%.";
const percent = (n: number) => `${n.toFixed(2)}%`;
const bp = (from: number, to: number) => Math.round((to - from) * 100); // yields have two decimals, so this is a whole number
const moved = (n: number) => (n > 0 ? `up ${n} bp` : n < 0 ? `down ${-n} bp` : "no change");
const verb = (n: number) => (n > 0 ? "rose" : n < 0 ? "fell" : "held");
const date = (day: string) => longDay(day, { month: "long", day: "numeric" });
const weekday = (day: string) => longDay(day, { weekday: "long", month: "long", day: "numeric" });
const signed = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n)} bp`;

type Line = { name: string; value: string; change: string; path: string };

/** The numbers and the sentences about them. */
export function recap({ day, market: { latest, before, sofr, target }, companies }: Facts) {
  const now = (t: string) => latest.yields[t], then = (t: string) => before.yields[t];
  for (const t of ["2Y", "10Y"]) if (now(t) == null || then(t) == null) throw new Error(`The ${t} yield is missing, so there is nothing true to write`);
  const ten = bp(then("10Y"), now("10Y")), two = bp(then("2Y"), now("2Y"));
  const gap = bp(now("2Y"), now("10Y")), gapBefore = bp(then("2Y"), then("10Y"));

  const title = ten === 0 ? `The 10-year yield held at ${percent(now("10Y"))}` : `The 10-year yield ${verb(ten)} ${Math.abs(ten)} bp to ${percent(now("10Y"))}`;
  const prices = ten === 0 ? "That is what the US government pays to borrow for ten years. Prices of 10-year Treasuries barely moved."
    : `That is what the US government pays to borrow for ten years. When a yield ${ten > 0 ? "rises" : "falls"}, the price of bonds that already exist ${ten > 0 ? "falls" : "rises"}.`;
  const curve = `The 2-year ${two === 0 ? `held at ${percent(now("2Y"))}` : `${verb(two)} ${Math.abs(two)} bp to ${percent(now("2Y"))}`}. `
    + (gap === gapBefore ? `The gap between the two stayed at ${signed(gap)}.` : `The gap between the two went from ${signed(gapBefore)} to ${signed(gap)}, so the curve got ${gap > gapBefore ? "steeper" : "flatter"}.`);

  const lines: Line[] = [
    ...(["2Y", "10Y", "30Y"] as const).filter((t) => now(t) != null && then(t) != null)
      .map((t) => ({ name: `${parseInt(t)}-year Treasury`, value: percent(now(t)), change: moved(bp(then(t), now(t))), path: `/charts?line=${t.toLowerCase()}` })),
    { name: "10-year minus 2-year", value: signed(gap), change: moved(gap - gapBefore), path: "/charts?line=2s10s" },
  ];

  const real = latest.real["10Y"], priced = real == null ? null : now("10Y") - real;
  // The two come from different releases. Only on the same day do they belong together
  const place = sofr.date !== target.date ? null : sofr.value > target.high ? "above" : sofr.value < target.low ? "below" : "inside";
  const more = [
    ...(priced == null ? [] : [{ name: "Inflation", path: "/rates",
      text: `Ordinary and inflation-protected 10-year Treasuries earn the same if prices ${priced > 0 ? "rise" : "fall"} about ${percent(Math.abs(priced))} a year.` }]),
    { name: "The Fed and cash", path: "/credit",
      text: `SOFR, the price of borrowing cash overnight, was ${percent(sofr.value)} on ${date(sofr.date)}${place ? `, ${place} the Fed's range of ${percent(target.low)} to ${percent(target.high)} that day` : ""}.` },
    { name: "Companies", path: "/credit",
      text: `In ${longDay(companies.month, { month: "long", year: "numeric" })} the average company bond paid ${(Math.round(companies.spread) / 100).toFixed(2)} percentage points more than a Treasury. This number comes out once a month.` },
  ];

  const late = latest.date < bondDayBefore(day), rest = !bondsOpen(day);
  const notes = [
    late && `The Treasury's numbers for ${date(bondDayBefore(day))} were not there when we wrote this, so these are older.`,
    rest && "The bond market is closed today. The stock market is open.",
  ].filter((note) => note !== false);
  return { title, prices, curve, lines, more, notes, close: `Close of ${weekday(latest.date)}, against ${weekday(before.date)}` };
}

/** What is on the calendar today, or else the next date. */
export function dates({ day, calendar: { events, kinds } }: Facts): { when: string; title: string; text: string }[] {
  const sorted = [...events].sort((a, b) => kinds[b.kind].weight - kinds[a.kind].weight || (a.time ?? "99").localeCompare(b.time ?? "99"));
  const show = (e: BondCalendar["events"][number], when: string) => ({ when, title: e.title, text: kinds[e.kind].what });
  const today = sorted.filter((e) => e.date === day || (e.starts != null && e.starts <= day && day <= e.date));
  if (today.length) return today.slice(0, 3).map((e) => show(e, e.date !== day ? `Until ${date(e.date)}` : e.time ? `Today, ${twelveHour(e.time)} ET` : "Today"));
  const next = sorted.filter((e) => e.date > day).sort((a, b) => a.date.localeCompare(b.date))[0]; // a stable sort keeps the heaviest first
  return next ? [show(next, `Next: ${weekday(next.starts ?? next.date)}`)] : [];
}

/** Big reports that the New York Fed's calendar has no date for yet. Leaving them out in silence could hide the most important one. */
export function undated({ calendar: { unlisted = [] } }: Pick<Facts, "calendar">): string {
  return unlisted.length ? `The New York Fed's calendar has no coming date yet for: ${unlisted.join(", ")}. One of them could still be due.` : "";
}

/** Three headlines about US bonds. Those that came out since the last morning go first. */
export function stories({ day, news }: Pick<Facts, "day" | "news">): NewsItem[] {
  const since = Date.parse(`${bondDayBefore(day)}T12:00:00Z`), end = Date.parse(`${day}T23:59:59Z`);
  const known = news.filter((n) => n.date != null && Date.parse(n.date) <= end), home = known.filter((n) => { const t = topicsOf(n); return t.length > 0 && !t.includes("global"); });
  const fresh = home.filter((n) => Date.parse(n.date!) >= since);
  return [...new Set([...topStories(fresh, 3), ...topStories(home, 3), ...topStories(known, 3)])].slice(0, 3);
}

/* The look. Mail programs ignore style sheets and draw no SVG, so it is made of tables with the style on each part. */

/** Text from other people's servers must never become markup, or one of Resend's placeholders. */
export const safe = (text: string) => text.replace(/[&<>"'{}]/g, (c) => `&#${c.charCodeAt(0)};`);

const INK = "#06291c", PAPER = "#e6eee1", NOTE = "#f7faf2", LIME = "#b7e32e", QUIET = "#436053", RULE = "#bfd0bf";
const BODY = "font-family:'Instrument Sans','Avenir Next','Segoe UI',Verdana,sans-serif;";
const HEAD = "font-family:Syne,Georgia,'Times New Roman',serif;font-weight:700;letter-spacing:-0.02em;";
const FIGURES = "font-family:'JetBrains Mono',Menlo,Consolas,'Courier New',monospace;";

const link = (url: string, words: string, style = "") => `<a href="${safe(url)}" style="color:${INK};text-decoration:underline;${style}">${words}</a>`;
const paragraph = (html: string, style = "") => `<p style="margin:0 0 12px;font-size:16px;line-height:1.5;${style}">${html}</p>`;
const heading = (text: string) => `<h2 style="margin:0 0 14px;font-size:22px;line-height:1.2;color:${INK};${HEAD}">${text}</h2>`;
const part = (html: string, background = NOTE) => `<tr><td style="padding:28px 28px 20px;background:${background};border-top:1px solid ${RULE};${BODY}color:${INK};">${html}</td></tr>`;
/** A table of one cell, because Outlook for Windows ignores the shape of a link. */
export const button = (url: string, words: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px;"><tr><td bgcolor="${LIME}" style="padding:0 20px;background:${LIME};border-radius:24px 18px 26px 20px;${BODY}font-size:16px;line-height:1.35;font-weight:600;"><a href="${safe(url)}" style="display:block;padding:14px 0;color:${INK};text-decoration:none;">${safe(words)}</a></td></tr></table>`;

/** The frame around every email of this site: the logo on top, and at the bottom who sends it and how to leave. */
export function frame({ name, address, owner, linkedin, year, postal }: Facts["site"], { title, preview, top, rows, why }: { title: string; preview: string; top: string; rows: string; why: string }): string {
  const by = linkedin ? `<a href="${safe(linkedin)}" style="color:#ffffff;">${safe(owner)}</a>` : safe(owner);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${safe(title)}</title></head>
<body style="margin:0;padding:0;background:${PAPER};">
<div style="display:none;max-height:0;overflow:hidden;">${safe(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER};"><tr><td align="center" style="padding:16px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;text-align:left;">
<tr><td style="padding:22px 28px 26px;background:${INK};border-radius:36px 22px 0 0;${BODY}color:#ffffff;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:12px;"><a href="${safe(address)}/"><img src="${safe(address)}/letter/logo.png" width="48" height="48" alt="JH" style="display:block;border:0;color:#ffffff;"></a></td>
<td style="${BODY}font-size:18px;font-weight:600;"><a href="${safe(address)}/" style="color:#ffffff;text-decoration:none;">${safe(name)}</a></td></tr></table>
${top}</td></tr>
${rows}
<tr><td style="padding:24px 28px 30px;background:${INK};border-radius:0 0 24px 44px;${BODY}font-size:14px;line-height:1.6;color:#cfe3d6;">
<img src="${safe(address)}/letter/logo.png" width="26" height="26" alt="" style="vertical-align:middle;margin-right:8px;">© ${safe(year)} ${by}, ${safe(name)}<br>
${why}<br>${safe(postal)}</td></tr>
</table></td></tr></table></body></html>`;
}

export function writeLetter(facts: Facts, leave = LEAVE): Mail {
  const { day, quiz, tool, site } = facts, { address } = site, says = recap(facts), due = dates(facts), news = stories(facts);
  const to = (path: string) => address + path, answer = (i: number) => to(`/quiz?q=${quiz.id}&a=${i}`), letter = (i: number) => "ABCD"[i];
  const office = (n: NewsItem) => SOURCES.find((s) => s.id === n.source)?.name ?? n.source;
  const places = [["News", "/news"], ["Morning brief", "/brief"], ["Lessons", "/lessons"], ["Trainer", "/trainer"], ["Glossary", "/glossary"]];
  const missing = undated(facts), advice = "For learning, not investment advice.";

  const html = frame(site, {
    title: says.title, preview: `${says.curve} Plus today's quick question.`,
    top: `<p style="margin:26px 0 6px;font-size:14px;line-height:1.4;color:#cfe3d6;${FIGURES}">${longDay(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
<h1 style="margin:0;font-size:32px;line-height:1.1;color:#ffffff;${HEAD}">${says.title}</h1>`,
    rows: [
      part(`${says.notes.map((n) => paragraph(`<b>${safe(n)}</b>`)).join("")}${paragraph(`${says.prices} ${BP}`)}${paragraph(says.curve)}
<table role="table" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 8px;font-size:16px;">${says.lines.map((l) =>
    `<tr><td style="padding:10px 0;border-top:1px solid ${RULE};">${link(to(l.path), l.name)}</td><td align="right" style="padding:10px 0 10px 8px;border-top:1px solid ${RULE};font-weight:700;white-space:nowrap;${FIGURES}">${l.value}</td><td align="right" style="padding:10px 0 10px 12px;border-top:1px solid ${RULE};font-size:14px;color:${QUIET};white-space:nowrap;${FIGURES}">${l.change}</td></tr>`).join("")}</table>
${paragraph(`${says.close}.`, `font-size:14px;color:${QUIET};`)}`),
      part(heading("The rest of the market") + says.more.map((m) => paragraph(`<b>${link(to(m.path), m.name)}.</b> ${safe(m.text)}`)).join("")),
      due.length || missing ? part(heading("On the calendar") + due.map((d) => paragraph(`<span style="font-size:14px;color:${QUIET};${FIGURES}">${d.when}</span><br><b>${safe(d.title)}.</b> ${safe(d.text)}`)).join("")
        + (missing && paragraph(safe(missing))) + paragraph(link(to("/news"), "See every date"))) : "",
      news.length ? part(heading("Read these first") + news.map((n) => paragraph(`${link(n.link, safe(n.title), "font-weight:600;")}<br><span style="font-size:14px;color:${QUIET};">${safe(office(n))}, ${date(newYork(n.date!))}</span>`)).join("")) : "",
      part(`${heading("Quick question")}${paragraph(safe(quiz.ask), "font-size:18px;")}${quiz.answers.map((a, i) => button(answer(i), `${letter(i)}. ${a}`)).join("")}
${paragraph("Tap an answer to see if it is right. Two more are waiting there.", `font-size:14px;color:${QUIET};`)}`, PAPER),
      part(`${heading(`Try today: ${safe(tool.name)}`)}${paragraph(`${safe(tool.about)} ${link(to(tool.href), "Open it")}`)}
${paragraph(places.map(([name, path]) => link(to(path), name)).join(" &nbsp; "), "font-size:15px;line-height:2;")}`),
    ].join("\n"),
    why: `You get this because you signed up at <a href="${safe(address)}/letter" style="color:#ffffff;">${safe(site.name)}</a>. <a href="${leave}" style="color:#ffffff;">Unsubscribe</a> at any time. ${advice}`,
  });

  const text = [
    `${site.name}, ${longDay(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}`, says.title, ...says.notes, `${says.prices} ${BP}`, says.curve,
    says.lines.map((l) => `${l.name}: ${l.value} (${l.change})`).join("\n"), `${says.close}.`,
    `THE REST OF THE MARKET\n${says.more.map((m) => `${m.name}. ${m.text}\n${to(m.path)}`).join("\n")}`,
    (due.length || missing) && `ON THE CALENDAR\n${[...due.map((d) => `${d.when}: ${d.title}. ${d.text}`), missing].filter(Boolean).join("\n")}\n${to("/news")}`,
    news.length && `READ THESE FIRST\n${news.map((n) => `${n.title.replace(/[{}]/g, "")} (${office(n)}, ${date(newYork(n.date!))})\n${n.link.replace(/[{}]/g, encodeURIComponent)}`).join("\n")}`,
    `QUICK QUESTION\n${quiz.ask}\n${quiz.answers.map((a, i) => `${letter(i)}. ${a}\n${answer(i)}`).join("\n")}`,
    `TRY TODAY: ${tool.name}\n${tool.about}\n${to(tool.href)}`,
    places.map(([name, path]) => `${name}: ${to(path)}`).join("\n"),
    `© ${site.year} ${site.owner}, ${site.name}\nYou get this because you signed up at ${address}/letter\nUnsubscribe: ${leave}\n${advice}\n${site.postal}`,
  ].filter(Boolean).join("\n\n");
  return { subject: `${says.title}, plus today's quiz`, html, text };
}

/** The day in New York when something was published. */
const newYork = (moment: string) => new Date(moment).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/** The message with the link that puts someone on the list. */
export function writeConfirmation(site: Facts["site"], url: string): Mail {
  const say = "Someone, probably you, typed this address into the sign-up for the daily email. To get it, open the link and press the button on the page.", else_ = "If it was not you, do nothing. You are not on the list, and nothing else will come.";
  return {
    subject: `Confirm your daily email from ${site.name}`,
    html: frame(site, {
      title: "Confirm your email", preview: "Open the link, then press the button on the page.",
      top: `<h1 style="margin:26px 0 0;font-size:32px;line-height:1.1;color:#ffffff;${HEAD}">Confirm your email</h1>`,
      rows: part(`${paragraph(say)}${button(url, "Confirm my email address")}${paragraph(`The link works for a day. ${else_}`)}`),
      why: "This is a one-time message.",
    }),
    text: `${site.name}\n\n${say}\n\nConfirm your email address:\n${url}\n\nThe link works for a day. ${else_}\n\n© ${site.year} ${site.owner}\n${site.postal}`,
  };
}

/** The message with the link that deletes an address. It only goes to an address that Resend knows. */
export function writeGoodbye(site: Facts["site"], url: string): Mail {
  const say = "Someone, probably you, asked us to delete this address. To do it, open the link and press the button on the page.", else_ = "If it was not you, do nothing, and nothing changes.";
  return {
    subject: `Delete your address from ${site.name}`,
    html: frame(site, {
      title: "Delete your address", preview: "Open the link, then press the button on the page.",
      top: `<h1 style="margin:26px 0 0;font-size:32px;line-height:1.1;color:#ffffff;${HEAD}">Delete your address</h1>`,
      rows: part(`${paragraph(say)}${button(url, "Delete my email address")}${paragraph(`The link works for a day. ${else_}`)}`),
      why: "This is a one-time message.",
    }),
    text: `${site.name}\n\n${say}\n\nDelete your email address:\n${url}\n\nThe link works for a day. ${else_}\n\n© ${site.year} ${site.owner}\n${site.postal}`,
  };
}
