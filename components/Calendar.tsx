"use client";

import { useState } from "react";
import Reveal from "./Reveal";
import Words from "./Words";
import {
  calendarFile, daysBetween, inNewYork, longDay, twelveHour, upcoming, weekdays, type BondCalendar, type BondDate,
} from "@/lib/calendar";

const WEEKS = 6;
const FULL: Intl.DateTimeFormatOptions = { weekday: "long", month: "long", day: "numeric", year: "numeric" };
const SHORT: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
const and = (names: string[]) => new Intl.ListFormat("en-US").format(names);
const timeOf = ({ time }: BondDate) => (time ? `${twelveHour(time)} New York time` : "The source gives no time");

/** The next date that can move bonds, and the coming six weeks. scripts/update_calendar.py reads the dates from official pages. */
export default function ComingUp({ calendar, now }: { calendar: BondCalendar; now: number | null }) {
  const [picked, setPicked] = useState<string | null>(null);
  // The server does not know when the page is read, so it starts from the day the dates were checked.
  const clock = now ? inNewYork(now) : { day: calendar.checked, time: "00:00" };
  const weeks = weekdays(clock.day, WEEKS);
  const all = upcoming(calendar.events, clock);
  const soon = all.filter((e) => e.date <= weeks[WEEKS - 1][4]);
  const day = soon.some((e) => e.date === picked) ? picked! : all[0]?.date;
  const later = all.filter((e) => e.kind === "fomc" && !soon.includes(e));
  const stale = calendar.sources.filter((s) => !s.ok);

  if (!day) return <p className="small-print">No coming dates are known. The last check was on {longDay(calendar.checked, FULL)}.</p>;

  // Two auctions on one day share their explanation.
  const events = all.filter((e) => e.date === day);
  const kinds = [...new Set(events.map((e) => e.kind))].map((kind) => ({ kind, own: events.filter((e) => e.kind === kind) }));
  const left = daysBetween(clock.day, day);

  function save() {
    const url = URL.createObjectURL(new Blob([calendarFile(soon, calendar)], { type: "text/calendar" }));
    Object.assign(document.createElement("a"), { href: url, download: "bond-dates.ics" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <section className="ahead" aria-label="Coming up">
      <div className="ahead-head">
        <Words>Coming up</Words>
        <p>Bond prices tend to jump when news differs from what people expected. These are the dates when that can happen.</p>
      </div>

      <div className="due" aria-live="polite">
        <p className="countdown" key={day}>
          {left > 1 ? <><b>{left}</b> <span>days until</span></> : <><b className="word-size">{left ? "Tomorrow" : "Today"}</b></>}
        </p>
        <h3>{longDay(day, FULL)}</h3>
        {kinds.map(({ kind, own }) => (
          <div key={kind}>
            <h4>{and(own.map((e, i) => (i ? e.title.replace(/^A/, "a") : e.title)))}</h4>
            <p className="at">{timeOf(own[0])}</p>
            <p>{calendar.kinds[kind].what}</p>
            <p><b>If it surprises.</b> {calendar.kinds[kind].surprise}</p>
          </div>
        ))}
      </div>

      <div className="plan">
        <p className="how"><b>How to read this.</b> Each line is a week, from Monday to Friday. Press a shape to see what happens that day.</p>
        <Reveal className="weeks" role="group" aria-label={`The next ${WEEKS} weeks`}>
          <p className="week-days" aria-hidden="true"><span />{["Mon", "Tue", "Wed", "Thu", "Fri"].map((name) => <span key={name}>{name}</span>)}</p>
          {weeks.map((days, w) => (
            <div className="week" key={days[0]} style={{ "--w": w } as React.CSSProperties}>
              <svg viewBox="0 0 500 60" preserveAspectRatio="none" aria-hidden="true">
                <path pathLength={1} d="M-50 38C0 38 0 22 50 22S100 38 150 38S200 22 250 22S300 38 350 38S400 22 450 22S500 38 550 38" />
              </svg>
              <span className="week-of">{longDay(days[0], SHORT)}</span>
              {days.map((d) => {
                const own = soon.filter((e) => e.date === d), holiday = calendar.holidays.find((h) => h.date === d);
                const number = <time dateTime={d} aria-current={now && d === clock.day ? "date" : undefined}>{Number(d.slice(8))}</time>;
                return own.length ? (
                  <button key={d} className="slot" aria-pressed={d === day} onClick={() => setPicked(d)} aria-label={`${Number(d.slice(8))} ${own.map((e) => e.short).join(" ")}. ${longDay(d, FULL)}: ${and(own.map((e) => e.title))}`}>
                    {number}{" "}
                    <span className="shapes">{own.map((e) => <i key={e.title} className={calendar.kinds[e.kind].group} style={{ "--size": calendar.kinds[e.kind].weight } as React.CSSProperties} />)}</span>
                    <small>{own.map((e) => <span key={e.title}>{e.short} </span>)}</small>
                  </button>
                ) : (
                  <span key={d} className={d < clock.day ? "slot past" : "slot"}>{number}{holiday && <small title={holiday.name}>Holiday</small>}</span>
                );
              })}
            </div>
          ))}
        </Reveal>
        <p className="shape-key">
          <span><i className="fed" />The Fed</span><span><i className="auction" />Treasury auction</span><span><i className="report" />Economic report</span>
          <span>Larger shapes usually matter more. That order is our own judgement.</span>
        </p>
      </div>

      <div className="ahead-foot">
        <button className="btn primary" onClick={save}>Add these {soon.length} dates to your calendar</button>
        <p>
          This saves a file, bond-dates.ics, that phone and computer calendars can open. It does not update itself.
          {later.length > 0 && ` After these weeks, the Fed decides on ${and(later.map((e) => longDay(e.date, SHORT)))}, ${later[later.length - 1].date.slice(0, 4)}.`}
        </p>
        <details>
          <summary>Read all {soon.length} dates as a list</summary>
          <ol>
            {soon.map((e) => (
              <li key={e.date + e.title}>
                <time dateTime={e.date}>{longDay(e.date, { weekday: "short", ...SHORT, year: "numeric" })}</time>
                <div>
                  <b>{e.title}</b>, {timeOf(e).replace("The", "the")}. {calendar.kinds[e.kind].what} {calendar.kinds[e.kind].surprise}
                </div>
              </li>
            ))}
          </ol>
        </details>
        <p>
          {calendar.unlisted.length > 0 && <><b>Still missing.</b> The New York Fed&apos;s calendar has no coming date yet for {and(calendar.unlisted)}. They appear here once it does. </>}
          Dates come from {calendar.sources.map((s, i) => <span key={s.id}>{i > 0 && (i === calendar.sources.length - 1 ? " and " : ", ")}the <a href={s.url} rel="noreferrer">{s.name}</a></span>)}, read on {longDay(calendar.checked, { ...SHORT, year: "numeric" })}.
          {stale.map((s) => ` We could not read the ${s.name} page that day, so its dates are from ${s.checked ? longDay(s.checked, { ...SHORT, year: "numeric" }) : "an earlier check"}.`)}
          {" "}Auction dates are tentative, and the Fed confirms each meeting at the one before it. Weekly bill auctions and floating-rate notes are left out.
        </p>
      </div>
    </section>
  );
}
