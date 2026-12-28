// The links in the messages we send to one address: one to get on the list and one to be deleted from it. A link carries the
// address and a signature, so nothing has to be stored before someone presses the button behind it.
import { createHmac, timingSafeEqual } from "node:crypto";

const DAYS = 1; // a link works on the day it was sent and the next one, so for at least 24 hours
const today = (now: number) => Math.floor(now / 86_400_000);
/** What a link is for. It is part of the signature, so a link to sign up can never delete anyone, and the other way round. */
export type Use = "letter" | "forget";
const sign = (text: string, secret: string, use: Use) => createHmac("sha256", secret).update(`${use}:${text}`).digest("base64url");

/** Two texts are the same. It takes the same time wherever they differ, so nobody can guess a secret letter by letter. */
export function same(a: string, b: string) {
  const [x, y] = [a, b].map((text) => createHmac("sha256", "compare").update(text).digest());
  return timingSafeEqual(x, y);
}

export function makeToken(email: string, secret: string, now = Date.now(), use: Use = "letter"): string {
  const text = Buffer.from(JSON.stringify([email, today(now) + DAYS])).toString("base64url");
  return `${text}.${sign(text, secret, use)}`;
}

/** The address in the link, or null when the link is damaged, made up or too old. */
export function readToken(token: unknown, secret: string, now = Date.now(), use: Use = "letter"): string | null {
  if (typeof token !== "string" || token.length > 1000) return null;
  const [text, signature, more] = token.split(".");
  if (!text || !signature || more !== undefined || !same(signature, sign(text, secret, use))) return null;
  const [email, last] = JSON.parse(Buffer.from(text, "base64url").toString()) as [string, number];
  return today(now) <= last ? email : null;
}
