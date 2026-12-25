"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import Guilloche from "./Guilloche";
import MotionButton from "./MotionButton";
import { animateWhileVisible, useMotion } from "@/lib/motion";

const PAGES = [
  ["/rates", "Rates"],
  ["/news", "News"],
  ["/projections", "Projections"],
  ["/brief", "Brief"],
  ["/deal-lab", "Deal lab"],
  ["/time-machine", "Time machine"],
  ["/curve-lab", "Curve lab"],
  ["/credit", "Credit"],
  ["/bond-lab", "Bond lab"],
  ["/relative-value", "Relative value"],
  ["/trainer", "Trainer"],
];

export default function Nav() {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();
  const open = () => {
    menu.current?.showModal();
    menu.current?.querySelector<HTMLElement>(".menu-close")?.focus();
  };

  // The menu only exists on narrow screens, so a widened window closes it.
  useEffect(() => {
    const wide = matchMedia("(min-width: 1161px)");
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <header className="topbar">
      <div className="capsule">
        <Link href="/" className="mark">Desk Toolkit</Link>
        <WideLinks path={path} />
        <button type="button" className="menu-open" aria-haspopup="dialog" onClick={open}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="7" r="4" /><circle cx="17" cy="9" r="3" /><circle cx="10" cy="17" r="3.5" /></svg>
          Menu
        </button>
      </div>
      {/* A real dialog: the browser keeps focus inside, closes it on Escape and gives focus back to the button. */}
      <dialog className="menu" ref={menu} aria-label="All pages">
        <div className="menu-inside">
          <Guilloche petals={10} color="#b7e32e" />
          <div className="menu-top">
            <Link href="/" className="mark" onClick={close}>Desk Toolkit</Link>
            <button type="button" className="menu-close" onClick={close}>Close</button>
          </div>
          <nav aria-label="Pages">
            {PAGES.map(([href, name], i) => (
              <Link key={href} href={href} onClick={close} aria-current={path === href ? "page" : undefined}
                style={{ "--i": i } as React.CSSProperties}>{name}</Link>
            ))}
          </nav>
          <MotionButton />
        </div>
      </dialog>
    </header>
  );
}

/** The row of links on a wide screen. A lime marker runs to the link you point at, then back to the current page. */
function WideLinks({ path }: { path: string }) {
  const row = useRef<HTMLElement>(null);
  const rect = useRef<SVGRectElement>(null);
  const edges = useRef<{ left: number; right: number } | null>(null); // where the marker is now
  const stop = useRef(() => {});
  const moving = useMotion();

  function mark(link: HTMLElement | null) {
    stop.current();
    const links = [...row.current!.querySelectorAll("a")];
    links.forEach((a) => a.classList.toggle("marked", a === link));
    const draw = () => {
      const { left, right } = edges.current!;
      rect.current!.setAttribute("x", String(left));
      rect.current!.setAttribute("width", String(Math.max(0, right - left)));
    };
    const from = edges.current;
    if (!link && !from) return;
    // With nowhere to go, the marker shrinks away where it stands.
    const middle = link ? link.offsetLeft + link.offsetWidth / 2 : (from!.left + from!.right) / 2;
    const goal = link ? { left: link.offsetLeft, right: link.offsetLeft + link.offsetWidth } : { left: middle, right: middle };
    const now = (edges.current = from && from.right > from.left ? { ...from } : { left: middle, right: middle });
    if (!moving) { edges.current = goal; draw(); return; }
    // The edge in front moves faster than the edge behind, so the marker stretches on the way.
    const forward = goal.left + goal.right > now.left + now.right;
    stop.current = animateWhileVisible(row.current!, (dt) => {
      now.left += (goal.left - now.left) * (1 - Math.exp(-dt * (forward ? 9 : 22)));
      now.right += (goal.right - now.right) * (1 - Math.exp(-dt * (forward ? 22 : 9)));
      if (Math.abs(goal.left - now.left) + Math.abs(goal.right - now.right) < 0.4) { Object.assign(now, goal); stop.current(); }
      draw();
    });
  }
  const home = () => mark(row.current?.querySelector<HTMLElement>("[aria-current]") ?? null);

  useEffect(() => {
    home();
    // Fonts and window size change the width of the links.
    const watcher = new ResizeObserver(home);
    watcher.observe(row.current!);
    return () => { watcher.disconnect(); stop.current(); };
  }, [path, moving]);

  const aim = (e: React.SyntheticEvent) => {
    const link = (e.target as HTMLElement).closest("a");
    if (link) mark(link);
  };
  return (
    <nav ref={row} aria-label="Pages" onPointerOver={aim} onFocus={aim} onPointerLeave={home} onBlur={home}>
      <svg className="nav-marker" aria-hidden="true"><rect ref={rect} width="0" height="38" rx="19" /></svg>
      {PAGES.map(([href, name]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{name}</Link>
      ))}
    </nav>
  );
}
