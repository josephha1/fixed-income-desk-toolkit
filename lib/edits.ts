// Reads EDIT-THE-SITE.json, the one file for everyday changes. A mistake in it stops the build with a plain sentence,
// and the host then keeps the last good version online.
export type Edits = {
  siteName: string; title: string; name: string; linkedin: string | null; contact: string | null; year: string;
  headline: string; introduction: string; notice: string; noticeLink: string | null; address: string | null;
};

export function readEdits(file: Record<string, unknown>): Edits {
  const stop = (key: string, rule: string): never => { throw new Error(`EDIT-THE-SITE.json: "${key}" ${rule}`); };
  const text = (key: string, most: number, empty = false): string => {
    const value = file[key];
    if (typeof value !== "string") return stop(key, 'is missing, or is not text in "quotes".');
    if (!empty && !value.trim()) return stop(key, "is empty.");
    if (value.length > most) return stop(key, `is too long. It has ${value.length} characters, and ${most} fit.`);
    return value.trim();
  };
  const link = (key: string): string | null => {
    const value = text(key, 300, true);
    if (value && !(value.startsWith("https://") && URL.canParse(value))) return stop(key, "has to start with https://, or be empty.");
    return value || null;
  };
  const contact = text("contact email", 254, true);
  if (contact && !/^[^\s@<>",]+@[^\s@<>",]+\.[^\s@<>",.]+$/.test(contact)) stop("contact email", "has to be one email address, or be empty.");
  const lines = file["home headline"];
  if (!Array.isArray(lines) || !lines.length || lines.length > 3 || !lines.every((line) => typeof line === "string" && line.trim() && line.length <= 16)) {
    stop("home headline", "needs one to three short lines, each in quotes and up to 16 characters.");
  }
  const address = link("web address");
  return {
    siteName: text("site name", 20), title: text("browser title", 60), name: text("your name", 40), linkedin: link("your LinkedIn"), contact: contact || null, year: text("copyright year", 12),
    headline: (lines as string[]).join("\n"), introduction: text("home introduction", 160),
    notice: text("notice", 160, true), noticeLink: link("notice link"), address: address && new URL(address).origin,
  };
}
