// Saves today's headlines in data/news.json. The News page shows this copy first, before it asks for newer ones.
// Run with: npm run snapshot-news (Node 22.18 or newer, which can read TypeScript directly)
import fs from "node:fs";
import { loadNews, SOURCES } from "../lib/news.ts";

const file = new URL("../data/news.json", import.meta.url);
const previous = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { checked: "", sources: [], items: [] };

const news = await loadNews(previous);
for (const { id, ok } of news.sources) {
  const count = news.items.filter((item) => item.source === id).length;
  console.log(`${SOURCES.find((s) => s.id === id).name}: ${ok ? "read" : "no answer"}, ${count} stories`);
}
if (!news.sources.some((s) => s.ok)) {
  console.error("No feed answered, so data/news.json was left alone.");
  process.exit(1);
}
fs.writeFileSync(file, JSON.stringify(news, null, 1) + "\n");
