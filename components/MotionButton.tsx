"use client";

import { setMotion, useMotion } from "@/lib/motion";

/** Stops or starts all movement on the site. The words say what a press will do. */
export default function MotionButton() {
  const moving = useMotion();
  return (
    <button type="button" className="motion-button" onClick={() => setMotion(!moving)}>
      <svg viewBox="0 0 12 12" aria-hidden="true">
        {moving ? <path d="M3 1v10M9 1v10" /> : <path d="M3 1.5 10 6l-7 4.5z" fill="currentColor" />}
      </svg>
      {moving ? "Pause motion" : "Play motion"}
    </button>
  );
}
