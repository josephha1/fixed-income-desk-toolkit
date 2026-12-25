"use client";

import { useEffect, useState } from "react";
import { useMotion } from "@/lib/motion";

const MARKED = 2600; // milliseconds that a change stays marked

/** The old value for a moment after `value` changes, so that the change can be shown. The rest of the time null. */
export function useChange(value: string): string | null {
  const [last, setLast] = useState(value), [old, setOld] = useState<string | null>(null);
  if (value !== last) { setLast(value); setOld(last); }
  useEffect(() => {
    if (old == null) return;
    const timer = setTimeout(() => setOld(null), MARKED);
    return () => clearTimeout(timer);
  }, [old, last]);
  return old;
}

const amount = (text: string) => Number(text.replace("−", "-").replace(/[^\d.-]/g, "")) || 0;

/** The signs one place passes through. Digits step like a meter: 4.99 to 5.01 turns the last place 9, 0, 1. */
function turns(from: string, to: string, up: boolean): string[] {
  if (from === to) return [to];
  if (!/\d/.test(from) || !/\d/.test(to)) return [from, to];
  const passed = [from];
  while (passed[passed.length - 1] !== to) passed.push(String((Number(passed[passed.length - 1]) + (up ? 1 : 9)) % 10));
  return passed;
}

/** A number whose digits roll to their new value: up when it rose, down when it fell. At rest it is plain text. */
export default function Roll({ from, to }: { from: string | null; to: string }) {
  const moving = useMotion();
  if (from == null || !moving) return <>{to}</>;
  const up = amount(to) >= amount(from), was = from.slice(-to.length).padStart(to.length);
  return (
    <>
      <span className="unseen">{to}</span>
      <span aria-hidden="true">
        {[...to].map((sign, i) => {
          const passed = turns(was[i], sign, up);
          if (passed.length === 1) return sign;
          return (
            <span key={i} className={up ? "reel" : "reel down"} style={{ "--steps": passed.length - 1, "--place": to.length - i } as React.CSSProperties}>
              <span className="keep">{sign}</span>{/* unseen, but it keeps the place, so the signs around it stay still */}
              <span className="strip">{(up ? passed : passed.reverse()).map((s, n) => <span key={n}>{s}</span>)}</span>
            </span>
          );
        })}
      </span>
    </>
  );
}
