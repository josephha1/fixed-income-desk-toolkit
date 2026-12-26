"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import MotionButton from "./MotionButton";
import { formatDate } from "@/lib/format";
import { describeMove } from "@/lib/live";
import { animateWhileVisible, useMotion } from "@/lib/motion";
import { safeLink, SOURCES, topStories, type News, type NewsItem } from "@/lib/news";
import { useFigures } from "@/lib/useFigures";

const FIVE_MINUTES = 300_000;
const TURN = 7000; // how long each figure or headline stays
const HEADLINES = 5;
const KEY = "dock-size"; // the browser remembers the side and the size
type Saved = { side: "left" | "right"; small: boolean };

// Treasury yields are a daily close. These four are published on another schedule, so they say so.
const KINDS: Record<string, string> = {
  SOFR: "Daily rate, not live",
  "Corporate spread": "Monthly average, not live",
  "Recession odds": "Monthly estimate, not live",
  "5y5y forward": "From the daily close, not live",
};

/** Private browsing can block storage. Then the dock starts fresh on each visit. */
function readSaved(): Partial<Saved> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return saved && typeof saved === "object" ? saved : {};
  } catch { return {}; }
}
function save(state: Saved) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* not remembered */ }
}

/** Same pattern as components/NewsDesk.tsx. The address is relative, so the site also works from a subfolder. */
async function getHeadlines(signal: AbortSignal) {
  const response = await fetch("/api/news", { signal, cache: "no-store" });
  if (!response.ok) throw new Error(`News answered ${response.status}`);
  const news = (await response.json()) as News;
  const items = Array.isArray(news.items) ? news.items.filter((item) => safeLink(item.link)) : [];
  if (!items.length) throw new Error("News was not readable");
  // The server can answer with old headlines when it could not reach an office. Those are not live.
  const reached = (news.sources ?? []).filter((s) => s.ok && s.checked && Date.now() - Date.parse(s.checked) < 1_800_000).map((s) => s.id);
  return { items: topStories(items, HEADLINES), reached };
}
function newsDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }) : "No date given";
}

/** True while someone points at the dock with a mouse, holds it, or is on it with the keyboard.
    A phone keeps "hover" and focus after a tap, so those do not count there. */
function inUse(dock: HTMLElement, held: boolean) {
  return held || dock.querySelector(":focus-visible") != null || (matchMedia("(hover: hover)").matches && dock.matches(":hover"));
}

/** The words on screen that reach into a strip of the page, one box for each line. Parts of the page that are off screen are skipped. */
function wordsBetween(left: number, right: number) {
  const words: DOMRect[] = [], range = document.createRange();
  for (const part of document.querySelectorAll("main, footer")) {
    const walk = document.createTreeWalker(part, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) => {
      if (node instanceof Text) return node.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      const box = (node as Element).getBoundingClientRect();
      const away = box.bottom < 0 || box.top > innerHeight || (node as Element).classList.contains("field-live");
      return away ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
    });
    while (walk.nextNode()) {
      range.selectNodeContents(walk.currentNode);
      const lines = [...range.getClientRects()].filter((r) => r.right > left && r.left < right);
      if (lines.length && walk.currentNode.parentElement?.checkVisibility?.({ visibilityProperty: true }) !== false) words.push(...lines); // words still fading in count too
    }
  }
  return words;
}

