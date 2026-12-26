/**
 * Sends one form to our own server. The answer is "ok", the server's own word for what went wrong (such as "busy"),
 * "offline" when nothing came back, or "lost" when something else answered, such as a host that only serves files.
 */
export async function post(path: string, form: Record<string, string>): Promise<string> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form), signal: AbortSignal.timeout(20_000),
    });
  } catch { return "offline"; }
  const answer = await response.json().catch(() => null) as { ok?: unknown; error?: unknown } | null; // a web page is not JSON
  if (response.ok && answer?.ok === true) return "ok";
  return typeof answer?.error === "string" ? answer.error : "lost";
}
