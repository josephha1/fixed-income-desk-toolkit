// The five settings that the daily email needs. They are kept at the host and never in this public repository.
// "PROCESS GUIDE.md" says where to get each one.

export type Settings = {
  /** Lets us send email through Resend. */
  key: string;
  /** A long random text. Vercel's timer shows it to prove who it is, and it signs the links in confirmation emails. */
  secret: string;
  /** The address the email comes from. It has to be on a domain that is set up in Resend. */
  from: string;
  /** Where answers to the email go. */
  replyTo: string;
  /** The postal address that US law asks for in promotional email. Readers see it at the bottom. */
  postal: string;
  /** True for the morning email. It waits longer for its turn when Resend is busy than a visitor would. */
  patient?: boolean;
};

const isAddress = (text: string) => /^[^\s@<>",]+@[^\s@<>",]+\.[^\s@<>",.]+$/.test(text);

/** All five, or null when one is missing or cannot be right. Then sign-up stays closed and nothing is sent. */
export function letterSettings(env: Record<string, string | undefined> = process.env): Settings | null {
  const read = (name: string) => env[name]?.trim() ?? "";
  const key = read("RESEND_API_KEY"), secret = read("CRON_SECRET"), from = read("LETTER_FROM"), replyTo = read("LETTER_REPLY_TO"), postal = read("LETTER_ADDRESS");
  return key && secret.length >= 32 && isAddress(from) && isAddress(replyTo) && postal.length >= 10 ? { key, secret, from, replyTo, postal } : null;
}

export const letterOpen = () => letterSettings() !== null;
