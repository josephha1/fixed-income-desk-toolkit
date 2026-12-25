import tenYear from "@/data/candles/10y.json";
import type { CandleFile } from "@/lib/candles";
import LoaderScreen from "./LoaderScreen";

const WEEKS = 40;

/**
 * The opening screen. This part runs when the site is built: it takes the newest 40 weekly candles of the
 * 10-year Treasury out of the big data file, so the browser gets 40 rows and not 20 years. Every update of
 * the data builds the site again, so they are always the newest weeks.
 */
export default function Loader() {
  const weeks = (tenYear as unknown as CandleFile).periods.week!.slice(-WEEKS);
  return <LoaderScreen weeks={weeks.map(([, , open, high, low, close]) => [open, high, low, close])} until={weeks[weeks.length - 1][1]} />;
}
