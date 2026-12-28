import type { MetadataRoute } from "next";
import { ADDRESS } from "@/lib/address";
import { LESSONS } from "@/lib/lessonList";
import { PAGES } from "@/lib/pages";

/** The list of pages that search engines read. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/privacy", "/legal", ...PAGES.map((page) => page.href), ...LESSONS.map((lesson) => `/lessons/${lesson.slug}`)].map((path) => ({ url: ADDRESS + path, changeFrequency: "daily" }));
}
