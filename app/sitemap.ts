import type { MetadataRoute } from "next";
import { ADDRESS } from "@/lib/address";
import { PAGES } from "@/lib/pages";

/** The list of pages that search engines read. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", ...PAGES.map((page) => page.href)].map((path) => ({ url: ADDRESS + path, changeFrequency: "daily" }));
}
