import Guilloche from "./Guilloche";
import LiveField from "./LiveField";
import Reveal from "./Reveal";
import { words } from "./Words";
import { IMAGES, type ImageName } from "@/lib/images";

type Props = { title: string; image: ImageName; petals?: number; children?: React.ReactNode };

export default function Hero({ title, image, petals = 12, children }: Props) {
  const { src, credit } = IMAGES[image];
  return (
    <section className="hero">
      <Reveal as="figure">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" />
      </Reveal>
      <Guilloche petals={petals} color="#b7e32e" />
      <LiveField />
      <Reveal className="wrap">
        <h1>{words(title)}</h1>
        {children && <p>{children}</p>}
      </Reveal>
      <span className="credit">Photo: {credit}</span>
    </section>
  );
}
