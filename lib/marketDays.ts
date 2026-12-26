// The days on which US markets are closed, by rule, so nobody has to type in a new list each year. No imports, so plain
// Node can test it: tests/marketDays.test.mjs compares the rules with the lists of the New York Stock Exchange and SIFMA.

const at = (day: string) => new Date(`${day}T00:00:00Z`);
const iso = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
const move = (day: string, by: number) => new Date(at(day).getTime() + by * 86_400_000).toISOString().slice(0, 10);
const weekday = (day: string) => at(day).getUTCDay(); // 0 is Sunday

/** The nth Monday (1) or Thursday (4) of a month. */
const nth = (year: number, month: number, n: number, on: number) => {
  const first = iso(year, month, 1);
  return move(first, ((on - weekday(first) + 7) % 7) + (n - 1) * 7);
};
/** A holiday on a Saturday is kept on Friday, and one on a Sunday is kept on Monday. */
const kept = (day: string) => move(day, weekday(day) === 6 ? -1 : weekday(day) === 0 ? 1 : 0);

/** Easter Sunday, by the method that Meeus, Jones and Butcher published for the Gregorian calendar. */
function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return iso(year, Math.floor(n / 31), (n % 31) + 1);
}

/** Days on which the New York Stock Exchange stays closed. */
export function stockHolidays(year: number): string[] {
  const newYear = iso(year, 1, 1);
  return [
    ...(weekday(newYear) === 6 ? [] : [kept(newYear)]), // when January 1 is a Saturday, the exchange opens on that Friday
    nth(year, 1, 3, 1), nth(year, 2, 3, 1), move(easter(year), -2), // Martin Luther King, Washington, Good Friday
    move(nth(year, 6, 1, 1), -7), // Memorial Day, the last Monday of May
    kept(iso(year, 6, 19)), kept(iso(year, 7, 4)), nth(year, 9, 1, 1), nth(year, 11, 4, 4), kept(iso(year, 12, 25)),
  ];
}

const isWeekend = (day: string) => weekday(day) % 6 === 0;
export const stocksOpen = (day: string) => !isWeekend(day) && !stockHolidays(Number(day.slice(0, 4))).includes(day);

/** The bond market also rests on Columbus Day and Veterans Day. It can open for a few hours on Good Friday, which we do not count. */
export function bondsOpen(day: string) {
  const year = Number(day.slice(0, 4)), veterans = iso(year, 11, 11);
  return stocksOpen(day) && day !== nth(year, 10, 2, 1) && day !== (weekday(veterans) === 0 ? move(veterans, 1) : veterans);
}

/** The last day before this one on which bonds traded. */
export function bondDayBefore(day: string): string {
  let before = move(day, -1);
  while (!bondsOpen(before)) before = move(before, -1);
  return before;
}
