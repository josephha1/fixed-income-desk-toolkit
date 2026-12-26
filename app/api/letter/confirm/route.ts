import { answer, readForm, tooMany } from "@/lib/letter/door";
import { subscribe } from "@/lib/letter/resend";
import { letterSettings } from "@/lib/letter/settings";
import { readToken } from "@/lib/letter/token";

/** Someone pressed the button behind the link in their email, so the address is theirs and goes on the list. */
export async function POST(request: Request) {
  const settings = letterSettings();
  if (!settings) return answer(503, "closed");
  const email = readToken((await readForm(request))?.token, settings.secret);
  if (!email) return answer(400, "expired");
  if (tooMany(request, "confirm")) return answer(429, "busy");
  try {
    await subscribe(settings, email);
    return answer(200);
  } catch (error) {
    console.error("Confirming:", error instanceof Error ? error.message : error);
    return answer(502, "down");
  }
}
