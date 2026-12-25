import Link from "next/link";
import { CourseChart, LessonEnd } from "./Course";
import Guilloche from "./Guilloche";
import LessonText from "./LessonText";
import ReadingIndex from "./ReadingIndex";
import Reveal from "./Reveal";
import RingLink from "./RingLink";
import Words, { words } from "./Words";
import { dayOf, LESSONS, minutes } from "@/lib/lessonList";
import { LENGTHS, partsOf } from "@/lib/lessons";
import { PAGES } from "@/lib/pages";

export default function LessonPage({ slug }: { slug: string }) {
  const at = LESSONS.findIndex((each) => each.slug === slug), lesson = LESSONS[at], { opening, parts } = partsOf(lesson);
  const tools = lesson.tools.map((href) => ({ href, name: PAGES.find((page) => page.href === href.split("?")[0])!.name }));
  return (
    <>
      <section className="hero lesson-top">
        <Guilloche petals={12} color="#b7e32e" />
        <Reveal className="wrap">
          <p className="pretitle"><Link href="/lessons">All lessons</Link> <span>{dayOf(lesson)}, {minutes(LENGTHS[at])}</span></p>
          <h1>{words(lesson.name)}</h1>
          <p>{lesson.about}</p>
        </Reveal>
        <CourseChart lengths={LENGTHS} here={slug} />
      </section>
      <div className="lesson">
        <ReadingIndex links={parts.map((part) => [part.id, part.title])} />
        <article className="lesson-text">
          <LessonText blocks={opening} />
          {parts.map((part) => (
            <section key={part.id} id={part.id} className={part.kind} aria-labelledby={`${part.id}-title`}>
              <Words id={`${part.id}-title`}>{part.title}</Words>
              <LessonText blocks={part.blocks} tries={part.kind === "try" ? slug : undefined} />
              {part.kind === "try" && <div className="try-tools">{tools.map((tool) => <RingLink key={tool.href} href={tool.href}>{tool.name}</RingLink>)}</div>}
              {part.kind === "questions" && <RingLink href="/trainer?game=interview">Answer them against the clock</RingLink>}
            </section>
          ))}
        </article>
      </div>
      <LessonEnd slug={slug} />
    </>
  );
}
