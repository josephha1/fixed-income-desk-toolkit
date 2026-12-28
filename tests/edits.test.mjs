// Run with: npm run test:site
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readEdits } from "../lib/edits.ts";

const file = JSON.parse(readFileSync(new URL("../EDIT-THE-SITE.json", import.meta.url), "utf8"));

test("the file for everyday changes can be read", () => {
  assert.ok(readEdits(file).name);
});

test("a mistake is named in a plain sentence", () => {
  const wrong = (change, words) => assert.throws(() => readEdits({ ...file, ...change }), words);
  wrong({ "your name": "" }, /"your name" is empty/);
  wrong({ "your name": undefined }, /"your name" is missing/);
  wrong({ "your LinkedIn": "linkedin.com/in/me" }, /"your LinkedIn" has to start with https/);
  wrong({ "contact email": "me at example.com" }, /"contact email" has to be one email address/);
  wrong({ "notice link": "javascript:alert(1)" }, /"notice link" has to start with https/);
  wrong({ "home headline": ["This line is far too long"] }, /"home headline" needs/);
  wrong({ notice: "x".repeat(161) }, /"notice" is too long/);
});

test("empty means left out, and an address keeps only its first part", () => {
  const edits = readEdits({ ...file, notice: "", "your LinkedIn": "", "web address": "https://www.example.com/news" });
  assert.deepEqual([edits.notice, edits.linkedin, edits.address], ["", null, "https://www.example.com"]);
});
