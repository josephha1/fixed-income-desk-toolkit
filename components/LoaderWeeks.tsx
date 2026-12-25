import { formatYield } from "@/lib/format";

export type Week = [open: number, high: number, low: number, close: number]; // of the 10-year yield

const STEP = 24, SMALL = 12, TALL = 200; // room for a week, width of a small candle, height of the scale

/** The past weeks, small and faint. Filled when the yield rose over the week, hollow when it fell. */
export default function LoaderWeeks({ weeks }: { weeks: Week[] }) {
  const top = Math.max(...weeks.map((week) => week[1])), bottom = Math.min(...weeks.map((week) => week[2]));
  const y = (level: number) => ((top - level) / (top - bottom)) * TALL;
  const paths = { wicks: "", up: "", down: "" };
  weeks.forEach(([open, high, low, close], i) => {
    const x = (i + 0.5) * STEP, from = y(Math.max(open, close)), tall = Math.max(1, y(Math.min(open, close)) - from), r = Math.min(3, tall / 2);
    const n = (value: number) => +value.toFixed(1);
    paths.wicks += `M${x} ${n(y(high))}V${n(y(low))}`;
    paths[close >= open ? "up" : "down"] += `M${n(x - SMALL / 2 + r)} ${n(from)}h${n(SMALL - 2 * r)}q${n(r)} 0 ${n(r)} ${n(r)}v${n(tall - 2 * r)}q0 ${n(r)} ${n(-r)} ${n(r)}h${n(2 * r - SMALL)}q${n(-r)} 0 ${n(-r)} ${n(-r)}v${n(2 * r - tall)}q0 ${n(-r)} ${n(r)} ${n(-r)}z`;
  });
  const levels = Array.from({ length: 40 }, (_, i) => i / 4).filter((level) => level > bottom && level < top);
  return (
    <div className="loader-past">
      {levels.map((level) => <p key={level} style={{ top: `${(y(level) / TALL) * 100}%` }}>{formatYield(level)}</p>)}
      <div>
        <svg viewBox={`0 0 ${weeks.length * STEP} ${TALL}`}><path d={paths.wicks} /><path className="up" d={paths.up} /><path className="down" d={paths.down} /></svg>
      </div>
    </div>
  );
}
