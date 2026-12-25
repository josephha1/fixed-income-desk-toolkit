import type { Metadata } from "next";
import NewsDesk from "@/components/NewsDesk";
import calendar from "@/data/calendar.json";
import snapshot from "@/data/news.json";

export const metadata: Metadata = { title: "News" };

export default function Page() {
  return <NewsDesk snapshot={snapshot} calendar={calendar} />;
}
