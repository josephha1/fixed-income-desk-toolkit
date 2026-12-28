// Run with: npm run test:site
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import config from "../next.config.ts";
import { IMAGES } from "../lib/images.ts";

const here = (path) => new URL(`../${path}`, import.meta.url), read = (path) => readFileSync(here(path), "utf8");

test("every photo online has a credit, a license and a source", () => {
  const listed = Object.values(IMAGES);
  for (const { src, credit, license, source } of listed) {
    assert.ok(existsSync(here(`public${src}`)), src);
    assert.ok(credit && ["Public domain", "No known restrictions", "Unsplash License"].includes(license) && URL.canParse(source), src);
  }
  assert.deepEqual(readdirSync(here("public/images")).sort(), listed.map(({ src }) => src.split("/").pop()).sort());
});

test("the license list names every package and font of the site, in the version we use", () => {
  const list = read("public/licenses.txt"), lock = JSON.parse(read("package-lock.json")).packages;
  for (const name of [...Object.keys(JSON.parse(read("package.json")).dependencies), "pyodide"]) {
    const { version } = lock[`node_modules/${name}`];
    assert.ok(list.toLowerCase().includes(`${name} ${version}`), `${name} ${version} is missing. Run: node scripts/build-licenses.mjs`);
  }
  for (const font of read("app/layout.tsx").match(/import \{ (.+) \} from "next\/font\/google"/)[1].split(", ")) assert.ok(list.includes(`${font.replaceAll("_", " ")} (font)`), font);
});

test("browsers are told not to show the site inside another one", async () => {
  const [{ source, headers }] = await config.headers(), rules = Object.fromEntries(headers.map((h) => [h.key, h.value]));
  assert.equal(source, "/:path*");
  assert.match(rules["Content-Security-Policy"], /frame-ancestors 'none'/); assert.equal(rules["X-Content-Type-Options"], "nosniff");
  assert.match(rules["Permissions-Policy"], /microphone=\(self\)/); // the interview recorder needs it
});
