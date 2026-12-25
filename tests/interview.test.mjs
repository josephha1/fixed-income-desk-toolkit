// Run with: npm run test:site
// The interview on /trainer reads its questions from the lessons, so the lessons have to keep their shape.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { clock, nextOf, pointsMade, talksIn } from "../lib/interview.ts";
import { LESSONS } from "../lib/lessonList.ts";

const textOf = ({ file }) => readFileSync(new URL(`../docs/lessons/${file}`, import.meta.url), "utf8");
const talks = LESSONS.flatMap((lesson) => talksIn(textOf(lesson), lesson.slug));

test("every question in the lessons has an answer with points to tick", () => {
  const asked = LESSONS.filter((lesson) => /interview questions$/im.test(textOf(lesson)));
  assert.ok(asked.length >= 7);
  assert.equal(talks.length, asked.length * 3);
  assert.equal(new Set(talks.map((talk) => talk.id)).size, talks.length);
  for (const { id, ask, points } of talks) {
    assert.match(ask, /[?.]$/, id);
    assert.ok(points.length >= 2, `${id} has one point only`);
    for (const point of points) assert.match(point, /^[A-Z].+[.?!]$/, id);
    assert.doesNotMatch(ask + points.join(" "), /[*`[\]_<>]/, `${id} has Markdown in it, which the trainer would show as it is`);
  }
});

test("a decimal point or a short sentence does not break a point in two", () => {
  const [talk] = talksIn("# Milestone 9: interview questions\n\n1. Why?\n\n<details><summary>Answer</summary>\n\n1. Cover falls from 1.51x to 1.19x. Not yet. It costs $5.7 million.\n\n</details>", "day-9");
  assert.deepEqual(talk, { id: "day-9-q1", ask: "Why?", points: ["Cover falls from 1.51x to 1.19x.", "Not yet.", "It costs $5.7 million."] });
  assert.deepEqual(talksIn("# Day 1: a lesson\n\n1. Not a question", "day-1"), []);
});

test("new questions come first and in order, then the one with the most missing", () => {
  const [a, b, c] = ["a", "b", "c"].map((id) => ({ id, ask: "Why?", points: ["One.", "Two."] })), all = [a, b, c];
  assert.equal(nextOf(all, []), a);
  assert.equal(nextOf(all, ["a"], a), b);
  assert.equal(nextOf(all, ["b"], b), c);
  assert.equal(nextOf(all, ["c"], c), a);
  const marks = ["a", "a:1", "b", "b:1", "b:2", "c"];
  assert.deepEqual(all.map((talk) => pointsMade(talk, marks)), [1, 2, 0]);
  assert.equal(nextOf(all, marks, b), c);
  assert.equal(nextOf(all, marks, c), a); // never the same one again
  assert.equal(nextOf(all, ["a", "a:1", "a:2", "b", "b:1", "b:2", "c", "c:1", "c:2"], a), b);
});

test("the clock shows minutes and seconds", () => {
  assert.deepEqual([90, 72.9, 9, 0].map(clock), ["1:30", "1:12", "0:09", "0:00"]);
});
