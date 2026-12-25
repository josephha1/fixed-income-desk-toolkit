"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import LoaderWeeks, { type Week } from "./LoaderWeeks";
import Logo from "./Logo";
import { startEngine } from "@/lib/engine";
import { formatDate } from "@/lib/format";
import { fly } from "@/lib/loaderFlight";
import { BEND, CANDLES, CURL, PRICE, RISE, SHOW } from "@/lib/loaderShow";
import { openSite } from "@/lib/motion";

// Seconds since the first picture
const OPEN = 2.3; // the screen opens
const LATEST = 4; // or this late, if Python is on its last stage. Nobody waits longer than this.
const STILL = 0.8; // with motion off there is nothing to watch, only the logo to read

// The real stages, in the same words as lib/engine.ts
const STAGES = ["Fetching the pricing models", "Starting Python in your browser", "Loading the bond math"];

/* Runs before the first picture, while React is still on its way: is this a later page of the visit, and may things
   move? It also lets a click close the screen, and gives up after six seconds if the rest never arrives. */
const EARLY = `(function (page) {
  var box = page.currentScript.parentNode, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var close = function () { box.hidden = true; delete box.dataset.state; };
  try { still = still || localStorage.getItem("motion") === "off"; } catch (blocked) {}
  try { if (sessionStorage.getItem("opened")) return close(); } catch (blocked) {}
  if (still) box.dataset.still = "";
  box.style.overflow = "scroll"; if (box.offsetWidth > box.clientWidth) box.dataset.bar = ""; box.style.overflow = "";
  box.dataset.state = "covered";
  box.onclick = close;
  box.giveUp = setTimeout(close, 6000);
})(document)`;

type Screen = HTMLDivElement & { giveUp?: ReturnType<typeof setTimeout> };

/** The browser was asked to save data, or the connection is slow. Python is a 6 MB download, so it then waits for a page that needs it. */
function savesData() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  return connection?.saveData === true || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType ?? "");
}

function remember() { try { sessionStorage.setItem("opened", "yes"); } catch { /* it will show again next time */ } }
const nextPicture = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

/** Someone cannot wait: if the candles are still trading, the rest plays in a blink. Returns the seconds that takes. */
function hurry(screen: Screen) {
  const parts = screen.querySelector(".loader-fly")!.getAnimations({ subtree: true });
  const left = SHOW * 1000 - Number(parts[0]?.currentTime ?? SHOW * 1000);
  if (left <= 0) return 0;
  for (const part of parts) part.updatePlaybackRate(Math.max(1, left / 160));
  return 0.16;
}

/** The opening screen. Two candles trade, settle into the letters J and H, and the logo flies into the header. */
export default function LoaderScreen({ weeks, until }: { weeks: Week[]; until: string }) {
  const [stage, setStage] = useState(-1);
  const [gone, setGone] = useState(false);
  const box = useRef<Screen>(null);
  const reached = useRef(-1); // the stage again, for the timers below

  // Later pages of a visit have no opening screen, so what is on screen stays put.
  useLayoutEffect(() => { if (box.current?.hidden) openSite({ plain: true }); }, []);

  useEffect(() => {
    const screen = box.current!;
    clearTimeout(screen.giveUp);
    screen.onclick = null;
    const report = (at: number) => { reached.current = at; setStage(at); };
    const engine = savesData() ? null : startEngine((text) => report(STAGES.indexOf(text)));
    if (screen.hidden) { engine?.catch(() => {}); remember(); setGone(true); return; }

    const still = screen.dataset.still != null;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (seconds: number, run: () => void) => { timers.push(setTimeout(run, Math.max(0, seconds * 1000))); };
    let active = true, opened = false, waiting = false, drawn: Promise<unknown> | undefined;
    // The page behind is drawn while the logo stands still, so that the opening itself is smooth.
    const drawPage = () => { screen.dataset.state = "ready"; return drawn ??= nextPicture(); };
    const leave = () => { openSite(); setGone(true); };

    async function open() {
      if (opened || !active) return;
      opened = true;
      remember();
      if (still) { leave(); return; }
      after(2.5, leave); // in case the browser stops drawing
      after(hurry(screen), () => { screen.dataset.whole = ""; });
      await drawPage();
      screen.dataset.state = "open";
      fly(screen);
      after(0.2, () => openSite()); // the page shows, so its title comes in
      await screen.querySelector(".loader-band")!.getAnimations()[0]?.finished.catch(() => {});
      leave();
    }

    // The clock starts with the first picture, not with this code, which may arrive later.
    const show = still ? undefined : screen.getAnimations({ subtree: true })[0];
    const painted = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? performance.now();
    const plan = () => {
      const passed = (show ? Number(show.currentTime) : performance.now() - painted) / 1000;
      if (still) { after(STILL - passed, open); return; }
      after(SHOW - passed, () => { if (!opened) void drawPage(); });
      after(OPEN - passed, () => {
        waiting = true;
        if (reached.current !== STAGES.length - 1) void open(); // else Python is nearly there
      });
      after(LATEST - passed, open);
    };
    void (show?.ready ?? Promise.resolve()).then(plan, plan);
    engine?.then(() => { report(STAGES.length); if (waiting) void open(); }, () => { if (waiting) void open(); });

    const key = (e: KeyboardEvent) => { if (e.key === "Escape") void open(); };
    screen.addEventListener("click", open);
    addEventListener("keydown", key);
    return () => {
      active = false;
      timers.forEach(clearTimeout);
      screen.removeEventListener("click", open);
      removeEventListener("keydown", key);
    };
  }, []);

  if (gone) return null;
  return (
    <div className="loader" ref={box} style={{ "--show": `${SHOW}s` } as React.CSSProperties} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: EARLY }} />
      <div className="loader-band" aria-hidden="true" />
      <div className="loader-sheet" aria-hidden="true">
        <LoaderWeeks weeks={weeks} />
        <p className="loader-note">10-year Treasury yield, one candle a week, {weeks.length} weeks to {formatDate(until)}</p>
      </div>
      <div className="loader-fly" aria-hidden="true">
        <div className="loader-mark">
          <div className="loader-parts">
            <i className="loader-price" style={PRICE} />
            <i className="loader-rise" style={RISE} />
            {CANDLES.map(({ name, whole, parts }) => (
              <div key={name} className={`loader-${name}`} style={whole}>
                {Object.entries(parts).map(([part, path]) => <i key={part} className={part} style={path} />)}
                {name === "j" && (
                  <div className="loader-hook">
                    <svg className="bend" viewBox="0 0 100 100" style={BEND}><path d="M46 69A17 17 0 0 1 27.2 85.9" /></svg>
                    <svg className="curl" viewBox="0 0 100 100" style={CURL}><path d="M29 86A17 17 0 0 1 12 69V66" /><circle cx="12" cy="66" r="9" /></svg>
                  </div>
                )}
              </div>
            ))}
          </div>
          <Logo size={400} />
        </div>
      </div>
      <p className="loader-name" aria-hidden="true"><b>Desk</b> <b>Toolkit</b></p>
      <p className="loader-stage" role="status">
        {STAGES.map((text, i) => <i key={text} className={i < stage ? "done" : i === stage ? "now" : ""} />)}
        <b>{stage < 0 ? "Loading the page" : STAGES[stage] ?? "Ready"}</b>
      </p>
      <button type="button">Skip</button>
    </div>
  );
}
