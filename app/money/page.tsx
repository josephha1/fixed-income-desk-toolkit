import type { Metadata } from "next";
import Hero from "@/components/Hero";
import YourMoney from "@/components/YourMoney";
import defaults from "@/data/defaults.json";
import treasury from "@/data/treasury.json";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/money");

export default function Page() {
  return (
    <>
      <Hero title={"What would\nyour money\nearn?"} image="coins">
        Choose an amount and a time. See what a US Treasury would pay you at the latest close, and how people lose money in one.
      </Hero>
      <YourMoney
        market={treasury.latest} yearAgo={treasury.comparisons[treasury.comparisons.length - 1].curve}
        opening={defaults.your_money.result as never}
      />
    </>
  );
}
