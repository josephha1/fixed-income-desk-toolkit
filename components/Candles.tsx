"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Candle } from "@/lib/candles";
import { useFirstDraw, useGlide } from "@/lib/glide";

type Props = {
  label: string;
  candles: Candle[];
  format: (value: number) => string;
  /** A shorter way to write the numbers on the scale. */
  scale?: (value: number) => string;
  change: (from: number, to: number) => string;
  /** What to write under a candle. Return null for most of them. */
  tick: (candle: Candle, i: number) => string | null;
  height?: number;
  /** Extra marks on top of the candles. It gets the chart's own scales. */
  overlay?: (scales: CandleScales) => React.ReactNode;
  /** Called with the candle under the pointer, or null when it leaves. */
  onRead?: (i: number | null) => void;
};
export type CandleScales = { x: (i: number) => number; y: (value: number) => number; width: number; bottom: number };

const LEFT = 58, RIGHT = 14, TOP = 14, BOTTOM = 30;
type Bars = { low: number; high: number; bars: [open: number, high: number, low: number, close: number][] };

/** Moves every candle from its old numbers to its new ones. New candles open flat, then stretch. */
function mix(a: Bars, b: Bars, t: number): Bars {
  const go = (from: number, to: number) => from + (to - from) * t;
  const shift = a.bars.length - b.bars.length; // line both up on the newest candle
  return {
    low: go(a.low, b.low), high: go(a.high, b.high),
    bars: b.bars.map((bar, i) => {
      const old = a.bars[i + shift] ?? [bar[0], bar[0], bar[0], bar[0]];
      return bar.map((v, n) => go(old[n], v)) as Bars["bars"][number];
    }),
  };
}

function niceStep(span: number) {
  const rough = span / 5, power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
}

/** A row of candles. A filled lime body closed above its open. A hollow white body closed below it. */
export default function Candles({ label, candles, format, scale = format, change, tick, height: H = 300, overlay, onRead }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  const [active, setActive] = useState<number | null>(null);
  const read = (i: number | null) => { setActive(i); onRead?.(i); };

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setW(Math.max(240, entry.contentRect.width)));
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const step = useMemo(() => {
    const spread = Math.max(...candles.map((c) => c.high)) - Math.min(...candles.map((c) => c.low));
    return niceStep(spread || 1);
  }, [candles]);
  const target = useMemo<Bars>(() => ({
    low: Math.floor(Math.min(...candles.map((c) => c.low)) / step) * step,
    high: Math.ceil(Math.max(...candles.map((c) => c.high)) / step) * step,
    bars: candles.map((c) => [c.open, c.high, c.low, c.close]),
  }), [candles, step]);
  const shown = useGlide(target, mix, box, { ms: 600 });
  const drawn = useFirstDraw(box, 1.5) ?? 1;

  const n = candles.length, slot = (W - LEFT - RIGHT) / n, body = Math.max(1.5, Math.min(26, slot * 0.64));
  const x = (i: number) => LEFT + slot * (i + 0.5);
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - shown.low) / (shown.high - shown.low || 1));

  // One path for each kind of candle keeps the page fast with a thousand of them.
  const paths = useMemo(() => {
    const out = { upWick: "", up: "", downWick: "", down: "" };
    shown.bars.forEach(([open, high, low, close], i) => {
      // Candles trade one after the other the first time the chart is seen.
      const t = Math.min(1, Math.max(0, drawn * (n + 8) - i) / 8);
      if (!t) return;
      const at = (v: number) => y(open + (v - open) * t);
      const cx = x(i), left = cx - body / 2, up = candles[i] ? candles[i].close >= candles[i].open : close >= open;
      const top = at(Math.max(open, close)), tall = Math.max(1.5, at(Math.min(open, close)) - top), r = Math.min(body / 2, tall / 2, 5);
      const kind = up ? "up" : "down";
      out[`${kind}Wick`] += `M${cx.toFixed(1)} ${at(high).toFixed(1)}V${at(low).toFixed(1)}`;
      out[kind] += `M${(left + r).toFixed(1)} ${top.toFixed(1)}h${(body - 2 * r).toFixed(1)}a${r} ${r} 0 0 1 ${r} ${r}v${(tall - 2 * r).toFixed(1)}a${r} ${r} 0 0 1 ${-r} ${r}h${(2 * r - body).toFixed(1)}a${r} ${r} 0 0 1 ${-r} ${-r}v${(2 * r - tall).toFixed(1)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, drawn, W, H, candles]);

  const lines = Array.from({ length: Math.round((target.high - target.low) / step) + 1 }, (_, i) => target.low + i * step);
  const now = active == null ? null : candles[Math.min(active, n - 1)];
  const nowX = active == null ? 0 : x(Math.min(active, n - 1));

  return (
    <div className="chart candles" ref={box}>
      <svg
        width={W} height={H} tabIndex={0} role="img" aria-label={`${label}. Use the arrow keys to read each candle.`}
        onPointerMove={(e) => read(Math.min(n - 1, Math.max(0, Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT) / slot))))}
        onPointerDown={(e) => read(Math.min(n - 1, Math.max(0, Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT) / slot))))}
        onPointerLeave={() => read(null)}
        onBlur={() => read(null)}
        onKeyDown={(e) => {
          const move = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!move) return;
          e.preventDefault();
          read(Math.min(n - 1, Math.max(0, (active ?? n - (move < 0 ? 0 : 1)) + move)));
        }}
      >
        {lines.map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} className={Math.abs(v) < step / 100 ? "zero" : "gridline"} />
            <text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{scale(Math.abs(v) < step / 100 ? 0 : v)}</text>
          </g>
        ))}
        {candles.map((c, i) => { const text = tick(c, i); return text && <text key={c.id} x={x(i)} y={H - 9} textAnchor="middle">{text}</text>; })}
        {now && <rect className="lane follows" width={Math.max(6, slot)} height={H - TOP - BOTTOM + 8} y={TOP - 4} rx={Math.min(12, slot / 2)} style={{ transform: `translateX(${nowX - Math.max(6, slot) / 2}px)` }} />}
        <path className="wick up" d={paths.upWick} /><path className="wick down" d={paths.downWick} />
        <path className="body up" d={paths.up} /><path className="body down" d={paths.down} />
        {overlay?.({ x, y, width: slot, bottom: H - BOTTOM })}
      </svg>
      {now && (
        <div className="tooltip follows" style={{ left: 0, transform: `translateX(${Math.min(W - 176, Math.max(0, nowX + (nowX > W / 2 ? -176 - slot / 2 - 8 : slot / 2 + 8)))}px)` }}>
          <span>{now.name}</span>
          <div><b>{change(now.open, now.close)}</b></div>
          <div>Open {format(now.open)}</div><div>High {format(now.high)}</div><div>Low {format(now.low)}</div><div>Close {format(now.close)}</div>
        </div>
      )}
    </div>
  );
}

/** Says what the two kinds of candle mean. `up` and `down` finish the sentence for the line on show. */
export function CandleLegend({ up = "Yield rose", down = "Yield fell", children }: { up?: string; down?: string; children?: React.ReactNode }) {
  return (
    <div className="legend">
      <span><i className="candle up" />{up}</span>
      <span><i className="candle down" />{down}</span>
      {children}
    </div>
  );
}
