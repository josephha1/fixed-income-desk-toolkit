"use client";

import Link from "next/link";
import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { TERM } from "@/lib/terms";

/**
 * A desk word with a quiet dotted underline. A tap, a click or Enter opens a small note with its meaning.
 * Example: <Term id="dv01">DV01</Term>. Use it in ordinary text, never inside a link, a button or a label.
 * The browser's own popover keeps one note open at a time, and closes it on Escape or a tap elsewhere.
 */
export default function Term({ id, children }: { id: string; children: React.ReactNode }) {
  const name = useId();
  const button = useRef<HTMLButtonElement>(null), note = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const word = TERM[id];

  // Below the word if there is room, else above it, and never off the side of the screen.
  const place = useCallback(() => {
    if (!button.current || !note.current) return;
    const at = button.current.getBoundingClientRect(), { offsetWidth: w, offsetHeight: h, style } = note.current;
    const middle = at.left + at.width / 2, wide = document.documentElement.clientWidth;
    const left = Math.max(12, Math.min(wide - w - 12, middle - w / 2));
    const above = at.bottom + h + 20 > innerHeight && at.top > h + 20;
    style.left = `${left}px`;
    style.top = `${above ? at.top - h - 10 : at.bottom + 10}px`;
    style.transformOrigin = `${middle - left}px ${above ? "100%" : "0"}`;
    note.current.dataset.placed = "";
  }, []);

  useLayoutEffect(() => {
    const box = note.current;
    if (!open || !box) return;
    place();
    addEventListener("scroll", place, { passive: true, capture: true });
    addEventListener("resize", place);
    return () => {
      removeEventListener("scroll", place, { capture: true });
      removeEventListener("resize", place);
      delete box.dataset.placed;
    };
  }, [open, place]);

  if (!word) return <>{children}</>;
  return (
    <>
      <button ref={button} type="button" className="term" popoverTarget={name}>{children}</button>
      <span ref={note} id={name} popover="auto" className="term-note" onToggle={(e) => setOpen(e.newState === "open")}>
        {open && (
          <>
            <b>{word.term}</b>
            <span>{word.short}</span>
            {word.value && <span className="term-value"><strong>{word.value}</strong> <small>{word.of}</small></span>}
            <Link href={`/glossary?word=${word.id}`} onClick={() => note.current?.hidePopover()}>Open in the glossary</Link>
          </>
        )}
      </span>
    </>
  );
}
