import type { Metadata } from "next";
import Hero from "@/components/Hero";

export const metadata: Metadata = { title: "Glossary" };

export default function Page() {
  return <Hero title={"Desk talk,\nin plain\nEnglish."} image="newspaper" />;
}
