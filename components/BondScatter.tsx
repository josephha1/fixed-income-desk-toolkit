"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ScoredBond } from "./Screener";
import PairScale, { SCALE_H } from "./PairScale";
import { useWidth } from "./BondGlide";
import { formatBp } from "@/lib/format";
import { animateWhileVisible, useMotion } from "@/lib/motion";

type Props = {
  bonds: ScoredBond[];
  /** The fitted curve for one rating, or null to show every bond against a level fair-value line. */
  curve: [number, number][] | null;
  view: string; picked: string; onPick: (id: string) => void;
  pair: { buy: ScoredBond; sell: ScoredBond; buyFace: number; sellFace: number };
};
type Spot = { x: number; y: number; fair: number; seen: number };
type Swimmer = Spot & { vx: number; vy: number };

const H = 470, LEFT = 62, RIGHT = 24, TOP = 30, BOTTOM = 48, LINE_POINTS = 60;
export const SHAPES = { cheap: "M0,-6L6,4H-6Z", rich: "M0,6L6,-4H-6Z", fair: "" };

export default function BondScatter({ bonds, curve, view, picked, onPick, pair }: Props) {
  const box = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const W = useWidth(box, 760);
  const moving = useMotion();
  const [over, setOver] = useState<string | null>(null);
  const marks = useRef(new Map<string, SVGGElement>()), threads = useRef(new Map<string, SVGPathElement>()), fairLine = useRef<SVGPathElement>(null);

  // True positions. With one rating the height is the spread. With all ratings it is the gap, so fair value is a level line.
  const plot = useMemo(() => {
    const shown = bonds.filter((b) => !curve || b.rating === view);
    const height = (b: ScoredBond) => (curve ? b.spread : b.gap);
    const maxX = Math.max(...shown.map((b) => b.years)) > 12 ? 31 : 10.5;
    const values = [...shown.flatMap((b) => [height(b), curve ? b.fair : 0]), ...(curve ?? []).filter(([t]) => t <= maxX).map((p) => p[1])];
    const span = Math.max(...values) - Math.min(...values);
    const step = [10, 20, 25, 50, 100].find((s) => span / s <= 7) ?? 200;
    const low = Math.floor((Math.min(...values) - span * 0.07) / step) * step;
    const high = Math.ceil((Math.max(...values) + span * 0.07) / step) * step;
    // With every bond shown, years are spaced by ln(1 + years), as in the fit, so the crowded short end has room
    const from = Math.log(2.7), across = (t: number) => (curve ? t / maxX : (Math.log(1 + t) - from) / (Math.log(1 + maxX) - from));
    const x = (t: number) => LEFT + (W - LEFT - RIGHT) * across(t);
    const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - (v - low) / (high - low));
    const spots = new Map<string, Spot>(bonds.map((b) => {
      const seen = !curve || b.rating === view;
      const at = Math.min(high, Math.max(low, height(b)));
      return [b.id, seen ? { x: x(b.years), y: y(height(b)), fair: y(curve ? b.fair : 0), seen: 1 }
        : { x: x(Math.min(maxX, b.years)), y: y(at) + 70, fair: y(at) + 70, seen: 0 }]; // bonds that are filtered out sink and fade
    }));
    const inCurve = (t: number) => {
      if (!curve) return 0;
      const next = Math.max(1, curve.findIndex((p) => p[0] >= t)), [t0, v0] = curve[next - 1], [t1, v1] = curve[next];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
    };
    const reach = Math.min(maxX, 30);
    const line = Array.from({ length: LINE_POINTS }, (_, i) => {
      const t = 2 + ((reach - 2) * i) / (LINE_POINTS - 1);
      return { x: x(t), y: y(inCurve(t)) };
    });

    // Name the gap beside each bond that stands out, largest gap first, and skip any label that would cover another
    const taken: { x: number; y: number }[] = [];
    const labels = new Set<string>();
    for (const b of shown.filter((s) => s.flag !== "fair" || s.id === picked).sort((p, q) => Number(q.id === picked) - Number(p.id === picked) || Math.abs(q.gap) - Math.abs(p.gap))) {
      const spot = spots.get(b.id)!, ly = spot.y + (b.gap < 0 ? 20 : -20);
      if (taken.some((t) => Math.abs(t.x - spot.x) < 62 && Math.abs(t.y - ly) < 16)) continue;
      taken.push({ x: spot.x, y: ly }); labels.add(b.id);
    }
    const levels = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step);
    return { shown, spots, line, labels, levels, maxX, x, y };
  }, [bonds, curve, view, picked, W]);

  // Area shows the size of the bond issue
  const radius = (b: ScoredBond) => (curve ? 1 : 0.72) * (W < 500 ? 0.8 : 1) * (7 + 10 * Math.sqrt(b.size_millions / 1500));

  const swim = useRef(new Map<string, Swimmer>()), shore = useRef(plot.line), still = useRef(false), lastW = useRef(W);
  function threadPath(s: Spot, sway: number) {
    return `M${s.x},${s.fair}Q${s.x + sway},${(s.fair + s.y) / 2} ${s.x},${s.y}`;
  }
  function draw(time: number) {
    bonds.forEach((b, i) => {
      if (still.current && b.flag === "fair") return; // at rest only the loose threads move, never the marks
      const s = swim.current.get(b.id)!, goal = plot.spots.get(b.id)!;
      const thread = threads.current.get(b.id)!;
      thread.setAttribute("d", threadPath(s, b.flag !== "fair" && moving ? Math.sin(time * 1.5 + i) * Math.min(9, Math.abs(s.y - s.fair) * 0.16) : 0));
      if (still.current) return;
      const left = Math.hypot(goal.x - s.x, goal.y - s.y);
      const wiggle = left < 0.5 ? 0 : Math.sin(time * 9 + i * 1.3) * Math.min(9, left * 0.09); // a fish-like swerve that fades on arrival
      const mark = marks.current.get(b.id)!;
      mark.setAttribute("transform", `translate(${s.x + wiggle},${s.y})`);
      mark.style.opacity = thread.style.opacity = String(s.seen);
    });
    if (!still.current) fairLine.current!.setAttribute("d", `M${shore.current.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join("L")}`);
  }
  const arrive = () => {
    swim.current = new Map([...plot.spots].map(([id, s]) => [id, { ...s, vx: 0, vy: 0 }]));
    shore.current = plot.line;
  };
  const clock = useRef(0), fresh = useRef({ plot, draw, arrive });
  useLayoutEffect(() => {
    if (fresh.current.plot !== plot || !swim.current.size || !moving) {
      if (!moving || lastW.current !== W || !swim.current.size) arrive();
      still.current = false;
    }
    lastW.current = W;
    fresh.current = { plot, draw, arrive };
    const resting = still.current;
    still.current = false; draw(clock.current); still.current = resting; // React may have rewritten the marks, so put them back
  });
  useEffect(() => {
    if (!moving) return;
    return animateWhileVisible(svg.current!, (dt) => {
      clock.current += dt;
      const now = fresh.current;
      if (!still.current && dt) {
        let far = 0, i = 0;
        for (const [id, goal] of now.plot.spots) {
          const s = swim.current.get(id)!, pull = 46 + (i++ % 6) * 9; // bonds arrive at slightly different times
          s.vx += ((goal.x - s.x) * pull - s.vx * 11) * dt; s.vy += ((goal.y - s.y) * pull - s.vy * 11) * dt;
          s.x += s.vx * dt; s.y += s.vy * dt;
          s.fair += (goal.fair - s.fair) * (1 - Math.exp(-7 * dt)); s.seen += (goal.seen - s.seen) * (1 - Math.exp(-7 * dt));
          far = Math.max(far, Math.abs(goal.x - s.x), Math.abs(goal.y - s.y), Math.abs(goal.fair - s.fair), Math.abs(goal.seen - s.seen) * 20, Math.hypot(s.vx, s.vy) / 20);
        }
        shore.current = shore.current.map((p, n) => { const g = now.plot.line[n], near = 1 - Math.exp(-7 * dt); return { x: p.x + (g.x - p.x) * near, y: p.y + (g.y - p.y) * near }; });
        if (far < 0.15) { now.arrive(); now.draw(clock.current); still.current = true; return; } // finish on the exact positions
      }
      now.draw(clock.current);
    });
  }, [moving]);

  const { shown, spots, x, y } = plot;
  const order = useMemo(() => [...shown].sort((a, b) => a.years - b.years || a.spread - b.spread), [shown]);
  const stop = order.some((b) => b.id === over) ? over : order.some((b) => b.id === picked) ? picked : order[0].id; // one tab stop, then arrow keys
  // Bonds that stand out are drawn on top. The order ignores the picked bond, because moving it would drop keyboard focus.
  const layers = useMemo(() => [...bonds].sort((a, b) => Number(a.flag !== "fair") - Number(b.flag !== "fair")), [bonds]);
  const tip = shown.find((b) => b.id === over);
  const place = (b: ScoredBond) => ({ x: spots.get(b.id)!.x, y: spots.get(b.id)!.y - H });

  return (
    <div className="chart rv" ref={box}>
      <svg ref={svg} width={W} height={H + SCALE_H} role="group" aria-label="Made-up bonds by maturity, against the fair-value line. Use the arrow keys to move between bonds.">
        {plot.levels.map((t) => (
          <g key={t}>
            <line className="gridline" x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{curve ? `${t} bp` : t === 0 ? "Fair" : formatBp(t)}</text>
          </g>
        ))}
        {(!curve ? [2, 3, 5, 7, 10, 15, 20, 30] : plot.maxX > 12 ? [5, 10, 15, 20, 25, 30] : [2, 4, 6, 8, 10]).map((t) => <text key={t} x={x(t)} y={H - 26} textAnchor="middle">{t}</text>)}
        <text x={(LEFT + W - RIGHT) / 2} y={H - 6} textAnchor="middle">Years to maturity</text>
        <path ref={fairLine} className="rv-fair" d={`M${plot.line.map((p) => `${p.x},${p.y}`).join("L")}`} />
        {bonds.map((b) => (
          <path
            key={b.id} className={`thread ${b.flag}`} ref={(el) => { if (el) threads.current.set(b.id, el); }}
            d={threadPath(spots.get(b.id)!, 0)} style={{ opacity: spots.get(b.id)!.seen }}
          />
        ))}
        {layers.map((b) => {
          const seen = spots.get(b.id)!.seen === 1, r = radius(b);
          const out = b.id === pair.buy.id || b.id === pair.sell.id;
          return (
            <g
              key={b.id} ref={(el) => { if (el) marks.current.set(b.id, el); }} data-id={b.id}
              className={`bub ${b.flag}${b.id === picked ? " picked" : ""}${out ? " out" : ""}`}
              transform={`translate(${spots.get(b.id)!.x},${spots.get(b.id)!.y})`} style={{ opacity: seen ? 1 : 0, pointerEvents: seen ? undefined : "none" }}
              role="button" tabIndex={!seen ? undefined : b.id === stop ? 0 : -1} aria-hidden={!seen} aria-pressed={b.id === picked}
              aria-label={`${b.issuer}, made up, ${b.rating}, ${b.years} years, spread ${Math.round(b.spread)} basis points, ${formatBp(Math.round(b.gap))} against fair value, ${b.flag}`}
              onClick={() => onPick(b.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(b.id); return; }
                const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
                if (!move) return;
                e.preventDefault();
                marks.current.get(order[(order.indexOf(b) + move + order.length) % order.length].id)?.focus();
              }}
              onPointerEnter={() => setOver(b.id)} onPointerLeave={() => setOver(null)}
              onFocus={() => setOver(b.id)} onBlur={() => setOver(null)}
            >
              {b.flag !== "fair" && <circle className="halo" r={r + 5} />}
              {out && <circle className="ring" r={r + 6} />}
              <circle className="body" r={r} />
              <path d={SHAPES[b.flag]} transform={`scale(${Math.min(1.2, r / 11)})`} />
              {plot.labels.has(b.id) && (
                <text className="gap-label" textAnchor={x(b.years) > W - 60 ? "end" : "middle"} x={x(b.years) > W - 60 ? r : 0} y={b.gap < 0 ? r + 19 : -r - 10}>{formatBp(Math.round(b.gap))}</text>
              )}
            </g>
          );
        })}
        <g transform={`translate(0,${H})`}>
          <PairScale W={W} svg={svg} sides={[{ bond: pair.buy, face: pair.buyFace, ...place(pair.buy) }, { bond: pair.sell, face: pair.sellFace, ...place(pair.sell) }]} />
        </g>
      </svg>
      {tip && (
        <div className="tooltip" style={{ left: Math.min(W - 176, Math.max(0, x(tip.years) + (x(tip.years) > W / 2 ? -200 : 24))), top: Math.max(0, spots.get(tip.id)!.y - 40) }}>
          <b>{tip.issuer}</b>
          <div>{tip.rating}, {tip.coupon}% coupon, {tip.years} years</div>
          <div><b>{Math.round(tip.spread)} bp</b> spread</div>
          <div><b>{formatBp(Math.round(tip.gap))}</b> against fair value</div>
        </div>
      )}
    </div>
  );
}
