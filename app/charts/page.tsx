import type { Metadata } from "next";
import ChartDesk from "@/components/ChartDesk";
import Hero from "@/components/Hero";
import { deskData } from "@/lib/chartData";

export const metadata: Metadata = { title: "Chart desk", description: "Candle charts of Treasury yields, slopes, SOFR, inflation and corporate spreads since 2006." };

export default async function Page() {
  return (
    <>
      <Hero title={"Every week\nleaves\na candle."} image="exchange">Drag through 20 years of yields. Open any candle to see the daily numbers inside it.</Hero>
      <ChartDesk data={await deskData()} />
    </>
  );
}
