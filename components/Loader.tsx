"use client";

import { useEffect, useState } from "react";
import Guilloche from "./Guilloche";
import { startEngine } from "@/lib/engine";

const LONGEST = 9000; // never keep anyone waiting longer than this

// Private browsing can block storage. The site should still open.
function seen() { try { return sessionStorage.getItem("opened") != null; } catch { return false; } }
function remember() { try { sessionStorage.setItem("opened", "yes"); } catch { /* it will show again next time */ } }

/** Opening screen. It warms up Python once per visit, so every tool is ready afterwards. */
export default function Loader() {
  const [stage, setStage] = useState("Opening the desk");
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (seen()) { setGone(true); void startEngine().catch(() => {}); return; }
    let active = true;
    const finish = () => {
      if (!active) return;
      active = false;
      remember();
      setDone(true);
      setTimeout(() => setGone(true), 500);
    };
    const limit = setTimeout(finish, LONGEST);
    startEngine((text) => active && setStage(text)).then(() => setTimeout(finish, 350), finish);
    addEventListener("keydown", finish, { once: true });
    return () => { active = false; clearTimeout(limit); removeEventListener("keydown", finish); };
  }, []);

  if (gone) return null;
  return (
    <div className={`loader${done ? " done" : ""}`} role="status">
      <Guilloche petals={9} />
      <strong>Desk Toolkit</strong>
      <span>{stage}</span>
      <button onClick={() => { remember(); setGone(true); }}>Skip</button>
    </div>
  );
}
