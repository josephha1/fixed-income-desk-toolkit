import { ADDRESS } from "@/lib/address";
import { answer, readForm, tooMany } from "@/lib/letter/door";
import { sendOne } from "@/lib/letter/resend";
import { letterSettings } from "@/lib/letter/settings";
import { siteFacts } from "@/lib/letter/today";
import { makeToken } from "@/lib/letter/token";
import { writeConfirmation } from "@/lib/letter/write";

const ADDRESS_RULE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/;

/** Someone typed an address. We send it a link and store nothing. The answer is the same whether or not it is on the list already. */
export async function POST(request: Request) {
  const form = await readForm(request);
  if (!form) return answer(400, "email");
  if (form.website) return answer(200); // only robots fill in the hidden field
  const settings = letterSettings();
  if (!settings) return answer(503, "closed");
  const email = String(form.email ?? "").trim().toLowerCase();
  if (email.length > 254 || !ADDRESS_RULE.test(email)) return answer(400, "email");
  if (tooMany(request, "join")) return answer(429, "busy");
  try {
    const site = siteFacts(settings.postal), link = `${ADDRESS}/letter/confirm#${makeToken(email, settings.secret)}`;
    await sendOne(settings, site.name, email, writeConfirmation(site, link), `confirm ${new Date().toISOString().slice(0, 10)}`);
    return answer(200);
  } catch (error) {
    console.error("Sign-up:", error instanceof Error ? error.message : error);
    return answer(502, "down");
  }
}
