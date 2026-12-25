// Remembers which headlines this browser has shown, so the News page can mark what is new since the last visit.
const KEY = "news-seen";
const SAME_VISIT = 1_800_000; // coming back within half an hour is still the same visit

/** `before` holds the links shown in earlier visits, or null on a first visit. `last` is when the last one ended. */
export type Visit = { before: string[] | null; last: number | null };
type Saved = Visit & { at: number; links: string[] };
const FIRST: Visit = { before: null, last: null };

function read(): Saved | null {
  const text = localStorage.getItem(KEY) ?? "null"; // this throws when the browser blocks storage
  try {
    const saved = JSON.parse(text);
    if (Array.isArray(saved)) return { ...FIRST, at: 0, links: saved }; // an older version of the page saved only the links
    return Array.isArray(saved?.links) ? saved : null;
  } catch { return null; }
}

export function startVisit(): Visit {
  try {
    const saved = read();
    if (!saved) return FIRST;
    return Date.now() - saved.at < SAME_VISIT ? { before: saved.before, last: saved.last } : { before: saved.links, last: saved.at || null };
  } catch { return FIRST; }
}

/** Returns false when nothing could be saved, as in some private windows. */
export function saveVisit(visit: Visit, shown: string[]): boolean {
  const links = [...new Set([...shown, ...(visit.before ?? [])])].slice(0, 500);
  try { localStorage.setItem(KEY, JSON.stringify({ ...visit, at: Date.now(), links })); return true; } catch { return false; }
}
