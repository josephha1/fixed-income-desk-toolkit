import type { Metadata } from "next";
import Course, { LessonRow } from "@/components/Course";
import Hero from "@/components/Hero";
import Words from "@/components/Words";
import { LESSONS, STAGES } from "@/lib/lessonList";
import { LENGTHS } from "@/lib/lessons";
import { pageInfo } from "@/lib/pages";

export const metadata: Metadata = pageInfo("/lessons");

export default function Page() {
  const total = Math.round(LENGTHS.reduce((sum, length) => sum + length, 0));
  return (
    <>
      <Hero title={"From zero\nto the desk."} image="hidden">
        Fourteen short days on rates, bonds and buyouts, and two extras. About {total} minutes of reading in all. Each lesson ends with something to try on this site and three interview questions.
      </Hero>
      <Course lengths={LENGTHS} />
      <div className="stages">
        {STAGES.map((stage, s) => (
          <section key={stage.name} aria-labelledby={`stage-${s}`}>
            <div className="stage-name"><Words id={`stage-${s}`}>{stage.name}</Words><p>{stage.about}</p></div>
            <ol>{stage.lessons.map((lesson) => <LessonRow key={lesson.slug} lesson={lesson} length={LENGTHS[LESSONS.indexOf(lesson)]} />)}</ol>
          </section>
        ))}
      </div>
    </>
  );
}
