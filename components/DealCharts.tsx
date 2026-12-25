"use client";

import { useEffect, useRef, useState } from "react";
import { Swatch } from "./DealParts";
import { million, percent, times, type DealResult, type Run, type Table, type Year } from "@/lib/deal";
import { useGlide, useSlosh, useWidth } from "@/lib/dealMotion";
import { animateWhileVisible, useMotion } from "@/lib/motion";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));

/** A container: straight glass walls, a rounded base and a small lip at the top. */
function glass(x: number, w: number, top: number, floor: number, r: number) {
  return `M${x - 5} ${top}Q${x} ${top} ${x} ${top + 8}V${floor - r}Q${x} ${floor} ${x + r} ${floor}H${x + w - r}Q${x + w} ${floor} ${x + w} ${floor - r}V${top + 8}Q${x + w} ${top} ${x + w + 5} ${top}`;
}
/** Everything below a liquid surface. The wave averages to zero, so the level stays true while it rocks. */
function liquid(x: number, w: number, level: number, floor: number, height: number, phase: number) {
  let path = `M${x} ${floor}`;
  for (let i = 0; i <= 12; i++) path += `L${(x + (w * i) / 12).toFixed(1)} ${(level + height * Math.sin((i / 12) * 2 * Math.PI + phase)).toFixed(2)}`;
  return `${path}L${x + w} ${floor}Z`;
}
/** A pipe whose thickness is the amount, at both ends. */
function pipe(x1: number, y1: number, x2: number, y2: number, h: number) {
  const m = (x1 + x2) / 2;
  return `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}V${y2 + h}C${m} ${y2 + h} ${m} ${y1 + h} ${x1} ${y1 + h}Z`;
}
/** Moves labels apart until each has `room`. Crowded labels form a group that stays centered on what it names. */
function spread(wanted: number[], room: number, low: number, high: number) {
  const groups: { total: number; count: number }[] = [];
  wanted.forEach((w, i) => {
    groups.push({ total: w - i * room, count: 1 });
    for (let n = groups.length - 1; n > 0 && groups[n - 1].total / groups[n - 1].count > groups[n].total / groups[n].count; n--) {
      groups[n - 1].total += groups[n].total; groups[n - 1].count += groups[n].count; groups.pop();
    }
  });
  return groups.flatMap((g) => Array<number>(g.count).fill(g.total / g.count)).map((v, i) => clamp(v, low, high - (wanted.length - 1) * room) + i * room);
}

/* ---------- Sources and uses ---------- */

