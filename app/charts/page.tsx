import type { Metadata } from "next";
import Hero from "@/components/Hero";

export const metadata: Metadata = { title: "Chart desk" };

export default function Page() {
  return <Hero title={"Every candle\nis a story."} image="exchange" />;
}
