"use client";

import Link from "next/link";
import { useState } from "react";
import RingLink, { Ring } from "./RingLink";
import { dayOf, LESSONS, minutes, type Lesson } from "@/lib/lessonList";
import { toggle, useMarks } from "@/lib/progress";

const address = (lesson: Lesson) => `/lessons/${lesson.slug}`;
const short = ({ slug }: Lesson) => (slug.startsWith("day-") ? slug.slice(4) : "+");

/** The whole course as candles. Each lesson opens where the last one closed, is as tall as it is long, and fills when it is done. */
export function CourseChart({ lengths, here, onPoint }: { lengths: number[]; here?: string; onPoint?: (at: number | null) => void }) {
  const marks = useMarks(), total = lengths.reduce((sum, length) => sum + length, 0);
  return (
    <ol className="course-chart" onPointerLeave={() => onPoint?.(null)}>
      {LESSONS.map((lesson, i) => {
        const before = lengths.slice(0, i).reduce((sum, length) => sum + length, 0), done = marks.includes(lesson.slug);
        return (
          <li key={lesson.slug} className={done ? "done" : undefined}
            style={{ "--from": before / total, "--size": lengths[i] / total, "--i": i } as React.CSSProperties}>
            <Link href={address(lesson)} aria-current={lesson.slug === here ? "page" : undefined}
              aria-label={`${short(lesson)}, ${lesson.name}${done ? ", done" : ""}`}
              onPointerEnter={() => onPoint?.(i)} onFocus={() => onPoint?.(i)} onBlur={() => onPoint?.(null)}>
              <i className="fill-candle" /><b>{short(lesson)}</b>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** The opening of the course: the chart, and the lesson to read next or the one you point at. */
export default function Course({ lengths }: { lengths: number[] }) {
  const marks = useMarks(), [pointed, setPointed] = useState<number | null>(null);
  const done = LESSONS.filter((lesson) => marks.includes(lesson.slug)).length;
  const next = LESSONS.findIndex((lesson) => !marks.includes(lesson.slug)); // -1 when every lesson is done
  const at = pointed ?? next, lesson = LESSONS[at], again = lesson && marks.includes(lesson.slug);
  return (
    <section className="course" aria-labelledby="course">
      {lesson ? (
        <div className="course-now" key={lesson.slug}>
          <p className="pretitle">{dayOf(lesson)}, {minutes(lengths[at])}{again && ", done"}</p>
          <h2 id="course">{lesson.name}</h2>
          <p>{lesson.about}</p>
          <RingLink href={address(lesson)}>{again ? "Read it again" : at !== next ? "Open this lesson" : done ? "Carry on here" : "Start here"}</RingLink>
        </div>
      ) : (
        <div className="course-now">
          <p className="pretitle">Every lesson done</p>
          <h2 id="course">You made it to the desk</h2>
          <p>Now see if it sticks. The trainer asks you about real moves, and any lesson here opens again.</p>
          <RingLink href="/trainer">Open the trainer</RingLink>
        </div>
      )}
      <CourseChart lengths={lengths} onPoint={setPointed} />
      <p className="course-note">
        Each candle is a lesson. It starts where the last one ended, it is as tall as the lesson is long, and it fills when you finish.
        {" "}<b>{done} of {LESSONS.length} done.</b> Your browser remembers that, and nobody else sees it.
      </p>
    </section>
  );
}

/** One line of the list: the day, what it is about, how long it takes, and a candle that is filled when it is done. */
export function LessonRow({ lesson, length, asks }: { lesson: Lesson; length: number; asks: boolean }) {
  const done = useMarks().includes(lesson.slug);
  return (
    <li className={done ? "done" : undefined}>
      <Link href={address(lesson)}>
        <span className="row-day" aria-hidden="true">{short(lesson)}</span>
        <span className="row-words"><strong>{lesson.name}</strong><span>{lesson.about}{asks && " With interview questions."}</span></span>
        <small>{done ? "Done" : minutes(length)}</small>
        <Ring size={44} />
      </Link>
    </li>
  );
}

/** The end of a lesson: mark it as done, then go on to the next one. */
export function LessonEnd({ slug }: { slug: string }) {
  const marks = useMarks(), at = LESSONS.findIndex((lesson) => lesson.slug === slug), next = LESSONS[at + 1];
  const done = marks.includes(slug), count = LESSONS.filter((lesson) => marks.includes(lesson.slug)).length;
  return (
    <section className={`lesson-end${done ? " done" : ""}`} aria-label="End of the lesson">
      <div>
        <button type="button" className="finish" aria-pressed={done} onClick={() => toggle(slug)}><i /><span>{done ? "Done" : "Mark as done"}</span></button>
        <p role="status">{done ? `${count} of ${LESSONS.length} lessons done.` : ""}</p>
      </div>
      <Link className="next-lesson" href={next ? address(next) : "/trainer"}>
        <small>{next ? `Next: ${dayOf(next).toLowerCase()}` : "That was the last one"}</small>
        <strong>{next ? next.name : "Practice in the trainer"}</strong>
        <Ring size={64} />
      </Link>
    </section>
  );
}
