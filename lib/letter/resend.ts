// Everything we ask of Resend, the service that sends the email and keeps the list. https://resend.com/docs/api-reference
import { createHash } from "node:crypto";
import type { Settings } from "./settings.ts";

const API = "https://api.resend.com";
const LEFT = 2 * 60_000; // a call may run for one minute, so nobody is working on a draft older than two
const LIST = "Daily email"; // the name of our list in Resend, which calls a list a segment

export type Mail = { subject: string; html: string; text: string };
type Row = { id: string; name: string; status: string; created_at: string };
type Page<T> = { data: T[]; has_more?: boolean };

/** What Resend said when it refused. The name comes from https://resend.com/docs/api-reference/errors */
export class Refused extends Error {
  status: number; reason: string;
  constructor(status: number, reason: string, path: string) {
    super(`Resend answered ${status} ${reason} to ${path}`);
    this.status = status; this.reason = reason;
  }
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Resend is busy, or is still working on the same request. Waiting a moment helps. https://resend.com/docs/api-reference/errors */
const WAIT = ["rate_limit_exceeded", "resource_locked", "concurrent_idempotent_requests"];

async function ask<T>({ key, patient }: Settings, method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
  for (let turn = 1; ; turn++) {
    const response = await fetch(API + path, {
      method, cache: "no-store", signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "User-Agent": "daily-email/1.0", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const answer = await response.json().catch(() => ({}));
    if (response.ok) return answer as T;
    // Ten questions a second are allowed. The waits differ, so that two callers do not keep meeting
    if (WAIT.includes(answer.name) && turn < (patient ? 12 : 3)) { await pause(700 + Math.random() * 800); continue; }
    throw new Refused(response.status, String(answer.name ?? "unknown"), `${method} ${path.replace(/^\/contacts\/[^/?]+/, "/contacts/(address)")}`);
  }
}

/** Reads a list that comes in pages of 100, until `stop` is satisfied. */
async function readAll<T extends { id: string }>(settings: Settings, path: string, stop: (row: T) => boolean = () => false): Promise<T[]> {
  const rows: T[] = [];
  for (let after = ""; ;) {
    const page = await ask<Page<T>>(settings, "GET", `${path}?limit=100${after && `&after=${after}`}`);
    rows.push(...page.data);
    if (!page.has_more || !page.data.length || page.data.some(stop)) return rows;
    after = page.data[page.data.length - 1].id;
  }
}

const oldest = <T extends { id: string; created_at: string }>(rows: T[]): T | undefined =>
  [...rows].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id))[0];

/** The number of our list. The first person who confirms creates it. If two do so at once, everyone uses the older list. */
async function listId(settings: Settings, create: boolean): Promise<string | null> {
  const look = async () => oldest((await readAll<Row>(settings, "/segments")).filter((s) => s.name === LIST))?.id ?? null;
  const found = await look();
  if (found || !create) return found;
  const { id } = await ask<{ id: string }>(settings, "POST", "/segments", { name: LIST });
  return (await look()) ?? id;
}

const sender = (settings: Settings, name: string, { subject, html, text }: Mail) => ({ from: `${name.replace(/[^\w .&'-]/g, "")} <${settings.from}>`, reply_to: settings.replyTo, subject, html, text });

/** The mailbox behind an address. "me+news@…" and, at Gmail, "m.e@…" all arrive in the same one. */
function mailbox(address: string): string {
  const [name, host] = address.toLowerCase().split("@"), plain = name.split("+")[0];
  return `${/^(gmail|googlemail)\.com$/.test(host) ? plain.replaceAll(".", "") : plain}@${host}`;
}

/**
 * Sends one message to one address. Resend remembers the key for a day and never sends the same key twice, so pressing
 * the button again, or a stranger typing in your address in many spellings, brings one message a day at most.
 */
export async function sendOne(settings: Settings, name: string, to: string, mail: Mail, key: string) {
  const hidden = createHash("sha256").update(`${key}:${mailbox(to)}:${settings.secret}`).digest("hex");
  try {
    await ask(settings, "POST", "/emails", { ...sender(settings, name, mail), to: [to] }, { "Idempotency-Key": hidden });
  } catch (error) {
    if (!(error instanceof Refused && error.reason === "invalid_idempotent_request")) throw error; // this key was used today, so the message is already out
  }
}

/** Puts someone on the list. It also works for a person who was on it before and had left. */
export async function subscribe(settings: Settings, email: string) {
  const list = (await listId(settings, true))!, person = `/contacts/${encodeURIComponent(email)}`;
  try {
    await ask(settings, "PATCH", person, { unsubscribed: false });
  } catch (error) {
    if (!(error instanceof Refused && error.status === 404)) throw error;
    await ask(settings, "POST", "/contacts", { email, unsubscribed: false, segments: [{ id: list }] });
    return;
  }
  await ask(settings, "POST", `${person}/segments/${list}`);
}

/** Resend knows this address: it is on the list, or it was and left. */
export async function known(settings: Settings, email: string): Promise<boolean> {
  try {
    await ask(settings, "GET", `/contacts/${encodeURIComponent(email)}`);
    return true;
  } catch (error) {
    if (error instanceof Refused && error.status === 404) return false;
    throw error;
  }
}

/** Deletes someone from Resend for good. Doing it twice is fine. */
export async function forget(settings: Settings, email: string) {
  try {
    await ask(settings, "DELETE", `/contacts/${encodeURIComponent(email)}`);
  } catch (error) {
    if (!(error instanceof Refused && error.status === 404)) throw error;
  }
}

/**
 * Sends the email of one day to everyone on the list, once. The timer can start us twice, even at the same moment, so the
 * email is first saved as a draft with the day in its name. Only the call that saved the oldest draft sends it. If that call
 * died before it could, a later one finds the draft lying there and sends it.
 */
export async function sendToAll(settings: Settings, siteName: string, day: string, write: () => Promise<Mail>): Promise<"sent" | "sent before" | "another call is sending it" | "nobody yet"> {
  const name = `${LIST} ${day}`;
  const ofDay = async () => (await readAll<Row>(settings, "/broadcasts", (b) => b.name === name))
    .filter((b) => b.name === name);
  const handled = (rows: Row[]) => rows.some((b) => b.status !== "draft"); // sent, on its way, or stopped by the owner

  let drafts = await ofDay(), mine = "";
  if (handled(drafts)) return "sent before";
  if (!drafts.length) {
    const list = await listId(settings, false);
    const people = list ? await readAll<{ id: string; unsubscribed: boolean }>(settings, `/segments/${list}/contacts`, (p) => !p.unsubscribed) : [];
    if (!list || !people.some((p) => !p.unsubscribed)) return "nobody yet";
    mine = (await ask<{ id: string }>(settings, "POST", "/broadcasts", { ...sender(settings, siteName, await write()), segment_id: list, name })).id;
    drafts = await ofDay();
    if (handled(drafts)) return "sent before";
    if (!drafts.length) throw new Error("Resend did not show the draft that we saved");
  }
  const first = oldest(drafts)!;
  if (first.id !== mine && Date.now() - Date.parse(first.created_at) < LEFT) return "another call is sending it";
  await ask(settings, "POST", `/broadcasts/${first.id}/send`, {});
  return "sent";
}
