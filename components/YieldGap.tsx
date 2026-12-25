"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { mixList, useGlide } from "@/lib/glide";
import { formatBp } from "@/lib/format";

type Mark = { name: string; value: number };

const H = 236, TOP = 34, BOTTOM = 30;

/** Shows second minus first: two yields on one ruler, and the gap between them in basis points. */
export default function YieldGap({ first, second }: { first: Mark; second: Mark }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(320);
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setW(Math.max(240, Math.min(420, entry.contentRect.width))));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const bp = Math.round((second.value - first.value) * 1000) / 10;
  // The ruler zooms to fit the gap, with at least 4 bp showing, so small gaps can still be read.
  const pad = Math.max(0.04, Math.abs(bp) / 100) * 0.3;
  const target = useMemo(
    () => [first.value, second.value, Math.min(first.value, second.value) - pad, Math.max(first.value, second.value) + pad],
    [first.value, second.value, pad],
  );
  // On a fresh start both marks sit on the first yield, then the second one pulls away and opens the gap.
  const from = useMemo(() => [first.value, first.value, target[2], target[3]], [first.value, target]);
  const [a, b, low, high] = useGlide<(number | null)[]>(target, mixList, box, { ms: 800, from }) as number[];

  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low));
  const span = (target[3] - target[2]) * 100;
  const step = [1, 2, 5, 10, 20, 50, 100, 200].find((s) => span / s <= 12) ?? 500;
  const ticks = Array.from({ length: 80 }, (_, i) => first.value + ((i - 40) * step) / 100).filter((v) => v >= low && v <= high);
  const middle = W / 2, left = W * 0.17, right = W * 0.83;
  const size = Math.abs(y(a) - y(b)), above = (value: number, other: number) => (value >= other ? -16 : 26);
  const kind = bp === 0 ? "even" : bp > 0 ? "over" : "under";

  return (
    <div ref={box} className={`gap-figure ${kind}`}>
      <svg width={W} height={H} role="img" aria-label={`${second.name} at ${second.value.toFixed(2)}% minus ${first.name} at ${first.value.toFixed(2)}% is ${formatBp(bp)}.`}>
        {ticks.map((v) => <line key={v.toFixed(3)} x1={middle - 24} x2={middle - 15} y1={y(v)} y2={y(v)} className="notch" />)}
        <path d={`M${left},${y(a)}H${middle + 13}`} className="level" />
        <path d={`M${right},${y(b)}H${middle - 13}`} className="level" />
        <rect x={middle - 13} width={26} y={Math.min(y(a), y(b))} height={size} rx={Math.min(13, size / 2)} className="gap-bar" />
        {kind === "under" && <rect x={middle - 13} width={26} y={Math.min(y(a), y(b))} height={size} rx={Math.min(13, size / 2)} fill="url(#gap-hatch)" />}
        <defs><pattern id="gap-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" x2="0" y1="0" y2="6" className="hatching" /></pattern></defs>
        <circle cx={left} cy={y(a)} r="9" className="bead first" />
        <circle cx={right} cy={y(b)} r="9" className="bead second" />
        <text x={left} y={y(a) + above(a, b + 1e-9)} textAnchor="middle">{first.value.toFixed(2)}%</text>
        <text x={right} y={y(b) + above(b, a)} textAnchor="middle">{second.value.toFixed(2)}%</text>
        <text x={left} y={H - 4} textAnchor="middle" className="who">{first.name}</text>
        <text x={right} y={H - 4} textAnchor="middle" className="who">{second.name}</text>
        <text x={middle} y={14} textAnchor="middle" className="answer">{formatBp((b - a) * 100)}</text>
      </svg>
      <p>One notch on the ruler is {step} bp.</p>
    </div>
  );
}
