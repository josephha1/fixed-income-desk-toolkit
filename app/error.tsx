"use client";

/** Shown in place of a page that stopped because of a mistake in its code. The menu and the other pages still work. */
export default function PageError({ reset }: { reset: () => void }) {
  return (
    <section className="lost" role="alert">
      <h1>This page stopped working.</h1>
      <p>That is a mistake in the site, not something you did. Try the page again, or choose another one from the menu.</p>
      <button type="button" className="btn primary" onClick={reset}>Try again</button>
    </section>
  );
}
