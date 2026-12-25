// The pictures of "Today's stories". Each one is a photograph cut to the shape of real numbers, with the numbers drawn on
// top. They are plain SVG and CSS from the server, so they add no script to the page. Everything is placed in percent
// of the picture, so one drawing fits a phone and a wide screen.
import { IMAGES, type ImageName } from "@/lib/images";
import type { Bar } from "@/lib/home";

type Spot = [across: number, down: number]; // both 0 to 100, from the top left corner

const at = (n: number) => `${Math.round(n * 100) / 100}%`;
/** Puts numbers on the picture: `high` lands at `top` and `low` at `bottom`. */
export const scale = (low: number, high: number, top = 8, bottom = 70) => (v: number) => bottom - ((v - low) / (high - low || 1)) * (bottom - top);

/** The photograph, cut along the edge. Without a lower edge it reaches down to the ground. */
function Cut({ image, edge, under = [[100, 100], [0, 100]] }: { image: ImageName; edge: Spot[]; under?: Spot[] }) {
  return (
    <div className="cut" style={{ clipPath: `polygon(${[...edge, ...under].map(([x, y]) => `${at(x)} ${at(y)}`).join()})` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={IMAGES[image].src} alt="" loading="lazy" />
    </div>
  );
}

/** Candles, evenly spaced. Filled when the close is above the open, hollow when it is below. */
export function Bars({ bars, y, width = 0.64 }: { bars: Bar[]; y: (v: number) => number; width?: number }) {
  const slot = 100 / bars.length;
  return bars.map(([name, open, high, low, close], i) => {
    const x = at(slot * (i + 0.5)), top = y(Math.max(open, close));
    return (
      <g key={name} className={close >= open ? "up" : "down"}>
        <line x1={x} x2={x} y1={at(y(high))} y2={at(y(low))} />
        <rect x={at(slot * (i + 0.5 - width / 2))} width={at(slot * width)} y={at(top)} height={at(Math.max(0.6, y(Math.min(open, close)) - top))} rx={bars.length > 20 ? 3 : 9} />
      </g>
    );
  });
}

const HALF = 15; // half the width that must be clear around a pebble, in percent
const GROUND = 86; // the dark ground hides what is lower than this

/** The key number, on a pebble. It floats where there is the most room: on the photograph under `edge`, or in the open above `sky`. */
function Fact({ edge, floor = [[0, GROUND], [100, GROUND]], sky = edge, value, children }: {
  edge: Spot[]; floor?: Spot[]; sky?: Spot[]; value: string; children: React.ReactNode;
}) {
  const near = (line: Spot[], across: number) => line.filter(([x], i) => Math.abs(x - across) <= HALF || line.length < 3 && i >= 0).map(([, d]) => d);
  let best = { across: 50, top: 0, bottom: 0 };
  for (let across = HALF + 2; across <= 68; across++) { // the right side can be covered by the floating dock
    const inside = { across, top: Math.max(...near(edge, across)), bottom: Math.min(...near(floor, across)) };
    const above = { across, top: 0, bottom: Math.min(...near(sky, across)) };
    for (const room of [inside, above]) if (room.bottom - room.top > best.bottom - best.top) best = room;
  }
  return <div className="fact" style={{ "--across": at(best.across), top: at((best.top + best.bottom) / 2) } as React.CSSProperties}><b>{value}</b><span>{children}</span></div>;
}
/** The top (2) or the bottom (3) of every wick, so that the pebble covers no candle. */
const wicks = (bars: Bar[], y: (v: number) => number, end: 2 | 3): Spot[] => bars.map((b, i) => [(100 / bars.length) * (i + 0.5), y(b[end])]);

/** Closing numbers as an edge, from the left side of the picture to the right side. */
function closes(bars: Bar[], y: (v: number) => number): Spot[] {
  const slot = 100 / bars.length;
  return [[0, y(bars[0][1])], ...bars.map((b, i): Spot => [slot * (i + 0.5), y(b[4])]), [100, y(bars[bars.length - 1][4])]];
}

/** A year of weekly candles. The hill under them ends at each week's close. */
export function RangePicture({ image, bars, low, high, value, children }: { image: ImageName; bars: Bar[]; low: number; high: number; value: string; children: React.ReactNode }) {
  const y = scale(low, high), edge = closes(bars, y);
  return (
    <>
      <Cut image={image} edge={edge} />
      <svg aria-hidden="true"><Bars bars={bars} y={y} /></svg>
      <Fact edge={wicks(bars, y, 3)} sky={wicks(bars, y, 2)} value={value}>{children}</Fact>
    </>
  );
}

/** One candle for each maturity, with its name above it. */
export function MovePicture({ image, bars, value, children }: { image: ImageName; bars: Bar[]; value: string; children: React.ReactNode }) {
  const y = scale(Math.min(...bars.map((b) => b[3])), Math.max(...bars.map((b) => b[2])), 16), edge = closes(bars, y), slot = 100 / bars.length;
  return (
    <>
      <Cut image={image} edge={edge} />
      <svg aria-hidden="true">
        <Bars bars={bars} y={y} width={0.28} />
        {bars.map(([label, , high], i) => <text key={label} x={at(slot * (i + 0.5))} y={at(y(high))} dy="-10" textAnchor="middle">{label}</text>)}
      </svg>
      <Fact edge={wicks(bars, y, 3)} sky={wicks(bars, y, 2).map(([x, d]) => [x, d - 14])} value={value}>{children}</Fact>
    </>
  );
}

/** Two yields over a year. The photograph fills the gap between them, which is the inflation the market has priced in. */
export function GapPicture({ image, weeks, value, children }: { image: ImageName; weeks: [ordinary: number, real: number][]; value: string; children: React.ReactNode }) {
  const all = weeks.flat(), y = scale(Math.min(...all), Math.max(...all), 6, 80), step = 100 / (weeks.length - 1);
  const top = weeks.map(([v], i): Spot => [step * i, y(v)]), bottom = weeks.map(([, v], i): Spot => [step * i, y(v)]);
  const path = (line: Spot[]) => "M" + line.map(([a, d]) => `${a.toFixed(2)} ${d.toFixed(2)}`).join("L");
  return (
    <>
      <Cut image={image} edge={top} under={[...bottom].reverse()} />
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path d={path(top)} /><path d={path(bottom)} /></svg>
      <Fact edge={top} floor={bottom} value={value}>{children}</Fact>
    </>
  );
}

/** One step up for each headline, from the first day in the list to the last. */
export function StepsPicture({ image, days, children }: { image: ImageName; days: string[]; children: React.ReactNode }) {
  const time = days.map((d) => Date.parse(d)), first = time[0], span = time[time.length - 1] - first || 1;
  const x = (t: number) => 3 + ((t - first) / span) * 91, y = scale(0, days.length, 9, 84);
  const edge: Spot[] = [[0, y(0)], ...time.flatMap((t, i): Spot[] => [[x(t), y(i)], [x(t), y(i + 1)]]), [100, y(days.length)]];
  return (
    <>
      <Cut image={image} edge={edge} />
      <svg aria-hidden="true">{time.map((t, i) => <circle key={i} cx={at(x(t))} cy={at(y(i + 1))} r={i === days.length - 1 ? 9 : 4} />)}</svg>
      <Fact edge={edge} value={String(days.length)}>{children}</Fact>
    </>
  );
}

/** One large candle with its four numbers named, and a hollow one beside it. */
export function CandleKey() {
  return (
    <svg className="candle-key" viewBox="0 0 424 196" role="img" aria-label="A filled candle. The top of the thin line is the high, the top of the body is the close, the bottom of the body is the open and the bottom of the line is the low. In a hollow candle the open is at the top and the close is at the bottom.">
      <g className="up"><line x1="48" x2="48" y1="12" y2="184" /><rect x="22" y="58" width="52" height="86" rx="12" /></g>
      <g className="down"><line x1="396" x2="396" y1="34" y2="176" /><rect x="370" y="62" width="52" height="74" rx="12" /></g>
      <path d="M58 12H94M84 58H94M84 144H94M58 184H94M360 62H350M360 136H350" />
      <text x="102" y="17">High of the week</text><text x="102" y="63">Close, its last number</text>
      <text x="102" y="149">Open, the last number</text><text x="102" y="165">of the week before</text><text x="102" y="189">Low of the week</text>
      <text x="342" y="67" textAnchor="end">Open</text><text x="342" y="141" textAnchor="end">Close</text>
    </svg>
  );
}
