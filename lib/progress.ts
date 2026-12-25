import { useSyncExternalStore } from "react";

// What a visitor has finished, kept in their own browser. Nothing is sent anywhere.
// A mark is "day-1" for a finished lesson, or "day-1:2" for the second thing to try in it.
const KEY = "lessons", NOTHING: string[] = [];
let marks: string[] | null = null; // null until the browser's memory has been read
const listeners = new Set<() => void>();

function read() {
  if (marks) return marks;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    marks = Array.isArray(saved) ? saved.filter((mark) => typeof mark === "string") : NOTHING;
  } catch { marks = NOTHING; } // private browsing can block storage
  return marks;
}
function listen(tell: () => void) {
  const elsewhere = (e: StorageEvent) => { if (e.key === KEY) { marks = null; tell(); } }; // the site is open in another tab
  listeners.add(tell);
  addEventListener("storage", elsewhere);
  return () => { listeners.delete(tell); removeEventListener("storage", elsewhere); };
}

export const useMarks = () => useSyncExternalStore(listen, read, () => NOTHING);
export function toggle(mark: string) {
  const now = read();
  marks = now.includes(mark) ? now.filter((m) => m !== mark) : [...now, mark];
  try { localStorage.setItem(KEY, JSON.stringify(marks)); } catch { /* it lasts for this visit only */ }
  listeners.forEach((tell) => tell());
}
