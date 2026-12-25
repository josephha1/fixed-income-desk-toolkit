import type { Metadata } from "next";
import Hero from "@/components/Hero";

export const metadata: Metadata = { title: "Your money" };

export default function Page() {
  return <Hero title={"What would\nyour money\nearn?"} image="note" />;
}
