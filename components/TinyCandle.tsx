import type { Figure } from "@/lib/live";

const TALL = 26, ROOM = 3; // pixels: the tallest candle, and the space kept above and below it

const inBp = (n: number, unit: string) => (unit === "bp" ? n : n * 100);

/** One scale for a group of small candles, in pixels for each basis point, so that a taller candle moved more. */
export function candleScale(figures: Pick<Figure, "week">[]) {
  return Math.min(5, TALL / Math.max(1, ...figures.flatMap(({ week: w }) => (w ? [inBp(w.high - w.low, w.unit)] : []))));
}

/** This week as one small candle: filled when the close is above the open, hollow when it is below. */
export default function TinyCandle({ week, scale }: { week: NonNullable<Figure["week"]>; scale: number }) {
  const { open, high, low, close, unit } = week, middle = (high + low) / 2;
  const y = (n: number) => TALL / 2 + ROOM + inBp(middle - n, unit) * scale;
  const body = Math.max(2, Math.abs(y(open) - y(close))), top = (y(open) + y(close) - body) / 2;
  return (
    <svg className={`tiny ${close >= open ? "up" : "down"}`} width="11" height={TALL + 2 * ROOM} aria-hidden="true">
      <line x1="5.5" x2="5.5" y1={y(high)} y2={y(low)} />
      <rect x="1" width="9" y={top} height={body} rx={Math.min(3, body / 2)} />
    </svg>
  );
}
