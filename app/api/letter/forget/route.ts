import { after } from "next/server";
import { ADDRESS } from "@/lib/address";
import { answer, readAddress, readForm, tooMany } from "@/lib/letter/door";
import { forget, known, sendOne } from "@/lib/letter/resend";
import { letterSettings, type Settings } from "@/lib/letter/settings";
import { siteFacts } from "@/lib/letter/today";
import { makeToken, readToken } from "@/lib/letter/token";
import { writeGoodbye } from "@/lib/letter/write";

/**
 * Deletes an address in two steps. First someone types it, and we send a link to it if we have it. Then they press the button
 * behind that link. So nobody can delete someone else, and nobody can find out who is on the list.
 */
export async function POST(request: Request) {
  const form = await readForm(request);
  if (!form) return answer(400, "email");
  const settings = letterSettings();
  if (!settings) return answer(503, "closed");
  const linked = form.token !== undefined, email = linked ? readToken(form.token, settings.secret, Date.now(), "forget") : readAddress(form.email);
  if (!email) return answer(400, linked ? "expired" : "email");
  if (tooMany(request, "forget")) return answer(429, "busy");
  try {
    if (linked) await forget(settings, email);
    // The message goes out after the answer. Otherwise a slower answer would show that the address is on the list
    else if (await known(settings, email)) after(() => sendLink(settings, email));
    return answer(200);
  } catch (error) {
    console.error("Deleting:", error instanceof Error ? error.message : error);
    return answer(502, "down");
  }
}

async function sendLink(settings: Settings, email: string) {
  try {
    const site = siteFacts(settings.postal), link = `${ADDRESS}/letter/delete#${makeToken(email, settings.secret, Date.now(), "forget")}`;
    await sendOne(settings, site.name, email, writeGoodbye(site, link), `forget ${new Date().toISOString().slice(0, 10)}`);
  } catch (error) {
    console.error("Deleting, sending the link:", error instanceof Error ? error.message : error);
  }
}
