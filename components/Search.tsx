"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { find, type Entry } from "@/lib/find";
import { everything, glossary } from "@/lib/search";
import { useFigures } from "@/lib/useFigures";

const EVENT = "opensearch";
/** Opens the search from anywhere. It runs inside the press, so a phone shows its keyboard. */
export const openSearch = () => { dispatchEvent(new Event(EVENT)); };

// What to show before anything is typed: four pages that ask for no knowledge, and the first three figures.
const START = ["/money", "/rates", "/brief", "/glossary"], FIGURES = 3;

const never = () => () => {};
const onMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

export function SearchButton({ onClick = openSearch }: { onClick?: () => void }) {
  const mac = useSyncExternalStore(never, onMac, () => false);
  return (
    <button type="button" className="search-open" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K /" onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg>
      <span>Search</span><kbd aria-hidden="true">{mac ? "⌘ K" : "Ctrl K"}</kbd>
    </button>
  );
}

/** A full sheet with one very large input. It finds pages, market figures and glossary words. */
export default function Search() {
  const box = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [used, setUsed] = useState(false); // the list is only made once someone opens the search
  const [words, setWords] = useState<Entry[]>([]);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(-1); // the line that Enter opens
  const path = usePathname();
  const figures = useFigures();
  const entries = useMemo(() => everything(figures, words), [figures, words]);
  const found = useMemo(() => find(query, entries), [query, entries]);
  const start = useMemo(() => [
    ...START.flatMap((href) => entries.find((e) => e.kind === "Page" && e.href === href) ?? []),
    ...entries.filter((e) => e.kind === "Figure").slice(0, FIGURES),
  ], [entries]);
  const asked = query.trim() !== "", lines = found.length ? found : start;
  const close = () => box.current?.close();

  useEffect(() => {
    const dialog = box.current!;
    const open = () => {
      document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach((other) => other.close());
      setUsed(true); setQuery(""); setAt(-1);
      void glossary().then(setWords, () => {}); // without it, pages and figures can still be found
      dialog.showModal();
      input.current!.focus({ preventScroll: true });
    };
    const key = (e: KeyboardEvent) => {
      const plain = !e.altKey && !e.shiftKey, control = e.ctrlKey || e.metaKey;
      const typing = e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]");
      if (!(plain && control && e.key.toLowerCase() === "k") && !(e.key === "/" && !e.altKey && !control && !typing)) return;
      e.preventDefault(); // Ctrl + K and "/" also belong to some browsers
      if (dialog.open) dialog.close(); else open();
    };
    addEventListener(EVENT, open);
    addEventListener("keydown", key);
    return () => { removeEventListener(EVENT, open); removeEventListener("keydown", key); };
  }, []);
  useLayoutEffect(close, [path]);

  function press(e: React.KeyboardEvent) {
    const move = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (move) {
      e.preventDefault();
      const next = at < 0 ? (move > 0 ? 0 : lines.length - 1) : (at + move + lines.length) % lines.length;
      setAt(next);
      document.getElementById(`find-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      document.getElementById(`find-${at}`)?.click();
    }
  }

  return (
    <dialog className="full search" ref={box} aria-label="Search">
      <div className="full-inside">
        <div className="search-top">
          <label htmlFor="search-input">What are you looking for?</label>
          <button type="button" className="full-close" onClick={close}>Close</button>
        </div>
        <div className="search-line">
          <input
            id="search-input" ref={input} type="text" inputMode="search" enterKeyHint="go" placeholder="Search"
            autoComplete="off" autoCorrect="off" spellCheck={false}
            role="combobox" aria-expanded aria-controls="search-list" aria-autocomplete="list" aria-activedescendant={at < 0 ? undefined : `find-${at}`}
            value={query} onChange={(e) => { setQuery(e.target.value); setAt(e.target.value.trim() ? 0 : -1); }} onKeyDown={press}
          />
        </div>
        <p className="search-note" role="status">
          {!asked ? "Good places to start" : found.length ? `${found.length} ${found.length === 1 ? "match" : "matches"}` : `Nothing here matches “${query.trim()}”. Try one of these.`}
        </p>
        <div className="search-list" id="search-list" role="listbox" aria-label="Matches"
          style={{ "--rows": Math.max(4, Math.ceil(lines.length / 2)) } as React.CSSProperties}>
          {used && lines.map((entry, i) => (
            <Link key={entry.kind + entry.name} id={`find-${i}`} role="option" aria-selected={i === at} tabIndex={-1} className="find" href={entry.href}
              style={{ "--i": i } as React.CSSProperties} onClick={close} onPointerMove={() => setAt(i)}>
              <span className="find-kind">{entry.kind}</span>
              <strong>{entry.name}</strong>
              {entry.value && <b>{entry.value}</b>}
              <span className="find-note">{entry.note}</span>
            </Link>
          ))}
        </div>
        <p className="search-keys">Arrow keys move, Enter opens, Escape closes.</p>
      </div>
    </dialog>
  );
}
