// What both sign-up routes do with a visitor's message.

export const answer = (status: number, error?: string) =>
  Response.json(error ? { error } : { ok: true }, { status, headers: { "Cache-Control": "no-store" } });

/** The form as an object, or null when it is not one, is far too long, or was sent from another website. */
export async function readForm(request: Request): Promise<Record<string, unknown> | null> {
  const from = request.headers.get("origin"), here = request.headers.get("host");
  if (from && URL.canParse(from) && new URL(from).host !== here) return null;
  if (Number(request.headers.get("content-length") ?? 0) > 4000) return null;
  try {
    const form = JSON.parse((await request.text()).slice(0, 4000));
    return form && typeof form === "object" ? form : null;
  } catch { return null; }
}

const TRIES = 5, WHILE = 10 * 60_000; // five tries in ten minutes
const tries = new Map<string, number[]>();

/** Someone at one internet address tries too often. The count lives in this server's memory for ten minutes and is never saved. */
export function tooMany(request: Request, now = Date.now()): boolean {
  const who = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "";
  for (const [key, times] of tries) if (now - times[times.length - 1] > WHILE) tries.delete(key);
  const recent = (tries.get(who) ?? []).filter((time) => now - time < WHILE);
  if (recent.length >= TRIES) return true;
  tries.set(who, [...recent, now]);
  return false;
}