const VESSELS = [
  { title: "Sources", side: "sources", layers: [["Sponsor equity", "equity"], ["Unsecured notes", "unsecured"], ["Secured notes", "secured"], ["Term loan", "loan"]] },
  { title: "Uses", side: "uses", layers: [["Cash kept", "cash"], ["Financing costs", "costs"], ["Deal fees", "fees"], ["Purchase price", "price"]] },
] as const;
const SIZES = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** Two joined vessels. Where the money comes from always stands level with where it goes. */
export function SourcesAndUses({ run }: { run: Run }) {
  const [frame, W] = useWidth();
  const total = sum(Object.values(run.uses));
  const power = 10 ** Math.floor(Math.log10(total));
  const capacity = SIZES.find((s) => s * power >= total * 1.06)! * power || total * 1.1;
  const amounts = VESSELS.map((v) => v.layers.map(([name]) => run[v.side][name]));

  const wide = W >= 600, H = 400, top = 14, floor = H - 12, r = 34;
  const side = wide ? 186 : 6, gap = wide ? 56 : 24, w = (W - 2 * side - gap) / 2;
  // Where each label rests: beside the middle of its layer, or as near as its neighbors allow
  const labels = amounts.flatMap((values) => {
    const middles = values.map((v, i) => floor - ((sum(values.slice(i)) - v / 2) * (floor - top - 14)) / capacity);
    const placed = spread(middles.filter((_, i) => values[i] > 0), 48, 22, floor - 22);
    let next = 0;
    return middles.map((m, i) => (values[i] > 0 ? placed[next++] : m));
  });
  // The first time it comes into view, the money pours in from empty. The figures are there from the start.
  const [box, shown] = useGlide<SVGSVGElement>([...amounts.flat(), capacity, ...labels], { from: [0, 0, 0, 0, 0, 0, 0, 0, capacity, ...labels], opening: 1.1 });
  const [wave, poke] = useSlosh(box, amounts.join());
  const scale = (floor - top - 14) / shown[8];
  const drawn = VESSELS.map((v, n) => {
    const x = side + n * (w + gap), values = shown.slice(n * 4, n * 4 + 4);
    // tops[i] is the surface of layer i, counted from the top of the vessel down
    const tops = values.map((_, i) => floor - sum(values.slice(i)) * scale);
    const middles = values.map((value, i) => tops[i] + (value * scale) / 2);
    return { ...v, n, x, tops, middles, labels: amounts[n].map((value, i) => (value > 0 ? shown[9 + n * 4 + i] : null)) };
  });

  return (
    <div className="chart vessels" data-wide={wide || undefined} ref={frame}>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }} aria-hidden="true"
        onPointerMove={(e) => { if (Math.abs(e.movementX) > 2) poke(Math.min(1.2, Math.abs(e.movementX) / 20)); }}>
        <path className="joint" d={`M${side + w - 4} ${floor - 58}h${gap + 8}v26h${-gap - 8}Z`} />
        {drawn.map((v) => (
          <g key={v.title}>
            <clipPath id={`glass-${v.side}`}><path d={`${glass(v.x, w, top, floor, r)}Z`} /></clipPath>
            <g clipPath={`url(#glass-${v.side})`}>
              {v.layers.map(([name, fill], i) => (
                <path key={name} d={liquid(v.x, w, v.tops[i], floor, wave.height * (i ? 0.45 : 1), wave.phase + v.n * Math.PI + i)} fill={`url(#fill-${fill})`} className="layer" />
              ))}
            </g>
            <path className="glass" d={glass(v.x, w, top, floor, r)} />
            {wide && v.labels.map((y, i) => {
              if (y == null) return null;
              const edge = v.n ? v.x + w : v.x, out = v.n ? 1 : -1, m = v.middles[i];
              return <g key={i} className="leader"><path d={`M${edge - out * 10} ${m}H${edge + out * 4}C${edge + out * 18} ${m} ${edge + out * 10} ${y} ${edge + out * 24} ${y}`} /><circle cx={edge - out * 10} cy={m} r="3.5" /></g>;
            })}
          </g>
        ))}
        {/* The shared level, which is what makes it a balance */}
        <path className="shared" d={`M${side + w} ${drawn[0].tops[0]}h${gap}`} />
      </svg>
      {drawn.map((v) => (
        <div key={v.title} className={`ledger ${v.side}`}>
          <h3>{v.title} <b>{million(total)}</b></h3>
          <ul>
            {v.layers.map(([name, fill], i) => {
              const value = run[v.side][name], y = v.labels[i];
              return y == null ? null : (
                <li key={name} style={wide ? { transform: `translateY(${y - 21}px)` } : undefined}>
                  <span><Swatch fill={fill} />{name}</span>
                  <b>{million(value)}</b> <small>{times(value / run.ebitda)}, {Math.round((value / total) * 100)}%</small>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* ---------- Debt paydown ---------- */

const LENDERS = [["unpaid", "Unpaid bills"], ["unsecured", "Unsecured notes"], ["secured", "Secured notes"], ["loan", "Term loan"], ["revolver", "Revolver"]] as const;

/** One tank of debt for closing day and for each year. Pick a year to follow its cash below. */
export function DebtTanks({ run, picked, onPick }: { run: Run; picked: number; onPick: (year: number) => void }) {
  const [frame, W] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const start = { unpaid: 0, revolver: 0, loan: run.sources["Term loan"], secured: run.sources["Secured notes"], unsecured: run.sources["Unsecured notes"], debt: run.debt };
  const tanks = [{ name: "Close", leverage: run.debt / run.ebitda, ...start },
    ...run.years.map((y) => ({ ...y, name: `Year ${y.year}`, unpaid: Math.max(0, y.debt - y.loan - y.revolver - y.secured - y.unsecured) }))];
  const most = Math.max(...tanks.map((t) => t.debt), 1);
  const amounts = tanks.flatMap((t) => LENDERS.map(([key]) => t[key]));
  // On opening, every tank starts at the level of closing day and drains to its own
  const [box, shown] = useGlide<SVGSVGElement>([most, ...amounts], { from: [most, ...tanks.flatMap(() => LENDERS.map(([key]) => start[key]))], opening: 0.9 });
  const [wave] = useSlosh(box, amounts.join());

  const H = 230, top = 6, floor = H - 6, column = W / tanks.length, w = Math.min(column - (W < 480 ? 7 : 20), 96);
  const scale = (floor - top - 12) / shown[0], amountsIn = (n: number) => shown.slice(1 + n * 5, 6 + n * 5);
  const level = (n: number) => floor - sum(amountsIn(n)) * scale;
  const reading = tanks[Math.min(hover ?? picked, tanks.length - 1)];

  return (
    <div className="chart">
      <div className="legend">
        {[...LENDERS].reverse().filter(([key]) => key !== "unpaid" || tanks.some((t) => t.unpaid > 0.5)).map(([key, name]) => <span key={key}><Swatch fill={key} /> {name}</span>)}
        <span><svg className="swatch" width="22" height="18" aria-hidden="true"><path className="ghost" d="M1 9h20" /></svg> Level a year earlier</span>
      </div>
      <div className="tanks" data-tight={column < 46 || undefined} ref={frame} onPointerLeave={() => setHover(null)}>
        <svg ref={box} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          {tanks.map((t, n) => {
            const x = column * n + (column - w) / 2, parts = amountsIn(n);
            return (
              <g key={n} className={n === picked ? "picked" : ""}>
                {n > 0 && <path className="joint" d={`M${x - (column - w) - 2} ${floor - 28}h${column - w + 4}v10h${-(column - w) - 4}Z`} />}
                <clipPath id={`tank-${n}`}><path d={`${glass(x, w, top, floor, Math.min(20, w / 3))}Z`} /></clipPath>
                <g clipPath={`url(#tank-${n})`}>
                  {LENDERS.map(([key], i) => <path key={key} className="layer" fill={`url(#fill-${key})`} d={liquid(x, w, floor - sum(parts.slice(i)) * scale, floor, wave.height * (i ? 0.2 : 0.6), wave.phase + n)} />)}
                </g>
                {n > 0 && tanks[n - 1].debt > 0.5 && <path className="ghost" d={`M${x + 2} ${level(n - 1)}h${w - 4}`} />}
                <path className="glass" d={glass(x, w, top, floor, Math.min(20, w / 3))} />
              </g>
            );
          })}
        </svg>
        {tanks.map((t, n) => (
          <button key={n} aria-pressed={n === picked} onClick={() => onPick(n)} onPointerEnter={() => setHover(n)}
            aria-label={`${n ? `Year ${n}` : "Close"}: ${times(t.leverage)} EBITDA. ${LENDERS.filter(([key]) => t[key] > 0.5).map(([key, name]) => `${name} ${million(t[key])}`).join(", ") || "No debt left"}`}>
            <b>{times(t.leverage)}</b><span>{n && W < 480 ? `${column < 46 ? "Y" : "Yr "}${n}` : t.name}</span>
          </button>
        ))}
      </div>
      <p className="readout"><b>{reading.name}, {million(reading.debt)} owed.</b>{" "}
        {[...LENDERS].reverse().filter(([key]) => reading[key] > 0.5).map(([key, name]) => `${name} ${million(reading[key])}`).join(" · ") || "No debt left."}</p>
      <p className="lead">The figure above each tank is debt divided by EBITDA for that year.</p>
    </div>
  );
}

/* ---------- One year of cash ---------- */

/** The full name, then a short one for phones. */
const IN = [["EBITDA", "EBITDA"], ["Working capital released", "Working capital"], ["Taken from cash", "Cash balance"], ["Revolver drawn", "Revolver drawn"], ["Bills left unpaid", "Unpaid bills"]];
const OUT = [["Interest", "lenders"], ["Scheduled payments", "lenders"], ["Revolver repaid", "lenders"], ["Cash sweep", "lenders"],
  ["Taxes", "spent"], ["Capex", "spent"], ["Working capital", "spent"], ["EBITDA loss", "spent"], ["Added to cash", "kept"]] as const;

/** Splits a year into money in and money out. The two sides are always equal. */
function cashOf(year: Year, cashBefore: number) {
  const working = year.ebitda - year.tax - year.capex - year.interest - year.free_cash;   // the rise in working capital
  const saved = year.cash - cashBefore, plus = (v: number) => Math.max(v, 0);
  return {
    into: [plus(year.ebitda), plus(-working), plus(-saved), year.draw, year.gap],
    out: [year.interest, year.scheduled, year.repaid, year.sweep, year.tax, year.capex, plus(working), plus(-year.ebitda), plus(saved)],
  };
}

export function CashPipes({ run, year: number }: { run: Run; year: number }) {
  const [frame, W] = useWidth();
  const motion = useMotion();
  const years = run.years.map((y, i) => cashOf(y, i ? run.years[i - 1].cash : run.uses["Cash kept"]));
  const { into, out } = years[number - 1];
  // One scale for all years, so a thicker pipe always means more money
  const widest = Math.max(...years.map((y) => sum(y.into)), 1), thickest = 165;
  // Tall enough for the busiest year, so the page does not jump when you change year
  const slot = (v: number, k: number) => Math.max(v * k + 8, 42) * clamp(v);      // a pipe closes up as its amount goes to zero
  const H = Math.ceil(Math.max(...years.flatMap((y) => [y.into, y.out]).map((side) => sum(side.map((v) => slot(v, thickest / widest))))) / 40) * 40 + 40;
  // With one source its label sits on top. With several, the labels move to a column of their own.
  const several = into.filter((v) => v > 0.5).length > 1 ? 1 : 0;
  const [box, shown] = useGlide<SVGSVGElement>([...into, ...out, widest, several, H]);

  const narrow = W < 520, k = thickest / shown[14], beside = shown[15], middle = shown[16] / 2;
  const x0 = beside * (narrow ? 94 : 170), x3 = W - (narrow ? 134 : 176);
  const x1 = x0 + (x3 - x0) * (narrow ? 0.26 : 0.32), x2 = x1 + (x3 - x0) * (narrow ? 0.2 : 0.18);
  const ins = shown.slice(0, 5), outs = shown.slice(5, 14);
  const stack = (values: number[], size: (v: number) => number) => {
    let y = middle - sum(values.map(size)) / 2;
    return values.map((v) => { const top = y + (size(v) - v * k) / 2; y += size(v); return top; });
  };
  const trunkIn = stack(ins, (v) => v * k), trunkOut = stack(outs, (v) => v * k);
  const left = stack(ins, (v) => slot(v, k)), right = stack(outs, (v) => slot(v, k));
  const trunk = sum(outs) * k;

  // Dots drift along the middle of each pipe to show direction. Bigger flows carry more dots.
  const dots = OUT.flatMap((_, i) => {
    const count = out[i] > 0.5 ? Math.max(1, Math.round((out[i] / sum(out)) * 14)) : 0;
    return Array.from({ length: count }, (_, j) => ({ pipe: i, offset: (j + i * 0.37) / count }));
  });
  const place = useRef<(dot: { pipe: number; offset: number }, time: number) => string>(() => "");
  const live = useRef(dots);
  useEffect(() => {
    live.current = dots;
    place.current = ({ pipe: i, offset }, time) => {
      const t = (time * 0.16 + offset) % 1, bend = clamp((t - 0.25) / 0.75);
      const y0 = trunkOut[i] + (outs[i] * k) / 2, y1 = right[i] + (outs[i] * k) / 2;
      const x = t < 0.25 ? x1 + ((x2 - x1) * t) / 0.25 : x2 + (x3 - x2) * (1.5 * bend * (1 - bend) + bend ** 3);
      return `translate(${x.toFixed(1)} ${(y0 + (y1 - y0) * bend * bend * (3 - 2 * bend)).toFixed(1)})`;
    };
  });
  const circles = useRef<SVGGElement>(null);
  useEffect(() => {
    if (!motion || !circles.current || !box.current) return;
    return animateWhileVisible(box.current, (_, time) => {
      const nodes = circles.current?.children;
      if (nodes) live.current.forEach((dot, n) => nodes[n]?.setAttribute("transform", place.current(dot, time)));
    });
  }, [motion, box]);

  const list = (names: readonly string[], values: number[]) => names.map((name, i) => [name, values[i]] as const).filter(([, v]) => v > 0.5).map(([name, v]) => `${name} ${million(v)}`).join(", ");
  return (
    <div className="chart flow" ref={frame}>
      <div className="legend">
        <span><i className="to-lenders" />To lenders</span><span><i className="to-spent" />Tax and running the business</span><span><i className="to-kept" />Cash coming in or kept</span>
      </div>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Year ${number}. Money in: ${list(IN.map(([n]) => n), into)}. Money out: ${list(OUT.map(([n]) => n), out)}.`}>
        {ins.map((v, i) => v > 0.01 && <path key={i} className="kept" opacity={clamp(v)} d={pipe(x0, left[i], x1 + 1, trunkIn[i], Math.max(v * k, 1))} />)}
        <rect className="kept" x={x1} y={middle - trunk / 2} width={x2 - x1 + 1} height={trunk} />
        {outs.map((v, i) => v > 0.01 && <path key={i} className={OUT[i][1]} opacity={clamp(v)} d={pipe(x2, trunkOut[i], x3, right[i], Math.max(v * k, 1))} />)}
        {ins.map((v, i) => {
          const y = left[i] - 22 + beside * ((v * k) / 2 + 18);
          return v > 0.01 && <g key={i} opacity={clamp(v)}><text className="name" x="0" y={y}>{IN[i][narrow ? 1 : 0]}</text><text className="amount" x="0" y={y + 17}>{million(into[i])}</text></g>;
        })}
        {outs.map((v, i) => {
          const y = right[i] + (v * k) / 2 - 4;
          return v > 0.01 && <g key={i} opacity={clamp(v)}><text className="name" x={x3 + 9} y={y}>{OUT[i][0]}</text><text className="amount" x={x3 + 9} y={y + 17}>{million(out[i])}</text></g>;
        })}
        {motion && <g ref={circles} className="coins">{dots.map((_, n) => <circle key={n} r="3.5" transform="translate(-20 -20)" />)}</g>}
      </svg>
      <p className="lead">The width of each pipe is its true share of the money, on one scale for every year. The dots only show direction. Money in equals money out: {million(sum(into))}.</p>
    </div>
  );
}

/* ---------- Returns ---------- */

/** Steps from the sponsor's cheque to what it gets back. Each bar pours into the next. */
export function Bridge({ start, parts, end }: { start: number; parts: [string, number][]; end: number }) {
  const [frame, W] = useWidth();
  const steps = [["Equity in", start], ...parts, ["Equity out", end]] as [string, number][];
  const [box, shown] = useGlide<SVGSVGElement>(steps.map(([, v]) => v));
  // Runs from 0 to 1 once, when the chart is first opened
  const [opening, [poured]] = useGlide<HTMLDivElement>([1], { from: [0], opening: 1.1 });

  const ROW = 66, last = steps.length - 1;
  let level = shown[0];
  const bars = shown.map((v, i) => {
    if (i === 0 || i === last) return { low: Math.min(0, v), high: Math.max(0, v), from: 0, to: v };
    const from = level; level += v;
    return { low: Math.min(from, level), high: Math.max(from, level), from, to: level };
  });
  const top = Math.max(...bars.map((b) => b.high), 1), bottom = Math.min(0, ...bars.map((b) => b.low));
  const x = (v: number) => 4 + ((W - 90) * (v - bottom)) / (top - bottom);     // the right edge is kept clear for the amounts
  return (
    <div className="chart pour" ref={frame}>
      <div ref={opening}><svg ref={box} viewBox={`0 0 ${W} ${ROW * steps.length}`} role="img" aria-label={steps.map(([name, v]) => `${name} ${million(v)}`).join(", ")}>
        {bars.map((b, i) => {
          const y = ROW * i, open = clamp(poured * steps.length - i);   // bars open one after another, the first time only
          const tip = b.from + (b.to - b.from) * open, whole = i === 0 || i === last, value = steps[i][1];
          return (
            <g key={steps[i][0]}>
              {i < last && open === 1 && <>
                <path className="stream" d={`M${x(b.to)} ${y + 40}V${y + ROW + 30}`} />
                <circle className="drop" cx={x(b.to)} cy={y + 46} r="4" style={{ animationDelay: `${i * 0.35}s` }} />
              </>}
              {open > 0 && <rect className={whole ? "whole" : value < 0 ? "minus" : "plus"} x={Math.min(x(b.from), x(tip)) - 2} width={Math.abs(x(tip) - x(b.from)) + 4} y={y + 24} height="24" rx="12" />}
              <text className="name" x="2" y={y + 16}>{steps[i][0]}</text>
              <text className="amount" x={W - 2} y={y + 41} textAnchor="end">{whole || Math.round(value) <= 0 ? million(value) : `+${million(value)}`}</text>
            </g>
          );
        })}
      </svg></div>
      <p className="lead">Solid pale bars add to the sponsor&apos;s money. Hatched bars take away from it. Each step starts at the level where the last one ended.</p>
    </div>
  );
}

/* ---------- Stress ---------- */

const RING = 118, DIAL_MAX = 60;
const angle = (miss: number) => ((135 + miss * 2.7) * Math.PI) / 180;      // 0% at lower left, 100% at lower right
const at = (miss: number, r: number) => [200 + Math.cos(angle(miss)) * r, 178 + Math.sin(angle(miss)) * r].map((v) => v.toFixed(2));
const arc = (from: number, to: number, r: number) => `M${at(from, r).join(" ")}A${r} ${r} 0 ${(to - from) * 2.7 > 180 ? 1 : 0} 1 ${at(to, r).join(" ")}`;
export const lower = (text: string) => text.replace(/^(The|Cash|Sponsor)/, (w) => w.toLowerCase());

/** A pressure dial for the EBITDA miss. The numbered marks are the limits, at the miss that breaks them. */
export function PressureDial({ breaks, miss, disabled, onMiss }: { breaks: DealResult["breaks"]; miss: number; disabled: boolean; onMiss: (v: number) => void }) {
  const known = breaks.filter((b) => b.miss != null) as { name: string; miss: number }[];
  const [box, shown] = useGlide<SVGSVGElement>([miss, ...known.map((b) => b.miss)], { seconds: 0.3 });
  const first = known.length ? shown[1] : 100;
  const strain = first > 0 ? clamp(shown[0] / first) : 1, broken = known.length > 0 && miss >= known[0].miss;
  const numbers = spread(shown.slice(1), 5.4, -5, 104);

  function drag(e: React.PointerEvent) {
    if (disabled || !e.currentTarget.hasPointerCapture(e.pointerId) || !box.current) return;
    const r = box.current.getBoundingClientRect(), s = 400 / r.width;
    const turn = (Math.atan2((e.clientY - r.top) * s - 178, (e.clientX - r.left) * s - 200) * 180) / Math.PI;
    const value = ((turn - 135 + 720) % 360) / 2.7;
    const next = value > 116 ? 0 : Math.round(clamp(value, 0, DIAL_MAX));   // the gap at the bottom counts as zero or full
    if (next !== miss) onMiss(next);
  }

  return (
    <div className="gauge">
      <svg ref={box} viewBox="0 0 400 330" aria-hidden="true">
        <path className="ring" d={arc(0, 100, RING)} />
        {known.length > 0 && first < 99.9 && <path className="danger" d={arc(first, 100, RING)} />}
        {shown[0] > 0 && <path className="pressure" d={arc(0, shown[0], RING)} />}
        {[0, 20, 40, 60, 80, 100].map((v) => { const [x, y] = at(v, RING - 26); return <text key={v} x={x} y={+y + 4} textAnchor="middle">{v}</text>; })}
        <circle className="limit" cx="200" cy="178" r="72" />
        <circle className={broken ? "core burst" : "core"} cx="200" cy="178" r={72 * strain} />
        {broken && <path className="crack" d="M200 106l-9 13 14 8-8 12M249 231l-13-3 1-10M144 223l13 3 3-9" />}
        <text className={broken ? "big ink" : "big"} x="200" y="184" textAnchor="middle">{miss ? `−${miss}%` : "0%"}</text>
        <text className={broken ? "small ink" : "small"} x="200" y="206" textAnchor="middle">EBITDA miss</text>
        {known.map((b, i) => {
          const [x1, y1] = at(shown[i + 1], RING - 13), [x2, y2] = at(shown[i + 1], RING + 13), [x, y] = at(numbers[i], RING + 36);
          return (
            <g key={b.name} className={miss >= b.miss ? "notch gone" : "notch"}>
              <path d={`M${x1} ${y1}L${x2} ${y2}L${x} ${y}`} /><circle cx={x} cy={y} r="13" /><text x={x} y={+y + 5} textAnchor="middle">{i + 1}</text>
            </g>
          );
        })}
        <circle className="handle" cx={at(shown[0], RING)[0]} cy={at(shown[0], RING)[1]} r="15"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag} />
      </svg>
      <ol>
        {breaks.map((b) => {
          const gone = b.miss != null && miss >= b.miss;
          return (
            <li key={b.name} className={gone ? "gone" : ""}>
              <span>{b.name}</span>
              <b>{b.miss == null ? "Holds, even at a 95% miss" : b.miss === 0 ? "Broken already, with no miss" : gone ? `Broken. It went at −${b.miss.toFixed(1)}%` : `Holds. It goes at −${b.miss.toFixed(1)}%`}</b>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Sale money fills the most senior cup first. Only what spills over reaches the next one. */
export function RecoveryCups({ rows }: { rows: DealResult["recovery"] }) {
  const [frame, W] = useWidth();
  const [box, shown] = useGlide<SVGSVGElement>(rows.map((r) => clamp((r.share ?? 0) / 100)));
  const gap = W < 480 ? 16 : 40, w = (W - gap * 2 - 12) / 3, h = 104, drop = 30;
  const fills = ["loan", "unsecured", "equity"];
  return (
    <div className="chart cups" ref={frame}>
      <svg ref={box} viewBox={`0 0 ${W} ${h + drop * 2 + 22}`} aria-hidden="true">
        {rows.map((r, i) => {
          const x = 6 + i * (w + gap), top = 14 + i * drop, floor = top + h, full = (r.share ?? 100) >= 99.95, next = rows[i + 1];
          return (
            <g key={i}>
              <clipPath id={`cup-${i}`}><path d={`${glass(x, w, top, floor, 40)}Z`} /></clipPath>
              <g clipPath={`url(#cup-${i})`}><rect x={x} y={floor - (h - 8) * shown[i]} width={w} height={h} fill={`url(#fill-${fills[i]})`} /></g>
              <path className={r.owed > 0 ? "glass" : "glass empty"} d={glass(x, w, top, floor, 40)} />
              {full && next && rows.slice(i + 1).some((n) => n.paid > 0.5) && <path className="spill" d={`M${x + w - 8} ${top + 4}C${x + w + gap * 0.7} ${top - 10} ${x + w + gap + 14} ${top + 4} ${x + w + gap + 14} ${top + drop + 30}`} />}
            </g>
          );
        })}
      </svg>
      <ol>
        {rows.map((r) => (
          <li key={r.name}><span>{r.name}</span>
            <b>{r.share == null || r.owed <= 0 ? "None owed" : `${Math.round(r.share)}% back`}</b>
            {r.owed > 0 && <small>{million(r.paid)} of {million(r.owed)}</small>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- Sensitivity ---------- */

type HeatProps = {
  title: string; note: string; table: Table; rowName: string; columnName: string;
  row: (v: number) => string; column: (v: number) => string; show?: "irr" | "cover";
};
const BANDS = {
  irr: { cuts: [0, 10, 15, 20], words: ["Loss", "0 to 10%", "10 to 15%", "15 to 20%", "20% or more"] },
  cover: { cuts: [1, 1.2, 1.5, 2], words: ["Short of cash, under 1.00x", "1.00x to 1.20x", "1.20x to 1.50x", "1.50x to 2.00x", "2.00x or more"] },
};
/** A sensitivity table. Shade shows good or bad, and the number is always printed. Changes ripple out from the base case. */
export function HeatTable({ title, note, table, rowName, columnName, row, column, show = "irr" }: HeatProps) {
  const { cuts, words } = BANDS[show], level = (v: number) => cuts.filter((c) => v >= c).length;
  const home = show === "irr" ? 2 : 1;    // the column that holds the base case. Its row is always the middle one
  const [ripple, setRipple] = useState({ table, count: 0 });
  if (ripple.table !== table) setRipple({ table, count: ripple.count + 1 });
  return (
    <section className="panel soft">
      <h2>{title}</h2>
      <p className="lead">{note}</p>
      <div className="scroll">
        <table className={`ripples wave-${ripple.count % 2}`}>
          <thead>
            <tr><td /><th colSpan={table.columns.length} scope="colgroup">{columnName}</th></tr>
            <tr><th scope="col">{rowName}</th>{table.columns.map((c) => <th key={c} scope="col">{column(c)}</th>)}</tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => (
              <tr key={i}><th scope="row">{row(r)}</th>
                {table.cells[i].map((v, j) => {
                  const base = i === 2 && j === home, delay = { animationDelay: `${Math.hypot(i - 2, j - home) * 55}ms` };
                  return <td key={j} style={delay} className={v == null ? "" : `h${level(v)}${base ? " base" : ""}`}>
                    {v == null ? "n/a" : show === "irr" ? percent(v) : times(v, 2)}{base && <span className="sr"> (your deal)</span>}
                  </td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="shades">{words.map((w, i) => <li key={w}><span className={`h${i}`} />{w}</li>)}</ul>
    </section>
  );
}

/* ---------- Headline figures ---------- */

/** Two circles whose areas are in the true ratio. */
export function Ratio({ inner, outer, most, solid }: { inner: number; outer: number; most: number; solid: "inner" | "outer" }) {
  const [box, [a, b, m]] = useGlide<SVGSVGElement>([Math.max(inner, 0), Math.max(outer, 0), Math.max(most, 0.001)]);
  const r = (v: number) => 41 * Math.sqrt(Math.min(1, v / m));
  return (
    <svg ref={box} className="ratio" viewBox="0 0 88 88" aria-hidden="true">
      <circle className={solid === "outer" ? "full" : "line"} cx="44" cy={86 - r(b)} r={r(b)} />
      <circle className={solid === "inner" ? "full" : a < b ? "line on" : "line"} cx="44" cy={86 - r(a) - (solid === "outer" ? 3 : 0)} r={r(a)} />
    </svg>
  );
}
