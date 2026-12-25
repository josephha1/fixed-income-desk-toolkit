import snapshot from "@/data/news.json";
import { loadNews, type News } from "@/lib/news";

export const dynamic = "force-dynamic"; // run on request, never at build time

const TEN_MINUTES = 600; // seconds

// The last good answer, kept in the server's memory. We do this by hand instead of using Next's
// revalidate because that serves the old copy first, which could be hours old after a quiet night.
let latest: News = snapshot;
let loading: Promise<void> | undefined;

async function refresh() {
  const news = await loadNews(latest);
  if (news.sources.some((s) => s.ok)) latest = news;
}

export async function GET() {
  const age = () => (Date.now() - Date.parse(latest.checked)) / 1000;
  if (age() >= TEN_MINUTES) {
    loading ??= refresh().finally(() => { loading = undefined; }); // visitors who arrive together share one check
    await loading;
  }
  if (age() >= TEN_MINUTES) {
    return Response.json({ error: "No feed answered" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  // A content network, such as Vercel's, may reuse the answer until the ten minutes are up.
  const left = Math.max(0, Math.floor(TEN_MINUTES - age()));
  return Response.json(latest, { headers: { "Cache-Control": `public, max-age=0, s-maxage=${left}` } });
}
