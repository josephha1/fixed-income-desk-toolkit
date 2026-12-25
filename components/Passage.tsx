"use client";

import { usePathname } from "next/navigation";
import { use, useEffect, useLayoutEffect } from "react";
import Logo from "./Logo";
import { useMotion } from "@/lib/motion";
import { isWithin, PAGES } from "@/lib/pages";

// The way from one page to the next. A mark on <html> says how far it is, and app/styles/shell.css draws it:
//   cover    a deep green sheet sweeps up over the old page
//   covered  the same without the sweep, because the menu or the search already hides the page
//   lift     the new page is there. The sheet rises until its curved edge lies on the edge of the title pool.
//            Both have the same green, so the sheet turns into the pool while the title settles on it
//   late     a slow page. The sheet has left, the old page works as before, and only the small logo moves
const COVER = 200, LIFT = 360; // milliseconds
const PATIENCE = 1500; // the old page is never hidden for longer than this
const GIVE_UP = 10_000; // and the small logo never moves for longer than this

let covering: Promise<void> | null = null; // done when the sheet hides the old page
let shown = ""; // the page on screen
let headerTop = 0; // where the header was when the change began
let timer = 0;

const header = () => document.querySelector("header")!.getBoundingClientRect().top;
function mark(phase: "cover" | "covered" | "lift" | "late", ms: number, next: () => void) {
  clearTimeout(timer);
  document.documentElement.dataset.passage = phase;
  timer = window.setTimeout(next, ms);
}
function clear() {
  clearTimeout(timer);
  delete document.documentElement.dataset.passage;
}
const late = () => mark("late", GIVE_UP, clear);
const leave = () => mark("late", LIFT, clear); // nothing to wait for any more, so the sheet only finishes its way out

/** Next.js has started to load another page. */
function start(url: string, type: string) {
  const { pathname } = new URL(url, location.href), phase = document.documentElement.dataset.passage;
  // The way leads to the page that is on screen, or to a part of it. If the sheet was on its way to another page, it leaves.
  if (pathname === shown) { if (phase) leave(); return; }
  // Back and forward have no sheet: the page you know returns at once, at the place where you left it.
  if (type === "traverse" || phase?.startsWith("cover") || (pathname !== "/" && !PAGES.some((p) => isWithin(p, pathname)))) return;
  const hidden = [...document.querySelectorAll("dialog.full")].some((d) => d.getClientRects().length > 0);
  headerTop = header();
  covering = new Promise((done) => { setTimeout(() => { covering = null; done(); }, hidden ? 0 : COVER); });
  mark(hidden ? "covered" : "cover", PATIENCE, late);
}

/** The new page is in place. */
function arrive() {
  const phase = document.documentElement.dataset.passage;
  if (phase === "late") { leave(); return; }
  if (!phase?.startsWith("cover")) { clear(); return; }
  const { style } = document.documentElement, pool = document.querySelector("main > .hero:first-child");
  const edge = pool?.getBoundingClientRect().bottom ?? 0;
  style.setProperty("--pool", `${edge}px`);
  // The title starts together with the sheet, not a moment later when the browser reports that it is on screen.
  if (edge > 0) pool!.querySelectorAll<HTMLElement>("[data-reveal=wait]").forEach((part) => { part.dataset.reveal = "go"; });
  style.setProperty("--drop", `${headerTop - header()}px`); // the new page starts at its top, so the ribbon rolls back in
  mark("lift", LIFT, clear);
}

/** Goes around the page. It holds the new page back until the sheet hides the old one, so nobody sees the switch. */
export function Arrival({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  useLayoutEffect(() => {
    if (shown && shown !== path) arrive();
    shown = path;
  }, [path]);
  // The wait comes after the page, so React already prepares the page while the sheet is on its way.
  return <>{children}<Wait path={path} /></>;
}
function Wait({ path }: { path: string }) {
  if (covering && path !== shown) use(covering);
  return null;
}

/** The sheet itself. */
export default function Passage() {
  const moving = useMotion();
  useEffect(() => {
    if (!moving || matchMedia("(prefers-reduced-motion: reduce)").matches) return; // app/globals.css stops all animations for that setting
    const begin = (e: Event) => {
      const { url, type } = (e as CustomEvent<{ url: string; type: string }>).detail;
      start(url, type);
    };
    addEventListener("passage", begin); // sent by instrumentation-client.ts
    return () => { removeEventListener("passage", begin); clear(); };
  }, [moving]);
  return (
    <>
      <div className="passage" aria-hidden="true" />
      <div className="passage-logo" aria-hidden="true"><Logo size={120} /></div>
    </>
  );
}
