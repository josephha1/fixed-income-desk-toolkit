// Run with: npm run test:site
// The course list in lib/lessonList.ts and the Markdown files in docs/lessons have to tell the same story.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { dayOf, LESSONS, minutes } from "../lib/lessonList.ts";
import { PAGES } from "../lib/pages.ts";

const root = new URL("../", import.meta.url);
const textOf = ({ file }) => readFileSync(new URL(`docs/lessons/${file}`, root), "utf8");

test("every file is a lesson, and every lesson has a file", () => {
  assert.deepEqual(LESSONS.map((lesson) => lesson.file).sort(), readdirSync(new URL("docs/lessons", root)).sort());
  assert.equal(new Set(LESSONS.map((lesson) => lesson.slug)).size, LESSONS.length);
});

test("the days are in order, and each name is the heading of its file", () => {
  const days = LESSONS.filter((lesson) => lesson.slug.startsWith("day-"));
  days.forEach((lesson, i) => {
    assert.equal(lesson.slug, `day-${i + 1}`);
    assert.equal(dayOf(lesson), `Day ${i + 1} of ${days.length}`);
  });
  for (const lesson of LESSONS) {
    const [, start, name] = textOf(lesson).match(/^# ([^:\n]+): (.+)\n/);
    assert.equal(start.toLowerCase().replace(" ", "-"), lesson.slug);
    assert.equal(name.toLowerCase(), lesson.name.toLowerCase());
  }
});

test("every lesson leads to pages that exist and has something to try", () => {
  for (const lesson of LESSONS) {
    assert.ok(lesson.tools.length, lesson.slug);
    for (const tool of lesson.tools) assert.ok(PAGES.some((page) => page.href === tool.split("?")[0]), `${lesson.slug}: ${tool}`);
    assert.match(textOf(lesson), /^## (Try it|Your turn)$/m, lesson.slug);
  }
});

test("a lesson only names code that is still there", () => {
  let named = 0;
  for (const lesson of LESSONS) {
    for (const [, file] of textOf(lesson).matchAll(/`((?:analytics|app|components|docs|lib|scripts|tests)\/[\w./-]+\.\w+)`/g)) {
      named++;
      assert.ok(existsSync(new URL(file, root)), `${lesson.slug}: ${file}`);
    }
  }
  assert.ok(named > 15, `only ${named} files were found, so this test may have stopped looking`);
});

test("lengths are said in words", () => {
  assert.deepEqual([0.2, 1.4, 1.6].map(minutes), ["1 minute", "1 minute", "2 minutes"]);
});
