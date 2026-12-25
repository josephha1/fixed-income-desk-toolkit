/**
 * JH, drawn as two candlesticks. The J is a candle whose body curls into a hook,
 * the H is the candle next to it, and the bar between them is a rising line.
 * The first color follows the text. The second is lime, or the same as the first with `plain`.
 */
export default function Logo({ size = 28, plain = false }: { size?: number; plain?: boolean }) {
  return (
    <svg className={plain ? "logo plain" : "logo"} viewBox="0 0 96 100" width={(size * 96) / 100} height={size} aria-hidden="true"
      style={{ "--wick": size < 40 ? 6.5 : 5 } as React.CSSProperties}>
      <path className="wick" d="M46 4V20M81 4V16M81 76V96" />
      <path className="rise" d="M46 57L81 36" />
      <path className="h" d="M81 22V68" />
      <path className="j" d="M46 26V69A17 17 0 0 1 12 69V66" />
    </svg>
  );
}
