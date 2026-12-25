import type { Metadata } from "next";
import NewsDesk from "@/components/NewsDesk";
import snapshot from "@/data/news.json";

export const metadata: Metadata = { title: "News" };

export default function Page() {
  return <NewsDesk snapshot={snapshot} />;
}
