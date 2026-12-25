"use client";

import { useSyncExternalStore } from "react";
import { FIGURES, figuresFrom, SAVED, type Figure } from "./live";
import { readMarket, type Market } from "./market";

const FIFTEEN_MINUTES = 900_000, ONE_MINUTE = 60_000; // milliseconds

/**
 * saved: nobody has asked yet. checking: asking now. checked: our server answered, and `sources` says who answered it.
 * unreachable: our server did not answer, as when the site is only a folder of files. The last good numbers stay.
 */
export type LiveMarket = Market & { status: "saved" | "checking" | "checked" | "unreachable"; figures: Figure[] };

// One copy of the numbers and one request, shared by everything on the page.
const start: LiveMarket = { ...SAVED, status: "saved", figures: FIGURES };
let market = start;
let asked = 0;
let asking: Promise<void> | null = null;
const watchers = new Set<() => void>();

function tell(news: Partial<LiveMarket>) {
  market = { ...market, ...news };
  watchers.forEach((watcher) => watcher());
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** On a first visit an opening screen covers the page. New numbers wait for it, so nobody misses a digit rolling. */
async function opened() {
  if (!document.querySelector(".loader")) return;
  while (document.querySelector(".loader")) await pause(150);
  await pause(1300); // the title and the figures make their entrance first
}

async function ask(pressed: boolean) {
  asked = Date.now();
  tell({ status: "checking" });
  try {
    // The address is relative, so the site also works from a subfolder.
    const response = await fetch(new URL(pressed ? "api/market?now" : "api/market", document.baseURI), { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    const answer = response.ok ? readMarket(await response.json(), SAVED) : null;
    if (!answer) throw new Error("The market answer was not readable");
    await opened();
    // A content network may hand out an answer that is some minutes old. It never replaces newer numbers or a later check.
    const sources = answer.sources.map((s) => { const had = market.sources.find((m) => m.id === s.id)!; return had.ok && had.checked! > (s.checked ?? "") ? had : s; });
    if (answer.latest.date < market.latest.date || answer.sofr.date < market.sofr.date) return tell({ status: "checked", sources });
    const figures = figuresFrom(answer), same = JSON.stringify(figures) === JSON.stringify(market.figures);
    tell({ ...answer, sources, status: "checked", figures: same ? market.figures : figures }); // same numbers, same list: nothing is drawn again
  } catch { tell({ status: "unreachable" }); }
}

/** Asks for newer numbers now. Several calls at once share one request. */
export function checkMarket(pressed = true): Promise<void> {
  return asking ??= ask(pressed).finally(() => { asking = null; });
}

const visible = () => document.visibilityState === "visible";
const due = (wait: number) => { if (visible() && Date.now() - asked >= wait) void checkMarket(false); };
const comeBack = () => due(ONE_MINUTE);
let timer = 0;

function subscribe(watcher: () => void) {
  watchers.add(watcher);
  if (watchers.size === 1) {
    due(FIFTEEN_MINUTES); // the first time this is always true
    timer = window.setInterval(() => due(FIFTEEN_MINUTES), 20_000);
    document.addEventListener("visibilitychange", comeBack);
  }
  return () => {
    watchers.delete(watcher);
    if (watchers.size) return;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", comeBack);
  };
}

/** The market figures shown around the site. They start with the numbers saved in this build. */
export function useFigures(): Figure[] {
  return useSyncExternalStore(subscribe, () => market.figures, () => FIGURES);
}

/** The newest curve and the one before it, SOFR, the Fed's target range, and what is known about each source. */
export function useMarket(): LiveMarket {
  return useSyncExternalStore(subscribe, () => market, () => start);
}
