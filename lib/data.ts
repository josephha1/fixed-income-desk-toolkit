// Reads the files that Python writes. The finance math lives in analytics/.
import history from "@/data/history.json";
import treasury from "@/data/treasury.json";
import type { Comparison, Curve, Tenor, Week } from "./types";

export const tenors: Tenor[] = treasury.tenors;
export const latest = treasury.latest as Curve;
export const comparisons = treasury.comparisons as Comparison[];
export const weeks = history.weeks as Week[];
