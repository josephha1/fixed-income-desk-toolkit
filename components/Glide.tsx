"use client";

import { useMemo, useRef } from "react";
import { mixList, useGlide } from "@/lib/glide";

/** A figure that counts to its new value. Screen readers only get the true one. */
export default function Glide({ value, format }: { value: number; format: (value: number) => string }) {
  const box = useRef<HTMLSpanElement>(null);
  const target = useMemo(() => [value], [value]);
  const [shown] = useGlide<(number | null)[]>(target, mixList, box, { ms: 500 });
  return (
    <span ref={box} className="glide-figure">
      <span aria-hidden="true">{format(shown ?? value)}</span>
      <span className="unseen">{format(value)}</span>
    </span>
  );
}
