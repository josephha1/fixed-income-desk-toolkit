// Reads the data file that Python writes. The finance math lives in analytics/.
import raw from "@/data/treasury.json";

export type Tenor = { label: string; years: number };
export type Curve = {
  date: string;
  yields: Record<string, number | undefined>;
  slopes: Record<string, number | null>;
};

export const tenors: Tenor[] = raw.tenors;
export const curves = raw.curves as Curve[];

/** The last published curve on or before `days` calendar days before the latest one. */
export function curveDaysAgo(all: Curve[], days: number): Curve {
  const target = new Date(all[all.length - 1].date + "T00:00:00Z");
  target.setUTCDate(target.getUTCDate() - days);
  const cutoff = target.toISOString().slice(0, 10);
  return all.findLast((curve) => curve.date <= cutoff) ?? all[0];
}

export function formatDate(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  });
}

export function formatBp(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${Math.abs(rounded)} bp`;
}
