"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { Travel } from "@/lib/travel";
import type { Week } from "@/lib/types";

const YieldSurface = dynamic(() => import("./YieldSurface"), { ssr: false, loading: () => <div className="surface" /> });

/** The 3D code is large, so it is only fetched when the visitor comes near it. */
export default function TimeSurface({ weeks, travel }: { weeks: Week[]; travel: Travel }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      watcher.disconnect();
    }, { rootMargin: "500px 0px" });
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, []);
  return <div className="shape" ref={box}>{near ? <YieldSurface weeks={weeks} travel={travel} /> : <div className="surface" />}</div>;
}
