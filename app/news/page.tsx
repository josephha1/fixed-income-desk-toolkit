import type { Metadata } from "next";
import NewsDesk from "@/components/NewsDesk";
import calendar from "@/data/calendar.json";
import snapshot from "@/data/news.json";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/news");

export default function Page() {
  return <NewsDesk snapshot={snapshot} calendar={calendar} />;
}
