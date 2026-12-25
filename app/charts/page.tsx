import type { Metadata } from "next";
import ChartDesk from "@/components/ChartDesk";
import Hero from "@/components/Hero";
import { deskData } from "@/lib/chartData";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/charts");

export default async function Page() {
  return (
    <>
      <Hero title={"Every week\nleaves\na candle."} image="ticker">Drag through 20 years of yields. Open any candle to see the daily numbers inside it.</Hero>
      <ChartDesk data={await deskData()} />
    </>
  );
}
