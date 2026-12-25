"use client";

import { useEffect, useRef } from "react";
import { animateWhileVisible, useMotion } from "@/lib/motion";

/** The woven line pattern printed on banknotes and bond certificates. It is drawn when it first comes into view. */
export default function Guilloche({ petals = 12, color = "#ffffff" }: { petals?: number; color?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const moving = useMotion();

  useEffect(() => {
    const canvas = ref.current!, pen = canvas.getContext("2d")!;
    const strands = 28, steps = 720;
    let size = 0, drawn = 0;

    function point(strand: number, step: number) {
      const angle = (step / steps) * Math.PI * 2, shift = (strand / strands) * Math.PI * 2;
      const wave = Math.sin(petals * angle + shift) * 0.3 + Math.sin(petals * 2 * angle - shift) * 0.1;
      const r = (size / 2) * (0.58 + wave);
      return [size / 2 + r * Math.cos(angle), size / 2 + r * Math.sin(angle)];
    }
    const stop = animateWhileVisible(canvas, () => {
      if (!size) {
        size = canvas.width = canvas.height = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio));
        pen.strokeStyle = color;
        pen.lineWidth = Math.max(0.6, size / 1100);
        if (!size) return;
      }
      const until = moving ? Math.min(steps, drawn + 14) : steps;
      for (let s = 0; s < strands; s++) {
        pen.beginPath();
        for (let i = drawn; i <= until; i++) {
          const [x, y] = point(s, i);
          if (i === drawn) pen.moveTo(x, y); else pen.lineTo(x, y);
        }
        pen.stroke();
      }
      drawn = until;
      if (drawn >= steps) stop();
    });
    return stop;
  }, [petals, color, moving]);

  return <canvas className="guilloche" ref={ref} aria-hidden="true" />;
}
