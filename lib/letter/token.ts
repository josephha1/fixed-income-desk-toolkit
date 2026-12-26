// The link in a confirmation email. It carries the address and a signature, so nothing has to be stored before someone confirms.
import { createHmac, timingSafeEqual } from "node:crypto";

const DAYS = 1; // a link works on the day it was sent and the next one, so for at least 24 hours
const today = (now: number) => Math.floor(now / 86_400_000);
const sign = (text: string, secret: string) => createHmac("sha256", secret).update(`letter:${text}`).digest("base64url");

/** Two texts are the same. It takes the same time wherever they differ, so nobody can guess a secret letter by letter. */
export function same(a: string, b: string) {
  const [x, y] = [a, b].map((text) => createHmac("sha256", "compare").update(text).digest());
  return timingSafeEqual(x, y);
}

export function makeToken(email: string, secret: string, now = Date.now()): string {
  const text = Buffer.from(JSON.stringify([email, today(now) + DAYS])).toString("base64url");
  return `${text}.${sign(text, secret)}`;
}

/** The address in the link, or null when the link is damaged, made up or too old. */
export function readToken(token: unknown, secret: string, now = Date.now()): string | null {
  if (typeof token !== "string" || token.length > 1000) return null;
  const [text, signature, more] = token.split(".");
  if (!text || !signature || more !== undefined || !same(signature, sign(text, secret))) return null;
  const [email, last] = JSON.parse(Buffer.from(text, "base64url").toString()) as [string, number];
  return today(now) <= last ? email : null;
}
