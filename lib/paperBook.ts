import { useSyncExternalStore } from "react";
import { LINES, type View } from "./paper";
import { isDay } from "./share";

// The trades a visitor has put on, kept in their own browser. Nothing is sent anywhere.
/** `from` is the close it was put on at. `to` is the close it was taken off at, and is missing while the trade is open. */
export type BookTrade = { id: number; line: string; view: View; size: number; from: string; to?: string };
export const SIZE = { min: 100, max: 25_000, step: 100 }; // dollars for each basis point
export const MOST = 12; // trades in a book

const KEY = "book", NOTHING: BookTrade[] = [];
let trades: BookTrade[] | null = null; // null until the browser's memory has been read
const listeners = new Set<() => void>();

/** The browser's memory can hold anything, such as a trade from an older version of the site. */
export function isTrade(t: any): t is BookTrade {
  return LINES.some((line) => line.id === t?.line) && (t.view === "up" || t.view === "down") && Number.isFinite(t.id)
    && t.size >= SIZE.min && t.size <= SIZE.max && isDay(String(t.from)) && (t.to === undefined || (isDay(String(t.to)) && t.to >= t.from));
}

function read() {
  if (trades) return trades;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    trades = Array.isArray(saved) ? saved.filter(isTrade).slice(0, MOST) : NOTHING;
  } catch { trades = NOTHING; } // private browsing can block storage
  return trades;
}
function listen(tell: () => void) {
  const elsewhere = (e: StorageEvent) => { if (e.key === KEY) { trades = null; tell(); } }; // the site is open in another tab
  listeners.add(tell);
  addEventListener("storage", elsewhere);
  return () => { listeners.delete(tell); removeEventListener("storage", elsewhere); };
}

export const useBook = () => useSyncExternalStore(listen, read, () => NOTHING);

/** Does nothing when the book is full, so an older trade is never lost. */
export function putOn(trade: Omit<BookTrade, "id" | "to">) {
  const book = read(), id = Math.max(Date.now(), ...book.map((t) => t.id + 1)); // the time, unless a trade already has it
  if (book.length < MOST) keep([{ ...trade, id }, ...book]);
}
export const takeOff = (id: number, to: string) => keep(read().map((t) => (t.id === id ? { ...t, to } : t)));
export const remove = (id: number) => keep(read().filter((t) => t.id !== id));

function keep(next: BookTrade[]) {
  trades = next;
  try { localStorage.setItem(KEY, JSON.stringify(trades)); } catch { /* it lasts for this visit only */ }
  listeners.forEach((tell) => tell());
}
