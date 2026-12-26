// Everything we ask of Resend, the service that sends the email and keeps the list. https://resend.com/docs/api-reference
import { createHash } from "node:crypto";
import type { Settings } from "./settings.ts";

const API = "https://api.resend.com";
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

async function ask<T>({ key }: Settings, method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
  for (let turn = 1; ; turn++) {
    const response = await fetch(API + path, {
      method, cache: "no-store", signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "User-Agent": "daily-email/1.0", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const answer = await response.json().catch(() => ({}));
    if (response.ok) return answer as T;
    // Ten questions a second are allowed. More than that have to wait a moment.
    if (answer.name === "rate_limit_exceeded" && turn < 3) { await pause(1100); continue; }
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

/** The number of our list. The first person who confirms creates it. */
async function listId(settings: Settings, create: boolean): Promise<string | null> {
  const found = (await readAll<{ id: string; name: string }>(settings, "/segments", (s) => s.name === LIST)).find((s) => s.name === LIST);
  if (found || !create) return found?.id ?? null;
  return (await ask<{ id: string }>(settings, "POST", "/segments", { name: LIST })).id;
}

const sender = (settings: Settings, name: string, { subject, html, text }: Mail) => ({ from: `${name.replace(/[^\w .&'-]/g, "")} <${settings.from}>`, reply_to: settings.replyTo, subject, html, text });

/**
 * Sends one message to one address. Resend remembers the key for a day and never sends the same key twice, so pressing
 * the button again, or a stranger typing in your address again and again, brings one message a day at most.
 */
export async function sendOne(settings: Settings, name: string, to: string, mail: Mail, key: string) {
  const hidden = createHash("sha256").update(`${key}:${to}:${settings.secret}`).digest("hex");
  try {
    await ask(settings, "POST", "/emails", { ...sender(settings, name, mail), to: [to] }, { "Idempotency-Key": hidden });
  } catch (error) {
    if (!(error instanceof Refused && error.status === 409)) throw error; // 409: this key was used today, so the message is already out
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
  await ask(settings, "POST", `${person}/segments/${list}`).catch((error) => {
    if (!(error instanceof Refused && error.status === 409)) throw error; // already on it
  });
}

/**
 * Sends the email of one day to everyone on the list, once. The timer can start us twice, even at the same moment, so the
 * email is first saved as a draft with the day in its name. Everyone who looks then agrees on the oldest draft, and a draft
 * can be sent only once.
 */
export async function sendToAll(settings: Settings, siteName: string, day: string, write: () => Promise<Mail>): Promise<"sent" | "sent before" | "nobody yet"> {
  const name = `${LIST} ${day}`;
  const ofDay = async () => (await readAll<Row>(settings, "/broadcasts", (b) => b.name === name))
    .filter((b) => b.name === name).sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  const handled = (rows: Row[]) => rows.some((b) => b.status !== "draft"); // sent, on its way, or stopped by the owner

  let drafts = await ofDay();
  if (handled(drafts)) return "sent before";
  if (!drafts.length) {
    const list = await listId(settings, false);
    const people = list ? await readAll<{ id: string; unsubscribed: boolean }>(settings, `/segments/${list}/contacts`, (p) => !p.unsubscribed) : [];
    if (!list || !people.some((p) => !p.unsubscribed)) return "nobody yet";
    await ask(settings, "POST", "/broadcasts", { ...sender(settings, siteName, await write()), segment_id: list, name });
    drafts = await ofDay();
    if (handled(drafts)) return "sent before";
    if (!drafts.length) throw new Error("Resend did not show the draft that we saved");
  }
  await ask(settings, "POST", `/broadcasts/${drafts[0].id}/send`, {});
  return "sent";
}
