// Springs, written down in advance. The opening screen plays them back as CSS animations, which the browser
// can run without the page's own code. So they start with the first picture and stay smooth while the page loads.

/** Where a thing should be from a given second on. */
export type Goals = [second: number, place: number][];

const SAMPLES = 50; // places written down per second

/**
 * Follows a list of goals like a weight on a spring and returns every place on the way.
 * `speed` is how fast it swings. `calm` is the brake: 1 never overshoots, 0.5 swings past the goal a little.
 * `kicks` push it: at that second its speed changes by that much.
 */
export function follow(goals: Goals, seconds: number, { speed = 22, calm = 0.55, kicks = [] as Goals } = {}): number[] {
  const steps = 20, dt = 1 / SAMPLES / steps;
  let place = goals[0][1], pace = 0;
  const places = [place];
  for (let i = 1; i <= seconds * SAMPLES * steps; i++) {
    const now = i * dt, goal = goals.findLast(([start]) => start <= now)![1];
    pace += ((goal - place) * speed * speed - 2 * calm * speed * pace) * dt;
    for (const [at, push] of kicks) if (at > now - dt && at <= now) pace += push;
    place += pace * dt;
    if (i % steps === 0) places.push(place);
  }
  places[places.length - 1] = goals[goals.length - 1][1]; // the last place is exactly the last goal
  return places;
}

/** The recording as a CSS timing function: 0 is the start of the movement, 1 its end, and any number is allowed. */
export const recording = (places: number[]) => `linear(${places.map((place) => +place.toFixed(4)).join()})`;
