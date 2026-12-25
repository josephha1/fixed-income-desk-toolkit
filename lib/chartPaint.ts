// Draws the big chart on a canvas. It runs for every frame, so it only draws what is on screen.
import { formatLevel, type Period, type Unit } from "./candles";
import { candleOn, change, daysBetween, lasting, placeOf, type Candle, type Mark } from "./chartMath";
import type { Event } from "./chartLines";
import type { Span } from "./chartView";
import { formatBp, formatDate } from "./format";
import { RECESSIONS } from "./recessions";

export const EDGE = { top: 44, bottom: 30 };
export const axisWidth = (width: number) => (width < 600 ? 58 : 84);

// The same colours as app/globals.css
const LIME = "#b7e32e", WHITE = "#ffffff", INK = "#06291c", GRID = "#0f3b29", DEEP = "#0b3424", LANE = "#17503a", LINE = "#2f6b52", SAGE = "#7fc0a2", QUIET = "#a9c6b6";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** An event and the candle it falls in. */
export type Flag = { event: Event; i: number };
export type Scene = {
  width: number; height: number; font: string;
  span: Span; low: number; high: number;
  candles: Candle[]; unit: Unit; period: Period;
  /** How many candles may be seen, and the one that is still being made in a replay. */
  whole: number; growing: Candle | null;
  averages: (number | null)[][]; flags: Flag[]; marks: Mark[];
  cursor: number | null; pointerY: number | null;
  /** While a chart changes: 0 is the old picture, 1 the new one. `old` holds the old heights, counted from the right. */
  blend: number; old: Float32Array; drawn: Float32Array;
};

const limit = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => 1 - (1 - t) ** 3;

/** What a candle is called on the axis. */
export function shortName(candle: Candle, period: Period): string {
  const year = candle.end.slice(0, 4), month = Number(candle.end.slice(5, 7));
  return period === "week" ? formatDate(candle.end) : period === "month" ? `${MONTHS[month - 1]} ${year}` : period === "quarter" ? `Q${Math.ceil(month / 3)} ${year}` : year;
}

/** The change between two numbers, as text. */
export function sizeText(from: number, to: number, unit: Unit): string {
  const size = change(from, to, unit);
  return unit === "index" ? `${size > 0 ? "+" : size < 0 ? "−" : ""}${Math.abs(size).toFixed(2)}` : formatBp(size);
}

/** A round distance between grid lines, and the decimals it needs. */
function gridStep(span: number, rows: number, unit: Unit) {
  const rough = span / rows, power = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  return { step, digits: Math.max(unit === "bp" ? 0 : 2, -Math.floor(Math.log10(step) + 1e-9)) };
}

/** Dates under the chart: years, quarters, months or single candles, whichever fits. Returns null for a candle without a date. */
function dateMarks(slot: number, period: Period) {
  const year = { week: 52.18, month: 12, quarter: 4, year: 1 }[period] * slot; // pixels
  const fits = (perYear: number) => year / perYear >= 64;
  if (period === "week" && fits(52.18)) return (c: Candle) => `${MONTHS[Number(c.end.slice(5, 7)) - 1]} ${Number(c.end.slice(8))}`;
  const months = [1, 3, 6].find((n) => fits(12 / n) && (period === "week" || period === "month" || (period === "quarter" && n > 1)));
  const years = [1, 2, 5, 10, 20].find((n) => fits(1 / n)) ?? 20;
  const key = (c: Candle) => { const y = Number(c.start.slice(0, 4)), m = Number(c.start.slice(5, 7)) - 1; return months ? Math.floor((y * 12 + m) / months) : Math.floor(y / years); };
  return (c: Candle, before: Candle | undefined) => {
    if (!before || key(c) === key(before)) return null;
    const month = Number(c.start.slice(5, 7)) - 1;
    return !months || month === 0 ? c.start.slice(0, 4) : MONTHS[month];
  };
}

