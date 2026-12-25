// Reads the lessons while the site is built, so a visitor gets finished pages. Only pages may import this file, not components in the browser.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { marked, type Token } from "marked";
import { talksIn, type Chapter } from "./interview";
import { dayOf, LESSONS, type Lesson } from "./lessonList";

const WORDS_A_MINUTE = 200;

/** One part of a lesson, from one heading to the next. The kinds look different on the page. */
export type Part = { id: string; title: string; kind: "text" | "try" | "questions"; blocks: Token[] };
const TRY = ["Try it", "Your turn"];

const textOf = (file: string) => readFileSync(join(process.cwd(), "docs/lessons", file), "utf8");

/** How long a lesson is, in minutes of reading. Code does not count. */
export function minutesOf({ file }: Lesson) {
  return textOf(file).replace(/```.*?```/gs, "").split(/\s+/).length / WORDS_A_MINUTE;
}
export const LENGTHS = LESSONS.map(minutesOf);

/** Cuts a lesson at its headings. The first heading is its name, which the page shows by itself. */
export function partsOf({ file }: Lesson): { opening: Token[]; parts: Part[] } {
  const [, ...tokens] = marked.lexer(textOf(file)), opening: Token[] = [], parts: Part[] = [];
  for (const token of tokens) {
    if (token.type === "heading") {
      const kind = token.depth === 1 ? "questions" : TRY.includes(token.text) ? "try" : "text";
      const title = kind === "questions" ? "Interview questions" : token.text; // the milestones are steps of building this site
      parts.push({ id: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"), title, kind, blocks: [] });
    } else if (token.type !== "space") (parts.at(-1)?.blocks ?? opening).push(token);
  }
  return { opening, parts };
}

/** The interview questions, lesson by lesson. */
export const CHAPTERS: Chapter[] = LESSONS.map((lesson) => ({ slug: lesson.slug, day: dayOf(lesson).split(/ of | lesson/)[0], name: lesson.name, talks: talksIn(textOf(lesson.file), lesson.slug) }))
  .filter((chapter) => chapter.talks.length);
export const hasQuestions = ({ slug }: Lesson) => CHAPTERS.some((chapter) => chapter.slug === slug);
