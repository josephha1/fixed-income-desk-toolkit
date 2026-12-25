// Shape of data/brief.json, written by scripts/write_brief.py.
import data from "@/data/brief.json";

export type Fact = { label: string; value: string | number; unit: string; date: string; source: string; change?: boolean; made_up?: boolean };
type Trade = { title: string; idea: string; reasoning: string; risk: string; wrong: string };
export type Brief = {
  date: string; written_by: string; note: string | null; facts: Record<string, Fact>;
  brief: { headline: string; rates: string; money_markets: string; credit: string; watch: string[]; trades: Trade[] };
};
export const brief = data as unknown as Brief;
