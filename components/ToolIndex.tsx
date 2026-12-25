"use client";

import Link from "next/link";
import { useState } from "react";
import { IMAGES, type ImageName } from "@/lib/images";

export type Tool = { href: string; name: string; image: ImageName; figure: string; note: string };

/** The home page list. Pointing at a tool changes the picture beside it. */
export default function ToolIndex({ tools }: { tools: Tool[] }) {
  const [shown, setShown] = useState<ImageName>(tools[0].image);
  return (
    <div className="index">
      <ol>
        {tools.map((t) => (
          <li key={t.href}>
            <Link href={t.href} onPointerEnter={() => setShown(t.image)} onFocus={() => setShown(t.image)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={IMAGES[t.image].src} alt="" loading="lazy" />
              <strong>{t.name}</strong><b>{t.figure}</b><span>{t.note}</span>
            </Link>
          </li>
        ))}
      </ol>
      <figure>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMAGES[shown].src} alt="" />
        <figcaption>{IMAGES[shown].credit}</figcaption>
      </figure>
    </div>
  );
}
