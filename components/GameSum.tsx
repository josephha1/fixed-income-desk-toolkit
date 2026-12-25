import type { Picture } from "@/lib/deskMath";
import { formatYield } from "@/lib/format";

/** The drawing beside a sum. The part that the question asks for is a question mark until it is answered. */
export default function GameSum({ picture: p, answered }: { picture: Picture; answered: boolean }) {
  const show = (known: boolean, text: string) => (known || answered ? text : "?");
  if (p.type === "ruler") {
    const low = Math.min(p.from, p.to), high = Math.max(p.from, p.to), place = (n: number) => 14 + ((n - low) / (high - low || 1)) * 72;
    return (
      <div className="sum ruler">
        <div className="scale" style={{ "--from": `${place(low)}%`, "--to": `${place(high)}%` } as React.CSSProperties}>
          {([[p.names[0], p.from, true], [p.names[1], p.to, p.asks !== "end"]] as const).map(([name, n, known], i) => (
            <p key={i} className={n === high ? "end high" : "end"} style={{ left: `${place(n)}%` }}><span>{name}</span><b>{show(known, formatYield(n / 100))}</b></p>
          ))}
          <p className="between"><b>{show(p.asks === "end", p.gap)}</b></p>
        </div>
      </div>
    );
  }
  if (p.type === "blocks") {
    const hidden = p.asks === "count" && !answered, count = hidden ? 1 : Math.ceil(p.count - 0.001);
    return (
      <div className="sum">
        <p className="line"><span>{hidden ? "How many of these" : `${Math.round(p.count * 10) / 10} times`}</span><b>{p.each}</b></p>
        <div className="blocks">{Array.from({ length: count }, (_, i) => <i key={i} style={{ "--part": Math.min(1, p.count - i) } as React.CSSProperties} />)}</div>
        <p className="line"><span>{hidden ? "make this" : "Together"}</span><b>{show(p.asks === "count", p.total)}</b></p>
      </div>
    );
  }
  return (
    <div className="sum">
      <p className="line"><span>The whole bar</span><b>{p.whole}</b></p>
      <div className="cells" style={{ "--cells": p.cells } as React.CSSProperties}>{Array.from({ length: p.cells }, (_, i) => <i key={i} className={i < p.filled ? "on" : ""} />)}</div>
      <p className="line"><span>The filled part</span><b>{show(false, p.piece)}</b></p>
    </div>
  );
}
