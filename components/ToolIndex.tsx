"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { IMAGES, type ImageName } from "@/lib/images";
import { animateWhileVisible, useMotion } from "@/lib/motion";

export type Tool = { href: string; name: string; image: ImageName; figure: string; note: string; picture: React.ReactNode };
type Point = { label: string; value: number };

const STEPS = 12; // short pieces between two maturities, so the line bends softly
const smooth = (f: number) => f * f * (3 - 2 * f);

/** The home page map. The Treasury curve runs down the page, turned on its side, and the tools sit along it. */
export default function ToolIndex({ tools, curve, date }: { tools: Tool[]; curve: Point[]; date: string }) {
  const river = useRef<HTMLDivElement>(null), moving = useMotion();
  const values = curve.map((p) => p.value), low = Math.min(...values), high = Math.max(...values);
  // Across: the yield. Down: the maturity, evenly spaced. Both 0 to 100. The line passes through every published yield.
  const across = (down: number) => {
    const place = (down / 100) * (curve.length - 1), i = Math.min(curve.length - 2, Math.floor(place));
    return ((values[i] + (values[i + 1] - values[i]) * smooth(place - i) - low) / (high - low || 1)) * 100;
  };
  const count = (curve.length - 1) * STEPS;
  const path = "M" + Array.from({ length: count + 1 }, (_, i) => { const down = (i / count) * 100; return `${across(down).toFixed(2)} ${down.toFixed(2)}`; }).join("L");

  // The line is drawn as far down as you have scrolled
  useEffect(() => {
    const el = river.current!, tip = el.querySelector<HTMLElement>(".tip")!, marks = [...el.querySelectorAll<HTMLElement>("[data-down]")];
    const words = [...el.querySelectorAll(".words")];
    let drawn = 0;
    const draw = (to: number) => {
      drawn = to;
      el.style.setProperty("--left", `${100 - to}%`);
      tip.style.transform = `translate(${(across(to) / 100) * el.clientWidth}px, ${(to / 100) * el.clientHeight}px)`;
      // The words sit in front of the line, so the round tip shrinks away while it passes behind them
      const box = el.getBoundingClientRect(), x = box.left + (across(to) / 100) * box.width, y = box.top + (to / 100) * box.height;
      tip.classList.toggle("under", words.some((w) => { const r = w.getBoundingClientRect(); return x > r.left - 28 && x < r.right + 28 && y > r.top - 28 && y < r.bottom + 28; }));
      for (const m of marks) m.classList.toggle("reached", Number(m.dataset.down) <= to + 0.1);
    };
    if (!moving) {
      draw(100);
      const resize = new ResizeObserver(() => draw(100));
      resize.observe(el);
      return () => resize.disconnect();
    }
    return animateWhileVisible(el, (dt) => {
      const box = el.getBoundingClientRect();
      const atEnd = scrollY + innerHeight > document.documentElement.scrollHeight - 40; // tall screens may never scroll past the last maturity
      const goal = atEnd ? 100 : Math.max(0, Math.min(100, ((innerHeight * 0.75 - box.top) / box.height) * 100));
      if (Math.abs(goal - drawn) > 0.02) draw(drawn + (goal - drawn) * (1 - Math.exp(-7 * dt)));
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the curve never changes while the page is open
  }, [moving]);

  const credits = [...new Set(tools.map((t) => IMAGES[t.image].credit))];
  return (
    <section className="pool" aria-labelledby="tools">
      <div className="pool-top">
        <h2 id="tools">Pick a tool along the curve</h2>
        <p>
          The lime line is the Treasury curve of {date}, turned on its side. It starts at the {curve[0].label} bill ({curve[0].value.toFixed(2)}%)
          and ends at the {curve[curve.length - 1].label} bond ({curve[curve.length - 1].value.toFixed(2)}%). Further right means a higher yield.
        </p>
      </div>
      <div className="river" ref={river}>
        <svg className="bed" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={path} /></svg>
        <svg className="flow" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={path} /></svg>
        {curve.map((p, i) => {
          const down = (i / (curve.length - 1)) * 100;
          return <span key={p.label} aria-hidden="true">
            <i className="stop" data-down={down} style={{ left: `${across(down)}%`, top: `${down}%` }} />
            <em className="rung" data-down={down} style={{ top: `${down}%` }}>{p.label}<br />{p.value.toFixed(2)}%</em>
          </span>;
        })}
        <i className="tip" aria-hidden="true" />
        <ol>
          {tools.map((t) => (
            <li key={t.href}>
              <Link href={t.href}>
                <span className="art">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <span className="photo"><img src={IMAGES[t.image].src} alt="" loading="lazy" /></span>
                  <span className="drop">{t.picture}</span>
                </span>
                <span className="words"><strong>{t.name}</strong><b>{t.figure}</b><span>{t.note}</span></span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
      <p className="photo-credits">Photos: {credits.join(". ")}. The small pictures use this site&apos;s saved data. The deal and the bonds are made up.</p>
    </section>
  );
}
