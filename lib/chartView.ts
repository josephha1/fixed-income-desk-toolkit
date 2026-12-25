// The part of the history that is on screen. The big chart and the river under it share one view, so they always agree.
// Positions are counted in candles: candle 0 fills the space from 0 to 1.

export type Span = { from: number; to: number };
export type View = ReturnType<typeof createView>;

export const FEWEST = 4; // candles on screen when fully zoomed in
const THROW = 0.3;   // seconds. A thrown chart glides on for longer when this is larger.
const RUBBER = 0.3;  // how far the chart follows a pull past its end

export const widthOf = (span: Span) => span.to - span.from;
/** The newest n of `count` candles, with some empty space on the right. */
export const newestOf = (count: number, n: number, air = 0.03): Span => ({ from: count - n, to: count + (n * air) / (1 - air) });

/** Part of the way from a to b. A zoom keeps one point still and changes by equal ratios, so it feels even all the way. */
export function between(a: Span, b: Span, share: number): Span {
  const start = widthOf(a), ratio = widthOf(b) / start;
  if (Math.abs(ratio - 1) < 0.001) return { from: a.from + (b.from - a.from) * share, to: a.to + (b.to - a.to) * share };
  const still = (a.from * ratio - b.from) / (ratio - 1), width = start * ratio ** share;
  const from = still - ((still - a.from) / start) * width;
  return { from, to: from + width };
}

export function createView() {
  const watchers = new Set<(span: Span, resting: boolean) => void>();
  let now: Span = { from: 0, to: FEWEST }, goal = now;
  let pace = 0.1;       // seconds. The view covers most of the way to its goal in two or three of these.
  let count = FEWEST;   // candles there are
  let air = 0.03;       // empty space after the newest candle, as a share of the width
  let room = 0;         // in a replay: how many candles have room on screen before there are that many
  let moving = false, held = false;
  let wake = () => {};  // starts the frame loop of the big chart

  const tell = () => watchers.forEach((watch) => watch(now, now === goal && !held));
  const widest = () => Math.max(count, room) / (1 - air);
  function within({ from, to }: Span): Span {
    const width = Math.min(widest(), Math.max(to - from, Math.min(FEWEST, widest())));
    const start = Math.max(0, Math.min(from, count - width * (1 - air)));
    return { from: start, to: start + width };
  }
  function go(span: Span, seconds: number) {
    goal = within(span); pace = seconds; held = false;
    if (!moving) now = goal;
    tell(); wake();
  }

  return {
    now: () => now,
    goal: () => goal,
    count: () => count,
    /** The newest n candles, with a little air on the right. */
    newest: (n: number): Span => within(newestOf(count, n, air)),
    /** True when the newest candle is, or soon will be, on screen. */
    atEnd: () => goal.to >= count,
    /** New candles, so a new scale. The view jumps there, and the big chart moves its candles over. */
    reset(candles: number, span: Span, space = 0.03, least = 0) { count = candles; air = space; room = least; now = goal = within(span); held = false; tell(); wake(); },
    /** One more candle in a replay. The view goes along when it was at the end. */
    follow(candles: number) {
      const along = goal.to >= count && !held, width = widthOf(goal);
      count = candles;
      if (along) go({ from: count - width * (1 - air), to: count + width * air }, 0.2); else tell();
    },
    show: (span: Span) => go(span, 0.14),
    /** Moves just enough to bring candle i on screen. */
    reveal(i: number) {
      const width = widthOf(goal), edge = Math.min(3, width / 6);
      const from = i < goal.from + edge ? i - edge : i + 1 > goal.to - edge ? i + 1 + edge - width : goal.from;
      if (from !== goal.from) go({ from, to: from + width }, 0.09);
    },
    /** Zoom by a factor. `share` is the place on screen that stays still: 0 is the left edge, 1 the right. */
    zoom(factor: number, share?: number, seconds = 0.09) {
      const at = share ?? (goal.to >= count ? (count - now.from) / widthOf(now) : 0.5);
      const width = Math.min(widest(), Math.max(FEWEST, widthOf(goal) * factor)), still = now.from + at * widthOf(now);
      go({ from: still - at * width, to: still + (1 - at) * width }, seconds);
    },
    /** Follow a finger or the mouse. Past the ends it pulls like rubber, but not while two fingers zoom. */
    drag(span: Span, rubber = RUBBER) {
      const inside = within(span), over = (span.from - inside.from) * rubber;
      held = true; now = goal = { from: inside.from + over, to: inside.to + over };
      tell(); wake();
    },
    /** Let go at some speed, in candles a second. */
    release(speed: number) { go({ from: now.from + speed * THROW, to: now.to + speed * THROW }, speed ? THROW : 0.09); },
    /** One frame. Returns true while the view is still on its way. */
    step(dt: number): boolean {
      if (held || now === goal) return false;
      const next = between(now, goal, 1 - Math.exp(-dt / pace));
      const left = Math.abs(goal.from - next.from) + Math.abs(goal.to - next.to);
      now = left < widthOf(goal) * 0.0004 ? goal : next;
      tell();
      return now !== goal;
    },
    /** Calls back now, and on every change. The second value is true once the view has come to rest. */
    watch(watch: (span: Span, resting: boolean) => void) { watchers.add(watch); watch(now, now === goal && !held); return () => { watchers.delete(watch); }; },
    setMoving(on: boolean) { moving = on; if (!on && now !== goal && !held) { now = goal; tell(); } },
    onWake(run: () => void) { wake = run; },
  };
}

export type Replay = ReturnType<typeof createReplay>;

/** The clock of a replay. The big chart moves it on with every frame. */
export function createReplay(onChange: (count: number, playing: boolean) => void) {
  let at = 0;            // candles that can be seen. 12.4 is twelve whole candles and 40% of the next one.
  let goal = 0, speed = 1, on = false;
  let wake = () => {};
  const tell = () => onChange(Math.floor(at), at < goal);
  return {
    /** How many candles can be seen, or null when there is no replay. */
    at: () => (on ? at : null),
    start(count: number) { on = true; at = goal = count; tell(); wake(); },
    stop() { on = false; wake(); },
    /** Play on until `to` candles can be seen. */
    run(to: number, candlesPerSecond: number) { goal = to; speed = candlesPerSecond; tell(); wake(); },
    /** Finishes the candle that is being made, then stops. */
    pause() { goal = Math.ceil(at); tell(); },
    step(dt: number): boolean {
      if (!on || at >= goal) return false;
      const before = Math.floor(at);
      at = Math.min(goal, at + dt * speed);
      if (Math.floor(at) !== before || at === goal) tell();
      return true;
    },
    onWake(run: () => void) { wake = run; },
  };
}