/** A small floating object that takes turns showing market figures and the headlines to read first. */
export default function Dock({ snapshot }: { snapshot: NewsItem[] }) {
  const path = usePathname();
  const moving = useMotion();
  const figures = useFigures();
  const box = useRef<HTMLElement>(null);
  const [state, setState] = useState<Saved | null>(null); // null until the browser's memory has been read
  const [news, setNews] = useState(snapshot);
  const [reached, setReached] = useState<string[]>([]); // offices whose feed answered in the last half hour
  const [turn, setTurn] = useState(0);
  const offset = useRef({ x: 0, y: 0 }); // distance from the corner it is anchored to
  const lift = useRef(0); // how far it has moved up to keep clear of controls
  const tuck = useRef(0); // how far a coin has slid toward the edge of the screen when every spot is taken
  const stop = useRef(() => {});
  const look = useRef(() => {}); // looks for a free spot again
  const dragged = useRef(false);
  const held = useRef(false);

  useEffect(() => {
    // It starts as a coin, so it does not cover the page. It is only open when someone opened it.
    const saved = readSaved();
    setState({ side: saved.side === "left" ? "left" : "right", small: saved.small !== false });
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    let last = 0;
    const load = async () => {
      last = Date.now();
      try {
        const next = await getHeadlines(abort.signal);
        setNews(next.items); setReached(next.reached);
      }
      catch { if (!abort.signal.aborted) setReached([]); } // keep the headlines we have, and call them saved
    };
    const check = () => { if (document.visibilityState === "visible" && Date.now() - last >= FIVE_MINUTES) load(); };
    check();
    const timer = setInterval(check, 20_000);
    document.addEventListener("visibilitychange", check);
    return () => { abort.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, []);

  // Take turns, but never change under a pointer or keyboard focus, and never when motion is off.
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && box.current && !inUse(box.current, held.current)) setTurn((n) => n + 1);
    }, TURN);
    return () => clearInterval(timer);
  }, [moving]);

  /** Glides to its resting place, or jumps there when motion is off. */
  function settle() {
    stop.current();
    const dock = box.current;
    if (!dock) return;
    const o = offset.current, speed = { x: 0, y: 0 };
    const draw = () => { dock.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px)`; };
    if (!moving) { o.x = tuck.current; o.y = -lift.current; draw(); return; }
    stop.current = animateWhileVisible(dock, (dt) => {
      let left = 0;
      for (const [axis, goal] of [["x", tuck.current], ["y", -lift.current]] as const) {
        speed[axis] += ((goal - o[axis]) * 130 - speed[axis] * 17) * dt; // a soft spring
        o[axis] += speed[axis] * dt;
        left += Math.abs(goal - o[axis]) + Math.abs(speed[axis]) / 10;
      }
      if (left < 0.5) { o.x = tuck.current; o.y = -lift.current; stop.current(); }
      draw();
    });
  }

  /** When the page comes to rest, it looks for the lowest spot on its side with nothing underneath.
      The coin stays off words and controls. The open dock is larger, so it only avoids controls. */
  useEffect(() => {
    if (!state) return;
    let timer = 0;
    const dodge = () => {
      const dock = box.current;
      if (!dock || dragged.current || inUse(dock, held.current)) return;
      const here = dock.getBoundingClientRect(), { width, height } = here;
      const left = here.left - offset.current.x, top = here.top - offset.current.y;
      const taken = [...document.querySelectorAll<HTMLElement>("main :is(a, button, input, select, textarea, summary, iframe, .days-row .now, [tabindex], [role=slider]), footer :is(a, button)")]
        .filter((el) => !el.closest(".field-live"))
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width && r.bottom > 0 && r.top < innerHeight && r.right > left - 6 && r.left < left + width + 6);
      if (state.small) taken.push(...wordsBetween(left - 6, left + width + 6));
      let best = 0, least = Infinity;
      for (let up = 0; up <= innerHeight * 0.6 && top - up > 90; up += 12) {
        const under = taken.filter((r) => r.bottom > top - up - 6 && r.top < top - up + height + 6);
        // For the coin: how far it would have to slide sideways to be clear.
        const cost = state.small ? Math.max(0, ...under.map((r) => (state.side === "left" ? left + width - r.left : r.right - left) + 6)) : under.length;
        if (cost < least) { least = cost; best = up; }
        if (!cost) break;
      }
      // No free spot: the coin slides over the edge of the screen, as far as it must. At least 16 pixels keep showing.
      const aside = state.small ? Math.min(64, least) * (state.side === "left" ? -1 : 1) : 0;
      if (best !== lift.current || aside !== tuck.current) { lift.current = best; tuck.current = aside; settle(); }
    };
    const soon = () => { clearTimeout(timer); timer = window.setTimeout(dodge, 220); };
    look.current = soon;
    soon();
    const left = new AbortController(); // it never moves under a mouse, so it looks again when the mouse has left
    for (const event of ["pointerleave", "focusout"]) box.current?.addEventListener(event, soon, { signal: left.signal });
    addEventListener("scroll", soon, { passive: true });
    addEventListener("resize", soon);
    const grown = new ResizeObserver(soon); // tools change their length as you use them
    grown.observe(document.querySelector("main")!);
    return () => { clearTimeout(timer); left.abort(); removeEventListener("scroll", soon); removeEventListener("resize", soon); grown.disconnect(); };
  }, [state, path, moving]);
  useEffect(() => look.current(), [turn]); // charts move their words without a scroll, so it looks again at every turn
  useEffect(() => () => stop.current(), []);

  const before = useRef<{ box: DOMRect; side: string } | null>(null); // where it was when the last change began
  function change(next: Partial<Saved>) {
    before.current = { box: box.current!.getBoundingClientRect(), side: state!.side };
    const full = { ...state!, ...next };
    save(full);
    setState(full);
  }

  // After a change of side it is anchored to the other edge. Put it back where it was before the
  // browser paints, then let it glide over. It must be on screen, or the animation would not start.
  useLayoutEffect(() => {
    const dock = box.current, from = before.current;
    if (!dock || !from || !state) return;
    before.current = null;
    tuck.current = 0;
    if (state.side !== from.side) {
      const to = dock.getBoundingClientRect(), o = offset.current;
      o.x += state.side === "left" ? from.box.left - to.left : from.box.right - to.right;
      dock.style.transform = `translate(${o.x}px, ${o.y}px)`;
    } else {
      dock.querySelector<HTMLElement>(state.small ? ".coin" : ".dock-small")?.focus({ preventScroll: true });
    }
    settle();
  }, [state]);

  function grab(e: React.PointerEvent) {
    if (e.button) return;
    dragged.current = false;
    held.current = true;
    const dock = box.current!, start = { x: e.clientX, y: e.clientY }, from = { ...offset.current };
    const listen = new AbortController(), options = { signal: listen.signal };
    addEventListener("pointermove", (m) => {
      const dx = m.clientX - start.x, dy = m.clientY - start.y;
      if (!dragged.current && Math.hypot(dx, dy) < 7) return;
      dragged.current = true;
      stop.current();
      offset.current = { x: from.x + dx, y: from.y + dy };
      dock.style.transform = `translate(${offset.current.x}px, ${offset.current.y}px)`;
    }, options);
    const drop = () => {
      listen.abort();
      held.current = false;
      if (!dragged.current) return;
      const at = dock.getBoundingClientRect(), side = at.left + at.width / 2 < document.documentElement.clientWidth / 2 ? "left" : "right";
      if (side === state!.side) settle(); else change({ side });
      setTimeout(() => { dragged.current = false; }, 50); // after the click that ends a drag
    };
    addEventListener("pointerup", drop, options);
    addEventListener("pointercancel", drop, options);
  }

  if (!state) return null;
  // Even turns are figures, odd turns are headlines.
  const figure = figures[Math.floor(turn / 2) % figures.length];
  const story = turn % 2 && news.length ? news[Math.floor(turn / 2) % news.length] : null;
  const live = story != null && reached.includes(story.source);
  const source = SOURCES.find((s) => s.id === story?.source)?.name ?? story?.source;

  return (
    <aside className={`dock ${state.side}${state.small ? " small" : ""}`} ref={box} aria-label="Market figures and news"
      onPointerDown={grab} onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); } }}>
      {state.small ? (
        <button type="button" className="coin" aria-label={`${story ? `${live ? "Live" : "Saved"} news` : `${figure.name.split(" ")[0]} ${figure.value}`}. Open market figures and news`} onClick={() => change({ small: false })}>
          <Rim />
          <span key={turn} className="turn" aria-hidden="true">
            {story ? <>{live ? "Live" : "Saved"} <b>News</b></> : <>{figure.name.split(" ")[0]} <b>{figure.value}</b></>}
          </span>
        </button>
      ) : (
        <>
          <div key={turn} className="turn">
            {story ? (
              <a href={story.link} target="_blank" rel="noreferrer">
                <span className={live ? "kind live" : "kind"}>{live ? "Live news" : "Saved news, not live"}</span>
                <b className="headline">{story.title}</b>
                <small>{source}, {newsDate(story.date)}</small>
              </a>
            ) : (
              <Link href={figure.href}>
                <span className="kind">{KINDS[figure.name] ?? "Daily close, not live"}</span>
                <b className="figure">{figure.value}</b>
                <small>{figure.name}{figure.move != null && `, ${describeMove(figure.move)}`}<br />{formatDate(figure.date)}</small>
              </Link>
            )}
          </div>
          <div className="dock-tools">
            <button type="button" onClick={() => setTurn(turn + 1)}>Next</button>
            <MotionButton />
            <button type="button" onClick={() => change({ side: state.side === "left" ? "right" : "left" })}>Move {state.side === "left" ? "right" : "left"}</button>
            <button type="button" className="dock-small" onClick={() => change({ small: true })}>Shrink</button>
          </div>
        </>
      )}
    </aside>
  );
}

/** The milled edge of the coin: a wavy line that turns slowly. */
function Rim() {
  const points = Array.from({ length: 121 }, (_, i) => {
    const angle = (i / 120) * Math.PI * 2, r = 29 + 1.6 * Math.sin(20 * angle);
    return `${(32 + r * Math.cos(angle)).toFixed(1)} ${(32 + r * Math.sin(angle)).toFixed(1)}`;
  });
  return <svg className="rim" viewBox="0 0 64 64" aria-hidden="true"><path d={`M${points.join("L")}Z`} /></svg>;
}
