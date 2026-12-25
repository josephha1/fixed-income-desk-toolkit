import saved from "@/data/live.json";
import { loadMarket, type Market } from "@/lib/market";

export const dynamic = "force-dynamic"; // run on request, never at build time

const FIFTEEN_MINUTES = 900, ONE_MINUTE = 60; // seconds

// The last good numbers, kept in the server's memory. They start as the ones saved with the site.
let latest = saved.market as Market;
let asked = 0;
let loading: Promise<void> | undefined;

async function refresh() {
  latest = await loadMarket(latest); // never fails: a source that does not answer keeps its last good numbers
  asked = Date.now();
}

export async function GET(request: Request) {
  const age = () => (Date.now() - asked) / 1000;
  // The "Check now" button and a source that failed may ask again sooner, but never more than once a minute.
  const pressed = new URL(request.url).searchParams.has("now");
  const wait = () => (pressed || latest.sources.some((s) => !s.ok) ? ONE_MINUTE : FIFTEEN_MINUTES);
  if (age() >= wait()) {
    loading ??= refresh().finally(() => { loading = undefined; }); // visitors who arrive together share one check
    await loading;
  }
  // A content network, such as Vercel's, may reuse the answer until the next check is due.
  const left = Math.max(0, Math.floor(wait() - age()));
  return Response.json(latest, { headers: { "Cache-Control": pressed ? "no-store" : `public, max-age=0, s-maxage=${left}` } });
}
