// Asks Treasury and the New York Fed whether anything is newer than the saved numbers. .github/workflows/update-data.yml
// runs this first, every hour on weekdays, so that a look that finds nothing new ends after a few seconds.
import fs from "node:fs";
import { loadMarket } from "../lib/market.ts";

const saved = JSON.parse(fs.readFileSync(new URL("../data/live.json", import.meta.url), "utf8")).market;
const found = await loadMarket(saved);
const differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b);

const silent = found.sources.filter((s) => !s.ok).map((s) => s.id);
const close = differs([found.latest.date, found.latest.yields], [saved.latest.date, saved.latest.yields]);
const funding = differs([found.sofr.date, found.sofr.value, found.target.low, found.target.high], [saved.sofr.date, saved.sofr.value, saved.target.low, saved.target.high]);
// A source that is silent for an hour gets another chance. After the last look of the day the update runs anyway, so a lasting
// problem shows up as one failed run a day.
const schedule = process.env.SCHEDULE ?? "", insist = silent.length > 0 && !/^\d+ 8-21 /.test(schedule);
console.log(`Started by ${schedule ? `the schedule "${schedule}"` : "a person"}. Curve: saved ${saved.latest.date}, now ${found.latest.date}. SOFR: saved ${saved.sofr.date}, now ${found.sofr.date}.`);
if (silent.length) console.log(`No answer from: ${silent.join(", ")}. ${insist ? "The update runs anyway." : "The next look asks again."}`);

const answer = `close=${close}\nanything=${close || funding || insist}\n`;
console.log(answer);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, answer);
