import RatesDesk from "@/components/RatesDesk";
import { curveDaysAgo, curves, formatDate, tenors } from "@/lib/market";

export default function Home() {
  const latest = curves[curves.length - 1];
  const comparisons = [
    { label: "1 day", curve: curves[curves.length - 2] },
    { label: "1 week", curve: curveDaysAgo(curves, 7) },
    { label: "1 month", curve: curveDaysAgo(curves, 30) },
    { label: "1 year", curve: curveDaysAgo(curves, 365) },
  ];
  return (
    <>
      <header>
        <strong>Desk Toolkit</strong>
        <span>Rates</span>
        <span className="asof">Treasury close, {formatDate(latest.date)}</span>
      </header>
      <main>
        <RatesDesk tenors={tenors} latest={latest} comparisons={comparisons} />
      </main>
      <footer>
        Source:{" "}
        <a href="https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics">
          US Treasury daily par yield curve
        </a>
        . Educational project, not investment advice.
      </footer>
    </>
  );
}
