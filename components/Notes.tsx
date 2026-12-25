"use client";

import { useEffect, useState } from "react";

/** Room to write an answer. It stays in this browser and is not sent anywhere. */
export default function Notes({ lesson }: { lesson: string }) {
  const key = `notes-${lesson}`, [text, setText] = useState("");
  useEffect(() => { try { setText(localStorage.getItem(key) ?? ""); } catch { /* start with an empty page */ } }, [key]);
  function write(next: string) {
    setText(next);
    try { localStorage.setItem(key, next); } catch { /* it lasts for this visit only */ }
  }
  return (
    <label className="notes">
      <span>Your answer. It stays in this browser, and nobody else sees it.</span>
      <textarea rows={5} value={text} onChange={(e) => write(e.target.value)} />
    </label>
  );
}
