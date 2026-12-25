"use client";

import { useEffect, useRef, useState } from "react";
import { useMotion } from "@/lib/motion";

const wave = (y: number) => 12 + 6 * Math.sin(y / 26);

/** The list of sections, with a marker that flows down a thread as you read. */
export default function ReadingIndex({ links }: { links: string[][] }) {
  const list = useRef<HTMLOListElement>(null), marker = useRef<SVGGElement>(null);
  const [current, setCurrent] = useState(0);
  const [height, setHeight] = useState(0);
  const motion = useMotion();

  useEffect(() => {
    const items = [...list.current!.children] as HTMLElement[];
    const sections = links.map(([id]) => document.getElementById(id)!);
    let frame = 0, at = -1;

    // Where the marker belongs: between two names, as far along as you are in the section
    const goal = () => {
      const page = document.documentElement, share = scrollY / Math.max(1, page.scrollHeight - innerHeight);
      const eye = innerHeight * (0.2 + 0.6 * share);
      const boxes = sections.map((s) => s.getBoundingClientRect());
      const i = share > 0.995 ? sections.length - 1 : Math.max(0, boxes.findLastIndex((b) => b.top <= eye));
      setCurrent(i);
      const middle = (n: number) => items[n].offsetTop - (list.current?.offsetTop ?? 0) + items[n].offsetHeight / 2;
      const through = Math.min(1, Math.max(0, (eye - boxes[i].top) / boxes[i].height));
      return i === items.length - 1 || !motion ? middle(i) : middle(i) + (middle(i + 1) - middle(i)) * through;
    };
    const step = () => {
      const target = goal();
      at = at < 0 || !motion ? target : at + (target - at) * 0.16;
      marker.current?.setAttribute("transform", `translate(${wave(at).toFixed(1)} ${at.toFixed(1)})`);
      frame = Math.abs(target - at) > 0.2 ? requestAnimationFrame(step) : 0;
    };
    const wake = () => { frame ||= requestAnimationFrame(step); };
    const watcher = new ResizeObserver(() => { if (list.current) { setHeight(list.current.offsetHeight); wake(); } });
    watcher.observe(list.current!);
    addEventListener("scroll", wake, { passive: true });
    return () => { watcher.disconnect(); removeEventListener("scroll", wake); cancelAnimationFrame(frame); };
  }, [links, motion]);

  const thread = Array.from({ length: Math.floor(height / 6) + 1 }, (_, i) => `${wave(i * 6).toFixed(1)},${i * 6}`).join("L");
  return (
    <aside aria-label="On this page" className="reading">
      <svg width="24" height={height} aria-hidden="true">
        {height > 0 && <path d={`M${thread}`} />}
        <g ref={marker}><circle r="8" /></g>
      </svg>
      <ol ref={list}>{links.map(([id, name], i) => <li key={id}><a href={`#${id}`} aria-current={i === current ? "location" : undefined}>{name}</a></li>)}</ol>
    </aside>
  );
}
