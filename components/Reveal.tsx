"use client";

import { useRef } from "react";
import { useReveal } from "@/lib/motion";

type Props = React.HTMLAttributes<HTMLElement> & { as?: "div" | "section" | "figure" | "h1" | "h2" | "h3" | "p" | "ul" | "ol" };

/** Holds its content back until it is on screen. The entrances themselves are in app/styles/shared.css. */
export default function Reveal({ as: Tag = "div", ...rest }: Props) {
  const box = useRef<HTMLElement>(null);
  useReveal(box);
  return <Tag ref={box as React.RefObject<never>} {...rest} />;
}
