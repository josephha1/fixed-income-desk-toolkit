"use client";

function toPage() {
  const main = document.querySelector("main");
  if (!main) return;
  main.tabIndex = -1; // so that it can take the focus
  main.focus();
}

/** The first stop for the Tab key: it jumps past the menu. It only shows while it has the focus. */
export default function SkipLink() {
  return <button type="button" className="skip" onClick={toPage}>Skip the menu</button>;
}
