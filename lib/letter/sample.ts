import { addDays } from "@/lib/calendar";
import live from "@/data/live.json";
import { stocksOpen } from "@/lib/marketDays";
import { savedFacts } from "./today";
import { writeLetter } from "./write";

/** The email as it would look on the first morning after the newest close. The Daily email page shows it. */
export function sampleLetter(): string {
  let day = addDays(live.market.latest.date, 1);
  while (!stocksOpen(day)) day = addDays(day, 1);
  const facts = savedFacts(day, "A postal address stands here.");
  return writeLetter({ ...facts, site: { ...facts.site, address: "" } }, "/letter").html;
}
