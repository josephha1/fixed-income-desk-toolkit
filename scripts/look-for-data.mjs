// Asks Treasury and the New York Fed whether anything is newer than the saved numbers. .github/workflows/update-data.yml
// runs this first, so that a holiday, or a second look on a normal day, ends after a few seconds.
import fs from "node:fs";
import { loadMarket } from "../lib/market.ts";

const saved = JSON.parse(fs.readFileSync(new URL("../data/live.json", import.meta.url), "utf8")).market;
const found = await loadMarket(saved);
const differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b);

const silent = found.sources.filter((s) => !s.ok).map((s) => s.id);
const close = differs([found.latest.date, found.latest.yields], [saved.latest.date, saved.latest.yields]);
const funding = differs([found.sofr.date, found.sofr.value, found.target.low, found.target.high], [saved.sofr.date, saved.sofr.value, saved.target.low, saved.target.high]);
console.log(`Curve: saved ${saved.latest.date}, now ${found.latest.date}. SOFR: saved ${saved.sofr.date}, now ${found.sofr.date}.`);
if (silent.length) console.log(`No answer from: ${silent.join(", ")}. The update runs anyway, so a lasting problem shows up as a failed run.`);

const answer = `close=${close}\nanything=${close || funding || silent.length > 0}\n`;
console.log(answer);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, answer);
