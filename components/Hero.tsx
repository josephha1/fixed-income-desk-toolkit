import Guilloche from "./Guilloche";
import { IMAGES, type ImageName } from "@/lib/images";

type Props = { title: string; image: ImageName; petals?: number; children?: React.ReactNode };

export default function Hero({ title, image, petals, children }: Props) {
  const { src, credit } = IMAGES[image];
  return (
    <section className="hero">
      <figure>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" />
        <figcaption>{credit}</figcaption>
      </figure>
      {petals && <Guilloche petals={petals} />}
      <div className="wrap">
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
    </section>
  );
}
