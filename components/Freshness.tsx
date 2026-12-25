"use client";

import { useEffect, useState } from "react";
import { formatDate } from "@/lib/format";
import { SOURCES } from "@/lib/market";
import { checkMarket, useMarket, type LiveMarket } from "@/lib/useFigures";

type About = "treasury" | "sofr";

// When the next number comes, from the publishers' own pages. Written as a rule, so it is also true on a weekend or a holiday.
// Treasury: home.treasury.gov, "Treasury Yield Curve Methodology". New York Fed: newyorkfed.org, "Secured Overnight Financing Rate Data".
const NEXT: Record<About, string> = {
  treasury: "The next close usually comes out by 6 PM New York time on the next trading day. Weekends and bond market holidays have none.",
  sofr: "The rate for a business day comes out at about 8 AM New York time on the next business day.",
};

/** Minutes and hours in words, for the time since a check. */
export function ago(iso: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000)), hours = Math.floor(minutes / 60);
  if (minutes < 1) return "just now";
  if (hours < 1) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
}

/** What we can honestly say about the age of the numbers. `now` is null until the page runs in a browser. */
export function describeCheck({ status, sources }: LiveMarket, about: About, now: number | null): string {
  const id = about === "treasury" ? "treasury" : "nyfed", source = sources.find((s) => s.id === id)!;
  if (now == null || status === "saved") return "Saved with this page.";
  if (source.ok && source.checked) return status === "unreachable" ? `Last checked ${ago(source.checked, now)}. The latest try failed.` : `Checked ${ago(source.checked, now)}.`;
  if (status === "checking") return "Checking for a newer one.";
  if (status === "unreachable") return "Saved with this page. It could not check for a newer one.";
  return `${source.checked ? `Last checked ${ago(source.checked, now)}. ` : ""}The ${SOURCES[id].name} did not answer just now.`;
}

/** The time, in steps of 20 seconds. null on the server, so that the first drawing is the same everywhere. */
export function useClock(): number | null {
  const [now, setNow] = useState<number | null>(null), { status } = useMarket();
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 20_000);
    return () => clearInterval(timer);
  }, [status]);
  return now;
}

/** A line for any page: the date of the numbers, when we last looked, who publishes them, and when the next ones come. */
export default function Freshness({ about = "treasury" }: { about?: About }) {
  const market = useMarket(), now = useClock();
  const [pressedOn, setPressedOn] = useState<string | null>(null); // the newest date at the moment of the click
  const date = about === "treasury" ? market.latest.date : market.sofr.date;
  const source = SOURCES[about === "treasury" ? "treasury" : "nyfed"], checking = market.status === "checking";
  const answered = pressedOn != null && market.status === "checked" && market.sources.some((s) => s.ok && SOURCES[s.id] === source);

  return (
    <div className="freshness">
      <p>
        <span role="status">
          <b>{about === "treasury" ? "Close of" : "SOFR for"} {formatDate(date)}.</b> {describeCheck(market, about, now)}
          {answered && (date > pressedOn ? " A newer one came in." : " Nothing newer yet.")}
        </span>
        <small>Source: <a href={source.home} target="_blank" rel="noreferrer">{source.name}</a>. {NEXT[about]}</small>
      </p>
      <button type="button" aria-disabled={checking} data-checking={checking || undefined}
        onClick={() => { if (!checking) { setPressedOn(date); void checkMarket(); } }}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="9.5" pathLength={1} /><path d="M12 6.8V12l3.4 2.2" /></svg>
        {checking ? "Checking" : "Check now"}
      </button>
    </div>
  );
}
