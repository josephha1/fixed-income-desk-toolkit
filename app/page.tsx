import RatesDesk from "@/components/RatesDesk";
import { comparisons, latest, tenors } from "@/lib/data";

export default function Home() {
  return <RatesDesk tenors={tenors} latest={latest} comparisons={comparisons} />;
}
