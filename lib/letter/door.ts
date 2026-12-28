// What the routes for signing up and for being deleted do with a visitor's message.
import { isIPv6 } from "node:net";

export const answer = (status: number, error?: string) =>
  Response.json(error ? { error } : { ok: true }, { status, headers: { "Cache-Control": "no-store" } });

/** The form as an object, or null when it is not one, is far too long, or was sent from another website. */
export async function readForm(request: Request): Promise<Record<string, unknown> | null> {
  const from = request.headers.get("origin"), here = request.headers.get("host");
  if (from && (!URL.canParse(from) || new URL(from).host !== here)) return null; // a hidden frame sends "null", which is no address
  if (Number(request.headers.get("content-length") ?? 0) > 4000) return null;
  try {
    const form = JSON.parse((await request.text()).slice(0, 4000));
    return form && typeof form === "object" ? form : null;
  } catch { return null; }
}

const ADDRESS_RULE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/;

/** The email address in a form, written the same way every time, or null when it cannot be one. */
export function readAddress(typed: unknown): string | null {
  const email = String(typed ?? "").trim().toLowerCase();
  return email.length <= 254 && ADDRESS_RULE.test(email) ? email : null;
}

const TRIES = 5, WHILE = 10 * 60_000; // five tries in ten minutes, at each door

/** One home or phone owns a whole block of new internet addresses (IPv6), so those are counted by the block: the first four of eight groups. */
function household(ip: string): string {
  if (!isIPv6(ip) || ip.includes(".")) return ip;
  const [front, back = []] = ip.toLowerCase().split("::").map((half) => half.split(":").filter(Boolean)) as [string[], string[]?];
  const groups = [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back];
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":");
}

const tries = new Map<string, number[]>();

/** Someone at one internet address tries one door too often. The count lives in this server's memory and is never saved. */
export function tooMany(request: Request, door: "join" | "confirm" | "forget", now = Date.now()): boolean {
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  const who = `${door} ${household(ip)}`;
  for (const [key, times] of tries) if (now - times[times.length - 1] > WHILE) tries.delete(key);
  const recent = (tries.get(who) ?? []).filter((time) => now - time < WHILE);
  if (recent.length >= TRIES) return true;
  tries.set(who, [...recent, now]);
  return false;
}