export function paint(ctx: CanvasRenderingContext2D, s: Scene) {
  const right = s.width - axisWidth(s.width), floor = s.height - EDGE.bottom, tall = floor - EDGE.top, phone = s.width < 600;
  const slot = right / (s.span.to - s.span.from), half = s.height / 2;
  const x = (place: number) => (place - s.span.from) * slot;
  const y = (value: number) => floor - ((value - s.low) / (s.high - s.low)) * tall;
  const seen = s.whole + (s.growing ? 1 : 0);
  const first = Math.max(0, Math.floor(s.span.from)), last = Math.min(seen, Math.ceil(s.span.to)) - 1;
  const text = (size = 12, weight = 400) => { ctx.font = `${weight} ${size}px ${s.font}`; };

  /** Words on a small solid shape, so they can be read on top of candles. */
  function tag(words: string, at: number, top: number, align: "left" | "center" | "right", fill: string, color: string, stroke = "") {
    const wide = ctx.measureText(words).width + 14, left = align === "left" ? at : align === "right" ? at - wide : at - wide / 2;
    ctx.beginPath(); ctx.roundRect(left, top, wide, 22, 9); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.fillStyle = color; ctx.textAlign = "left"; ctx.fillText(words, left + 7, top + 11.5);
  }

  ctx.clearRect(0, 0, s.width, s.height);
  ctx.textBaseline = "middle"; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, right, s.height); ctx.clip();

  // Recessions
  const from = s.candles[0].start, until = s.candles[s.whole - 1]?.end ?? from;
  for (const [start, end] of RECESSIONS) {
    if (end < from || start > until) continue;
    const a = Math.max(0, x(placeOf(s.candles, start))), b = Math.min(right, x(placeOf(s.candles, end < until ? end : until)));
    if (b <= a) continue;
    ctx.fillStyle = DEEP; ctx.beginPath(); ctx.roundRect(a, EDGE.top - 6, b - a, tall + 6, Math.min(18, (b - a) / 2)); ctx.fill();
    text(12);
    if (b - a > 82) { ctx.fillStyle = QUIET; ctx.textAlign = "left"; ctx.fillText("Recession", a + 10, floor - 12); }
  }

  // Grid
  const { step, digits } = gridStep(s.high - s.low, tall / (phone ? 62 : 78), s.unit), levels: number[] = [];
  for (let n = Math.ceil(s.low / step); n * step <= s.high; n++) levels.push(n * step);
  ctx.lineWidth = 1;
  for (const level of levels) {
    ctx.strokeStyle = Math.abs(level) < step / 100 ? SAGE : GRID;
    ctx.beginPath(); ctx.moveTo(0, y(level)); ctx.lineTo(right, y(level)); ctx.stroke();
  }

  // The column under the pointer
  if (s.cursor != null && slot > 5) {
    ctx.fillStyle = LANE; ctx.beginPath(); ctx.roundRect(x(s.cursor), EDGE.top - 6, slot, tall + 6, Math.min(16, slot / 2)); ctx.fill();
  }

  // Poles of the flags
  const flags = s.flags.filter((flag) => flag.i < s.whole && flag.i >= first - 1 && flag.i <= last + 1), lit = flags.find((flag) => flag.i === s.cursor);
  for (const { i } of flags) {
    ctx.strokeStyle = i === s.cursor ? LIME : LINE; ctx.lineWidth = i === s.cursor ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x(i + 0.5), 20); ctx.lineTo(x(i + 0.5), Math.max(24, y(s.candles[i].high) - 7)); ctx.stroke();
  }

  // Candles. Each kind is one path, which stays fast with a thousand of them.
  const body = Math.max(1, Math.min(58, slot * 0.66)), thin = body < 4.5, wick = Math.min(2, Math.max(0.8, slot * 0.4));
  const paths = { upWick: new Path2D(), up: new Path2D(), downWick: new Path2D(), down: new Path2D() };
  for (let i = first; i <= last; i++) {
    const c = i === s.whole ? s.growing! : s.candles[i], at = [y(c.open), y(c.high), y(c.low), y(c.close)], k = (last - i) * 4;
    if (s.blend < 1) {
      // The change runs through the chart from left to right, like a wave.
      const t = ease(limit(s.blend * 1.8 - (last > first ? (i - first) / (last - first) : 1) * 0.8)), start = at[0];
      const known = k < s.old.length;
      if (!known && !t) { s.drawn.fill(0.5, k, k + 4); continue; }
      for (let n = 0; n < 4; n++) { const was = known ? floor - s.old[k + n] * tall : start; at[n] = was + (at[n] - was) * t; }
    }
    for (let n = 0; n < 4; n++) s.drawn[k + n] = (floor - at[n]) / tall;
    const middle = x(i + 0.5), kind = c.close >= c.open ? "up" : "down", top = Math.min(at[0], at[3]), size = Math.max(1.5, Math.abs(at[0] - at[3]));
    if (thin) { // too small for rounded corners: two plain bars, which draw fastest
      paths[kind].rect(middle - body / 2, top, body, size);
      paths[kind].rect(middle - wick / 2, at[1], wick, Math.max(1, at[2] - at[1]));
      continue;
    }
    paths[`${kind}Wick`].moveTo(middle, at[1]); paths[`${kind}Wick`].lineTo(middle, at[2]);
    paths[kind].roundRect(middle - body / 2, top, body, size, Math.min(body / 2, size / 2, 9));
  }
  if (!thin) { ctx.lineWidth = wick; ctx.strokeStyle = WHITE; ctx.stroke(paths.downWick); ctx.strokeStyle = LIME; ctx.stroke(paths.upWick); }
  ctx.fillStyle = thin ? WHITE : INK; ctx.fill(paths.down);
  if (!thin) { ctx.strokeStyle = WHITE; ctx.lineWidth = 1.6; ctx.stroke(paths.down); }
  ctx.fillStyle = LIME; ctx.fill(paths.up);

  // Averages: a solid line for the short one, dashes for the long one
  s.averages.forEach((values, n) => {
    const line = new Path2D();
    let down = false;
    for (let i = Math.max(0, first - 1); i <= Math.min(s.whole - 1, last + 1); i++) {
      const value = values[i];
      if (value == null) continue;
      if (down) line.lineTo(x(i + 0.5), y(value)); else line.moveTo(x(i + 0.5), y(value));
      down = true;
    }
    ctx.setLineDash(n ? [7, 7] : []);
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(line);
    ctx.strokeStyle = n ? WHITE : SAGE; ctx.lineWidth = 2.5; ctx.stroke(line);
  });
  ctx.setLineDash([]);

  // The newest close, carried across to the axis
  const newest = s.growing ?? s.candles[s.whole - 1], newestY = y(newest.close), inView = newestY > EDGE.top - 8 && newestY < floor + 8 && s.blend === 1;
  if (inView) {
    ctx.strokeStyle = LIME; ctx.lineWidth = 1.25; ctx.setLineDash([2, 6]);
    ctx.beginPath(); ctx.moveTo(Math.max(0, x(s.whole)), newestY); ctx.lineTo(right, newestY); ctx.stroke(); ctx.setLineDash([]);
  }

  // Flags. A name is written when it does not touch the next flag.
  text(12);
  let free = -Infinity;
  flags.forEach(({ event, i }, n) => {
    const at = x(i + 0.5), next = flags[n + 1] ? x(flags[n + 1].i + 0.5) - 12 : right, wide = ctx.measureText(event.name).width;
    ctx.beginPath(); ctx.arc(at, 14, 5, 0, 7); ctx.fillStyle = INK; ctx.fill(); ctx.strokeStyle = QUIET; ctx.lineWidth = 1.75; ctx.stroke();
    if (i !== s.cursor && at + 11 > free && at + 11 + wide < next) { ctx.fillStyle = QUIET; ctx.textAlign = "left"; ctx.fillText(event.name, at + 11, 14.5); free = at + 20 + wide; }
  });

  // Two marks and the change between them
  if (s.marks.length) {
    const [a, b] = s.marks.map((mark) => ({ ...mark, x: x(candleOn(s.candles, mark.date) + 0.5), y: y(mark.value) }));
    if (b) {
      ctx.fillStyle = "rgb(183 227 46 / 0.16)"; ctx.beginPath(); ctx.roundRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y), 6); ctx.fill();
      ctx.strokeStyle = LIME; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (const mark of b ? [a, b] : [a]) { ctx.beginPath(); ctx.arc(mark.x, mark.y, 7, 0, 7); ctx.fillStyle = LIME; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke(); }
    if (b) {
      const [before, after] = a.date <= b.date ? [a, b] : [b, a];
      text(13, 700);
      const words = `${sizeText(before.value, after.value, s.unit)}, ${lasting(daysBetween(before.date, after.date))}`, wide = ctx.measureText(words).width / 2 + 10;
      const above = Math.min(a.y, b.y) - 34;
      tag(words, Math.max(wide, Math.min(right - wide, (a.x + b.x) / 2)), above > EDGE.top ? above : Math.min(floor - 26, Math.max(a.y, b.y) + 14), "center", LIME, INK, INK);
    }
  }

  // Crosshair
  const read = s.cursor != null ? (s.cursor === s.whole ? s.growing : s.candles[s.cursor]) : null;
  const level = s.pointerY != null ? Math.max(EDGE.top - 6, Math.min(floor, s.pointerY)) : read ? y(read.close) : 0;
  if (read) {
    const middle = x(s.cursor! + 0.5);
    ctx.strokeStyle = QUIET; ctx.lineWidth = 1; ctx.setLineDash([3, 5]);
    ctx.beginPath(); ctx.moveTo(0, level); ctx.lineTo(right, level); ctx.moveTo(middle, lit ? 20 : EDGE.top - 6); ctx.lineTo(middle, floor); ctx.stroke(); ctx.setLineDash([]);
  }
  if (lit) {
    const at = x(lit.i + 0.5), left = at < right - ctx.measureText(lit.event.name).width - 40;
    ctx.beginPath(); ctx.arc(at, 14, 8, 0, 7); ctx.fillStyle = LIME; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    text(12, 700); tag(lit.event.name, left ? at + 13 : at - 13, 3, left ? "left" : "right", LIME, INK, INK);
  }
  ctx.restore();

  // Prices on the right
  text(12); ctx.fillStyle = QUIET; ctx.textAlign = "left";
  const near = (a: number, b: number) => Math.abs(a - b) < 17;
  const price = (value: number) => s.unit === "percent" ? `${value.toFixed(digits)}%` : s.unit === "bp" ? `${value.toFixed(digits)} bp`.replace("-", "−") : value.toFixed(digits);
  for (const value of levels) if (!(inView && near(y(value), newestY)) && !(read && near(y(value), level))) ctx.fillText(price(Math.abs(value) < step / 100 ? 0 : value), right + 9, y(value));
  if (inView && !(read && near(newestY, level))) { text(12, 600); tag(formatLevel(newest.close, s.unit), right + 2, newestY - 11, "left", LIME, INK); }
  if (read) { text(12, 600); tag(formatLevel(s.low + ((floor - level) / tall) * (s.high - s.low), s.unit), right + 2, level - 11, "left", WHITE, INK); }

  // Dates under the chart. The one on the far left always says which year it is.
  const label = dateMarks(slot, s.period);
  text(12); ctx.textAlign = "center";
  let year = "";
  for (let i = first; i <= Math.min(s.candles.length - 1, Math.floor(s.span.to)); i++) {
    if (i >= seen) break;
    const words = label(s.candles[i], s.candles[i - 1]), middle = x(i + 0.5);
    if (!words || middle > right - 16 || middle < 76 && words.length !== 4 || middle < 18) continue;
    if (words.length === 4 && middle < 110) year = words;
    ctx.fillStyle = words.length === 4 ? WHITE : QUIET; ctx.fillText(words, middle, floor + 17);
  }
  if (!year && last >= first) { ctx.fillStyle = WHITE; ctx.textAlign = "left"; ctx.fillText(s.candles[first].end.slice(0, 4), phone ? 8 : 16, floor + 17); }
  if (read) {
    const words = shortName(read, s.period), wide = ctx.measureText(words).width / 2 + 12;
    text(12, 600); tag(words, Math.max(wide, Math.min(right - wide, x(s.cursor! + 0.5))), floor + 5, "center", WHITE, INK);
  }
}
