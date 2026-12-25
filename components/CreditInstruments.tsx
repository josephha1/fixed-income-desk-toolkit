"use client";

// The two drawings of the credit page: a stack of coins for a borrowing cost, and a dial for the distress index.
import { useMemo, useRef } from "react";
import { useWidth } from "@/lib/chart";
import { exactPercent } from "@/lib/credit";
import { mixList, useFirstDraw, useGlide } from "@/lib/glide";

const COIN = 0.25, MOST = 13.5; // percent: the height of one coin, and of the tallest stack that fits

/** A small, steady shift to the side for each coin, so that the stack looks stacked by hand. Heights are never shifted. */
const nudge = (n: number) => 5 * Math.sin(n * 2.4) * Math.cos(n * 0.7);

/** The Treasury yield and the spread as one stack of coins. The height of the stack is the borrowing cost, to scale. */
export function CoinStack({ base, extra, note, record }: { base: number; extra: number; note: string; record: { spread: number; name: string } }) {
  const box = useRef<HTMLDivElement>(null), W = useWidth(box, 520), narrow = W < 460;
  const target = useMemo(() => [base, extra], [base, extra]);
  const [lower, upper] = useGlide<(number | null)[]>(target, mixList, box, { ms: 500 }) as number[];
  const drawn = useFirstDraw(box, 1.3) ?? 1;

  const H = narrow ? 430 : 560, floor = H - 36, tall = floor - (narrow ? 84 : 124); // room for the total above the tallest stack
  const rx = narrow ? Math.min(78, W * 0.225) : 118, ry = rx * 0.2, cx = rx + 12;
  const y = (percent: number) => floor - (percent / MOST) * tall;
  const [a, b] = [lower * drawn, (lower + upper) * drawn];

  /** Whole coins, then one thin coin for what is left, so the top is exactly at the number. */
  const coins = (from: number, to: number, kind: string, start: number) => {
    const count = Math.ceil((to - from) / COIN - 1e-6);
    return Array.from({ length: Math.max(0, count) }, (_, i) => {
      const under = y(from + i * COIN), over = y(Math.min(to, from + (i + 1) * COIN)), left = cx - rx + nudge(start + i);
      return (
        <g key={`${kind}${i}`} className={kind}>
          <path d={`M${left} ${over}V${under}a${rx} ${ry} 0 0 0 ${2 * rx} 0V${over}`} />
          <ellipse cx={left + rx} cy={over} rx={rx} ry={ry} />
        </g>
      );
    });
  };
  const side = cx + rx + (narrow ? 14 : 26);
  const highest = y(base + record.spread), clear = y(b) - highest > (narrow ? 96 : 134); // the big number needs room under the record
  const label = (from: number, to: number, name: string, value: number, small?: string) => {
    const middle = (y(from) + y(to)) / 2;
    return (
      <g className="cr-tag">
        <path d={`M${side} ${y(to)}h8V${y(from)}h-8M${side + 8} ${middle}h${narrow ? 8 : 18}`} />
        <text x={side + (narrow ? 24 : 38)} y={middle - 4}>{name}</text>
        <text className="cr-tag-value" x={side + (narrow ? 24 : 38)} y={middle + 21}>{exactPercent(value)}</text>
        {small && <text x={side + (narrow ? 24 : 38)} y={middle + 42}>{small}</text>}
      </g>
    );
  };

  return (
    <div className="cr-stack" ref={box}>
      <svg width={W} height={H} role="img" aria-label={`A stack of coins. ${exactPercent(base)} is what the US government pays, ${exactPercent(extra)} is the spread, and together they are ${exactPercent(base + extra)}.`}>
        <ellipse className="cr-shadow" cx={cx} cy={floor + 6} rx={rx + 12} ry={ry + 6} />
        <g className="cr-record" style={{ opacity: clear ? 1 : 0 }}>
          <ellipse cx={cx} cy={highest} rx={rx} ry={ry} />
          <text x={side} y={highest - 3}>With the spread</text><text x={side} y={highest + 15}>of {record.name}</text>
        </g>
        {coins(0, a, "cr-coin base", 0)}
        {coins(a, b, "cr-coin extra", 40)}
        {drawn > 0.98 && <>{label(0, a, narrow ? "Government" : "The US government pays", base, note)}{label(a, b, "The spread", extra)}</>}
        <text className="cr-total" x={cx - rx} y={y(b) - ry - 16}>{exactPercent(Math.round(b * 1000) / 1000)}</text>
      </svg>
    </div>
  );
}

const R = 250, MID = 290, FLOOR = 290;
const on = (value: number, r: number) => [MID - r * Math.cos(Math.PI * value), FLOOR - r * Math.sin(Math.PI * value)].map((n) => n.toFixed(1)).join(" ");

/** The distress index as a dial from 0 to 1, with the calmest and the worst week marked on the rim. */
export function Dial({ value, calmest, worst, children }: { value: number; calmest: number; worst: number; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const target = useMemo(() => [value, calmest, worst], [value, calmest, worst]);
  const [now, low, high] = useGlide<(number | null)[]>(target, mixList, box, { ms: 700 }) as number[];
  const at = now * (useFirstDraw(box, 1.1) ?? 1);
  return (
    <div className="cr-dial" ref={box}>
      <svg viewBox="-14 -14 608 344" aria-hidden="true">
        <path className="cr-rim" d={`M${on(0, R)}A${R} ${R} 0 0 1 ${on(1, R)}`} />
        <path className="cr-fill" d={`M${on(0, R)}A${R} ${R} 0 0 1 ${on(Math.max(0.001, at), R)}`} />
        {[low, high].map((v, i) => <path key={i} className="cr-edge" d={`M${on(v, R + 31)}L${on(v, R + 50)}`} />)}
        <circle className="cr-bead" r="33" transform={`translate(${on(at, R)})`} />
      </svg>
      <div className="cr-dial-text">{children}</div>
      <p className="cr-dial-ends"><span>0 is calm</span><span>1 is severe distress</span></p>
    </div>
  );
}
