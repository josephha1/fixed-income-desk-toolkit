"use client";

import { preload } from "react-dom";

/** The photograph behind a title. It is a background, because a background can color itself. Browsers find those late, so this one is asked for early. */
export default function Photo({ src }: { src: string }) {
  preload(src, { as: "image", fetchPriority: "high" });
  return <div className="shot" style={{ backgroundImage: `url(${src})` }} />;
}
