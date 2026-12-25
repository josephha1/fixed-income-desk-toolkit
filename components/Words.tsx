import { Fragment } from "react";
import Reveal from "./Reveal";

/** Cuts a text into words that settle one after the other. Use it inside a <Reveal>. */
export function words(text: string) {
  return text.split(/(\s)/).map((part, i) => (
    i % 2 ? <Fragment key={i}>{part}</Fragment> : <span key={i} className="word" style={{ "--i": i / 2 } as React.CSSProperties}>{part}</span>
  ));
}

/** A title whose words rise, straighten and settle, one after the other, when it comes on screen. */
export default function Words({ as = "h2", className, id, children }: { as?: "h2" | "h3" | "p"; className?: string; id?: string; children: string }) {
  return <Reveal as={as} className={className} id={id}>{words(children)}</Reveal>;
}
