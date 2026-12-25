// The last act of the opening screen: the logo flies from the middle into the header.

const FLIGHT = 720, FRAMES = 44; // milliseconds, and places written down on the way
const ease = (t: number) => (t < 0.42 ? 0.42 * (t / 0.42) ** 3 : 1 - 0.58 * ((1 - t) / 0.58) ** 3);
type Place = { x: number; y: number; tall: number }; // the middle of the logo, and its height

/**
 * The big logo shrinks into its place in the header. Its last part is a copy of the header's own logo that comes
 * to rest exactly on the real one, so nothing jumps when the screen is taken away.
 */
export function fly(screen: HTMLElement) {
  const air = screen.querySelector<HTMLElement>(".loader-fly")!, mark = air.querySelector<HTMLElement>(".loader-mark")!;
  const visible = (selector: string) => [...document.querySelectorAll(selector)].find((thing) => thing.getBoundingClientRect().width > 0);
  const logo = visible("header .mark .logo"), land = (logo ?? visible("header .mark"))?.getBoundingClientRect();
  const start = mark.querySelector(".logo")!.getBoundingClientRect();
  if (!land) { mark.animate({ opacity: [1, 0] }, { duration: 250, fill: "both" }); return; }

  const from: Place = { x: start.x + start.width / 2, y: start.y + start.height / 2, tall: start.height };
  const to: Place = { x: land.x + land.width / 2, y: land.y + land.height / 2, tall: land.height };
  if (!logo) { to.tall *= 0.5; to.x = land.x + to.tall / 2; }
  const way = Array.from({ length: FRAMES + 1 }, (_, i): Place => {
    const across = ease(i / FRAMES), up = ease((i / FRAMES) ** 0.86); // it rises first, then slides in from the side
    return { x: from.x + (to.x - from.x) * across, y: from.y + (to.y - from.y) * up, tall: from.tall + (to.tall - from.tall) * up };
  });
  const time = (frame: number) => (frame / FRAMES) * FLIGHT;
  const travel = (thing: Element, home: Place, first: number, end: number) => thing.animate(
    way.slice(first, end + 1).map(({ x, y, tall }) => ({ transform: `translate(${x - home.x}px, ${y - home.y}px) scale(${tall / home.tall})` })),
    { delay: time(first), duration: time(end - first), fill: "both" });
  const show = (thing: Element, frame: number) => thing.animate({ opacity: [0, 1] }, { delay: time(frame), duration: time(3), fill: "both" });
  const hide = (thing: Element, frame: number) => thing.animate({ opacity: 0 }, { delay: time(frame), duration: time(3), fill: "forwards" });

  if (!logo) { travel(mark, from, 0, FRAMES); hide(mark, FRAMES - 12); return; }

  // A browser draws a moving picture once, at its largest, and shrinks that drawing. A small logo would look rough.
  // So whenever the logo has become half as tall, a fresh drawing takes over.
  const legs = [0];
  way.forEach(({ tall }, i) => { if (tall < way[legs[legs.length - 1]].tall / 2) legs.push(i); });
  legs.forEach((first, leg) => {
    const next = legs[leg + 1] ?? FRAMES, home = next === FRAMES ? to : way[first];
    let thing: Element = mark;
    if (first) {
      const copy = logo.cloneNode(true) as SVGElement, wide = (home.tall * land.width) / land.height;
      copy.classList.add("loader-copy");
      Object.assign(copy.style, { color: getComputedStyle(logo).color, width: `${wide}px`, height: `${home.tall}px`, left: `${home.x - wide / 2}px`, top: `${home.y - home.tall / 2}px` });
      air.append(copy);
      show(copy, first);
      thing = copy;
    }
    travel(thing, home, first, Math.min(FRAMES, next + 7));
    if (next < FRAMES) hide(thing, next + 4);
  });

  // Scrolling works again from here on. The header may move, and the logo in the air moves with it.
  const follow = () => {
    const now = logo.getBoundingClientRect();
    air.style.transform = `translate(${now.x - land.x}px, ${now.y - land.y}px)`;
  };
  addEventListener("scroll", follow, { passive: true });
  setTimeout(() => removeEventListener("scroll", follow), 2500);
}
