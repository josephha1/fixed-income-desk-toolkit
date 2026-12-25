"use client";

import { useEffect, useRef } from "react";

/** The woven line pattern printed on banknotes and bond certificates, drawn live. */
export default function Guilloche({ petals = 12, color = "#c9f24e" }: { petals?: number; color?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!, pen = canvas.getContext("2d")!;
    const size = canvas.clientWidth * Math.min(2, devicePixelRatio);
    if (!size) return;
    canvas.width = canvas.height = size;
    pen.strokeStyle = color;
    pen.lineWidth = Math.max(0.6, size / 1100);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const strands = 28, steps = 720;
    let frame = 0, drawn = 0;

    function point(strand: number, step: number) {
      const angle = (step / steps) * Math.PI * 2, shift = (strand / strands) * Math.PI * 2;
      const wave = Math.sin(petals * angle + shift) * 0.3 + Math.sin(petals * 2 * angle - shift) * 0.1;
      const r = (size / 2) * (0.58 + wave);
      return [size / 2 + r * Math.cos(angle), size / 2 + r * Math.sin(angle)];
    }
    function draw() {
      const until = still ? steps : Math.min(steps, drawn + 14);
      for (let s = 0; s < strands; s++) {
        pen.beginPath();
        for (let i = drawn; i <= until; i++) {
          const [x, y] = point(s, i);
          if (i === drawn) pen.moveTo(x, y); else pen.lineTo(x, y);
        }
        pen.stroke();
      }
      drawn = until;
      if (drawn < steps) frame = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(frame);
  }, [petals, color]);

  return <canvas className="guilloche" ref={ref} aria-hidden="true" />;
}
