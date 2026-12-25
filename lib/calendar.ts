// New York time, and the dates that move bonds. Used by the News page and by the tests.
// It has no imports, so plain Node can run it too. analytics/events.py writes the dates to data/calendar.json.

/** What sort of event it is. The texts come from analytics/events.py. */
export type Kind = { group: string; weight: number; what: string; surprise: string };
export type BondDate = {
  /** The day it happens in New York. For a two-day Fed meeting this is the second day, and `starts` is the first. */
  date: string; starts?: string;
  /** New York time on a 24-hour clock, or null when the source gives none. */
  time: string | null;
  kind: string; title: string; short: string; source: string;
};
export type CalendarSource = { id: string; name: string; url: string; ok: boolean; checked: string | null };
export type BondCalendar = {
  /** The day the script last ran. */
  checked: string;
  sources: CalendarSource[]; kinds: Record<string, Kind>; events: BondDate[];
  holidays: { date: string; name: string }[];
  /** Big reports whose next date is not on the New York Fed's calendar yet. */
  unlisted: string[];
};

const DAY = 86_400_000; // milliseconds
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

/** What a clock in New York shows at a moment: { day: "2026-12-23", time: "13:30" } */
export function inNewYork(moment: number | string | Date): { day: string; time: string } {
  const part = Object.fromEntries(clock.formatToParts(new Date(moment)).map((p) => [p.type, p.value]));
  return { day: `${part.year}-${part.month}-${part.day}`, time: `${part.hour}:${part.minute}` };
}

/** "13:30" becomes "1:30 PM". */
export function twelveHour(time: string): string {
  const [hour, minute] = time.split(":");
  return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? "AM" : "PM"}`;
}

/** The moment when a clock in New York shows this day and time. It follows summer time. */
export function fromNewYork(day: string, time: string): Date {
  const asIfLondon = Date.parse(`${day}T${time}:00Z`);
  const shown = inNewYork(asIfLondon);
  return new Date(asIfLondon + (asIfLondon - Date.parse(`${shown.day}T${shown.time}:00Z`)));
}

const midnight = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const addDays = (day: string, count: number) => new Date(midnight(day) + count * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((midnight(to) - midnight(from)) / DAY);
/** Writes a day in words, for example longDay("2026-12-23", { weekday: "long" }). */
export const longDay = (day: string, format: Intl.DateTimeFormatOptions) => new Date(midnight(day)).toLocaleDateString("en-US", { timeZone: "UTC", ...format });

/** Monday to Friday of each week, starting with the week of `today`, or the next one if it is a weekend. */
export function weekdays(today: string, weeks: number): string[][] {
  const weekday = new Date(midnight(today)).getUTCDay(); // 0 is Sunday
  const monday = addDays(today, weekday === 6 ? 2 : 1 - weekday);
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 5 }, (_, d) => addDays(monday, w * 7 + d)));
}

/** Events that have not happened yet, soonest first. One without a time counts until its day is over. */
export function upcoming(events: BondDate[], now: { day: string; time: string }): BondDate[] {
  return events
    .filter((e) => e.date > now.day || (e.date === now.day && (e.time ?? "24:00") > now.time))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "24:00").localeCompare(b.time ?? "24:00"));
}

/** A calendar file (.ics) that phone and computer calendars can open. The format is RFC 5545. */
export function calendarFile(events: BondDate[], { kinds, sources }: Pick<BondCalendar, "kinds" | "sources">, made = new Date()): string {
  const day = (date: string) => date.replaceAll("-", "");
  const moment = (at: Date) => at.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const text = (value: string) => value.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Desk Toolkit//Bond dates//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Dates that move bonds"];
  for (const e of events) {
    const { what, surprise } = kinds[e.kind], source = sources.find((s) => s.id === e.source)!;
    const start = e.time ? fromNewYork(e.date, e.time) : null;
    lines.push("BEGIN:VEVENT", `UID:${e.date}-${e.kind}-${e.short.toLowerCase().replace(/\W+/g, "-")}@desk-toolkit`, `DTSTAMP:${moment(made)}`);
    if (start) lines.push(`DTSTART:${moment(start)}`, `DTEND:${moment(new Date(start.getTime() + 1_800_000))}`);
    else lines.push(`DTSTART;VALUE=DATE:${day(e.starts ?? e.date)}`, `DTEND;VALUE=DATE:${day(addDays(e.date, 1))}`); // the end day is not included
    lines.push(
      `SUMMARY:${text(e.title)}`,
      `DESCRIPTION:${text(`${what} ${surprise}\nDate from the ${source.name}, read on ${source.checked}. Dates can change.`)}`,
      `URL:${source.url}`, "TRANSP:TRANSPARENT", "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  // A line may hold 75 characters. Longer ones continue on the next line after a space.
  return lines.map((line) => line.match(/.{1,74}/g)!.join("\r\n ")).join("\r\n") + "\r\n";
}
