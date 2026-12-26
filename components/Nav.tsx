"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Logo from "./Logo";
import MotionButton from "./MotionButton";
import { Ring } from "./RingLink";
import { SearchButton } from "./Search";
import { GROUPS, PICTURES } from "@/lib/groups";
import { IMAGES, type ImageName } from "@/lib/images";
import { isWithin, type Group } from "@/lib/pages";
import { SITE } from "@/lib/site";

// How long the mouse has to rest, in milliseconds, before a panel opens, changes into the next one, or closes.
// So a mouse that only passes by, or cuts a corner on its way into the panel, changes nothing.
const OPEN = 90, CHANGE = 160, CLOSE = 380;
const PANELS = GROUPS.filter((g) => g.name !== "Read"); // News and Morning brief have links of their own
const WIDE = "(min-width: 1000px)"; // the same width as in app/styles/shell.css

/** A click with one of these keys opens a new tab, so this page stays as it is. */
const staysHere = (e: React.MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
const order = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** The bar at the top of every page. It has room at the top of a page and shrinks when you scroll. */
export default function Nav() {
  const path = usePathname();
  const bar = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Group | null>(null);
  const [small, setSmall] = useState(false);
  const timer = useRef(0);
  const pressed = useRef(false); // someone pressed the button of the open panel, so the next press closes it

  const show = (group: Group | null, press = false) => { clearTimeout(timer.current); pressed.current = press; setOpen(group); };
  const later = (group: Group | null, wait: number) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => show(group), wait); };
  const current = (href: string) => (path === href ? "page" : undefined);
  const leave = (e: React.MouseEvent) => { if (!staysHere(e)) { show(null); menu.current?.close(); } };

  /** The mouse moved onto another part of the bar or the panel. */
  function point(e: React.PointerEvent) {
    if (e.pointerType === "touch") return;
    const group = ((e.target as Element).closest<HTMLElement>("[data-group]")?.dataset.group ?? null) as Group | null;
    if (group === open) clearTimeout(timer.current);
    else later(group, !group ? CLOSE : open ? CHANGE : OPEN);
  }

  useEffect(() => {
    // The two limits differ, so the bar does not flutter when you stop exactly on one of them.
    const look = () => setSmall((was) => scrollY > (was ? 64 : 96));
    look();
    addEventListener("scroll", look, { passive: true });
    const wide = matchMedia(WIDE), change = () => { show(null); menu.current?.close(); };
    wide.addEventListener("change", change);
    return () => { removeEventListener("scroll", look); wide.removeEventListener("change", change); clearTimeout(timer.current); };
  }, []);

  // While a panel is open, Escape or a press on the page closes it.
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (bar.current!.contains(document.activeElement)) bar.current!.querySelector<HTMLElement>("[aria-expanded=true]")?.focus();
      show(null);
    };
    // The bar itself lets the mouse through, so a press "on the bar" is a tap on the shade behind the panel
    const away = (e: PointerEvent) => { if (e.target === bar.current || !bar.current!.contains(e.target as Node)) show(null); };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", away);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", away); };
  }, [open]);

  return (
    <header className={`topbar${small ? " small" : ""}${open ? " open" : ""}`} ref={bar}
      onPointerOver={point} onPointerLeave={(e) => { if (e.pointerType !== "touch") later(null, CLOSE); }}>
      <div className="grounds" aria-hidden="true"><span className="strip" /><span className="ground" /></div>
      <Link href="/" className="mark" aria-current={current("/")} onClick={leave}><Logo size={30} /><span>{SITE.siteName}</span></Link>

      <nav aria-label="Main">
        <ul>
          <li><Link href="/news" aria-current={current("/news")} onClick={leave}>News</Link></li>
          {PANELS.map((group) => {
            const shown = open === group.name;
            return (
              <li key={group.name} data-group={group.name}
                onBlur={(e) => { if (shown && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) later(null, CHANGE); }}>
                <button type="button" aria-expanded={shown} aria-controls={`panel-${group.name}`}
                  aria-current={group.pages.some((p) => isWithin(p, path)) || undefined}
                  onClick={() => show(shown && pressed.current ? null : group.name, true)}>
                  {group.name}<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.5L6 6L10.5 1.5" /></svg>
                </button>
                <Panel group={group} open={shown} path={path} leave={leave} />
              </li>
            );
          })}
          <li><Link href="/brief" aria-current={current("/brief")} onClick={leave}>Morning brief</Link></li>
          <li><Link href="/letter" aria-current={current("/letter")} onClick={leave}>Daily email</Link></li>
        </ul>
      </nav>
      <SearchButton />

      {/* Narrow screens: one button and one sheet with every page. The browser keeps the focus inside the
          dialog, closes it on Escape and gives the focus back to the button. */}
      <button type="button" className="menu-open" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4V20M12 2V22M19 6V18" /><path d="M5 9V15M12 6V16M19 10V14" /></svg>Menu
      </button>
      <dialog className="full menu" ref={menu} aria-label="All pages">
        <div className="full-inside">
          <div className="full-top">
            <Link href="/" className="mark" onClick={leave}><Logo size={30} /><span>{SITE.siteName}</span></Link>
            <button type="button" className="full-close" onClick={() => menu.current?.close()}>Close</button>
          </div>
          <nav aria-label="All pages">
            {GROUPS.map((group, g) => (
              <section key={group.name} style={order(g)}>
                <h2>{group.name}</h2>
                <ul>
                  {group.pages.map((page) => (
                    <li key={page.href}><Link href={page.href} aria-current={current(page.href)} onClick={leave}>{page.name}</Link></li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
          <div className="menu-end"><SearchButton /><MotionButton /></div>
        </div>
      </dialog>
    </header>
  );
}

type PanelProps = { group: (typeof GROUPS)[number]; open: boolean; path: string; leave: (e: React.MouseEvent) => void };

/** The pages of one group, set large, beside a picture for the page you point at. */
function Panel({ group, open, path, leave }: PanelProps) {
  const [at, setAt] = useState<string | null>(null); // the page someone points at
  const used = useRef(false); // no picture is loaded before the first look
  used.current ||= open;
  const here = group.pages.find((p) => isWithin(p, path)) ?? group.pages[0];

  useEffect(() => {
    if (open) group.pages.forEach((p) => { new Image().src = IMAGES[PICTURES[p.href]].src; });
  }, [open]);

  return (
    <div className={`panel-drop${open ? " shown" : ""}`} id={`panel-${group.name}`}>
      <div className="panel-pages">
        <p>{group.line}</p>
        <ul>
          {group.pages.map((page, i) => (
            <li key={page.href} style={order(i)}>
              <Link href={page.href} aria-current={path === page.href ? "page" : undefined} onClick={leave}
                onPointerEnter={() => setAt(page.href)} onFocus={() => setAt(page.href)}>
                <strong>{page.name}</strong><span>{page.about}</span><Ring size={44} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {used.current && <Picture name={PICTURES[at ?? here.href]} />}
    </div>
  );
}

/** One picture at a time. The next one slides over the last from the left, with a lime edge in front. */
function Picture({ name }: { name: ImageName }) {
  const [stack, setStack] = useState([{ id: 0, name }]);
  const top = stack[stack.length - 1];
  if (top.name !== name) setStack([top, { id: top.id + 1, name }]);
  return (
    <div className="panel-picture" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {stack.map((layer) => <span key={layer.id}><img src={IMAGES[layer.name].src} alt="" /></span>)}
    </div>
  );
}
