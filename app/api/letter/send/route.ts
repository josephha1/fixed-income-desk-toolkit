import { inNewYork } from "@/lib/calendar";
import { sendOne, sendToAll } from "@/lib/letter/resend";
import { letterSettings, type Settings } from "@/lib/letter/settings";
import { newestFacts } from "@/lib/letter/today";
import { same } from "@/lib/letter/token";
import { writeLetter } from "@/lib/letter/write";
import { stocksOpen } from "@/lib/marketDays";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // seconds

const FROM = "07:00", UNTIL = "09:30"; // New York. The stock market opens at 9:30 AM
const LAST_TRY = "08:40"; // vercel.json starts us at about 7:15, 7:45, 8:15 and 8:45

/**
 * Vercel's timer calls this on weekday mornings. Whichever call comes first sends the email, and the others see that it is
 * out. At any other time, such as after "Run Schedule" in the evening, one test copy goes to the owner and nobody else.
 */
export async function GET(request: Request) {
  const settings = letterSettings(), shown = request.headers.get("authorization") ?? "";
  if (!process.env.CRON_SECRET || !same(shown, `Bearer ${process.env.CRON_SECRET.trim()}`)) return Response.json({ error: "Not allowed" }, { status: 401 });
  if (!settings) return Response.json({ error: "Settings are missing. See PROCESS GUIDE.md" }, { status: 503 });

  const { day, time } = inNewYork(Date.now());
  try {
    if (!stocksOpen(day) || time < FROM || time >= UNTIL) {
      await sendTest(settings, day, time);
      return Response.json({ result: "A test copy went to the owner", day });
    }
    const result = await sendToAll(settings, SITE.siteName, day, async () => writeLetter(await newestFacts(day, settings.postal)));
    console.log(`Daily email ${day}: ${result}`);
    return Response.json({ result, day });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`Daily email ${day}:`, reason);
    if (time >= LAST_TRY) await warn(settings, day, reason).catch(() => {});
    return Response.json({ error: reason, day }, { status: 502 });
  }
}

async function sendTest(settings: Settings, day: string, time: string) {
  const mail = writeLetter(await newestFacts(day, settings.postal), "https://resend.com/broadcasts");
  await sendOne(settings, SITE.siteName, settings.replyTo, { ...mail, subject: `[Test] ${mail.subject}` }, `test ${day} ${time}`);
}

function warn(settings: Settings, day: string, reason: string) {
  const text = `The daily email of ${day} did not go out after four tries. The last answer was: ${reason}. "PROCESS GUIDE.md" says what to check.`;
  return sendOne(settings, SITE.siteName, settings.replyTo, { subject: "The daily email did not go out", text, html: `<p>${text.replace(/[<&]/g, " ")}</p>` }, `warning ${day}`);
}
