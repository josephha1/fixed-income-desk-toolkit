"use client";

const TURN = 650; // milliseconds, a little longer than the opening in app/styles/home.css

/** The line that opens a part. Another part may close above it at the same moment, so the page scrolls along and the line stays under the pointer. */
export default function OpenLine({ children }: { children: React.ReactNode }) {
  const hold = (e: React.MouseEvent<HTMLElement>) => {
    const line = e.currentTarget, top = line.getBoundingClientRect().top, end = performance.now() + TURN;
    const visitor = new AbortController(); // the visitor's own scrolling always wins
    for (const event of ["wheel", "touchstart", "keydown"]) addEventListener(event, () => visitor.abort(), { passive: true, signal: visitor.signal });
    const follow = () => {
      if (visitor.signal.aborted) return;
      const moved = line.getBoundingClientRect().top - top;
      if (Math.abs(moved) >= 1) scrollBy(0, moved);
      if (performance.now() < end) requestAnimationFrame(follow); else visitor.abort();
    };
    requestAnimationFrame(follow);
  };
  return <summary onClick={hold}>{children}</summary>;
}
