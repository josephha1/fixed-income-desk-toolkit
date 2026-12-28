// Writes public/licenses.txt: the licenses of everything that the site hands to a visitor's browser. Most of them ask for that.
// The font, Pyodide and Python texts are in licenses/. The others come with the packages in node_modules.
// Run it after adding or updating a package or a font: node scripts/build-licenses.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const here = (path) => new URL(`../${path}`, import.meta.url), read = (path) => readFileSync(here(path), "utf8").trim();
const PACKAGES = ["next", "react", "react-dom", "scheduler", "styled-jsx", "client-only", "@swc/helpers", "three", "marked"];

function fromPackage(name) {
  const { version, license } = JSON.parse(read(`node_modules/${name}/package.json`));
  const file = readdirSync(here(`node_modules/${name}`)).find((f) => /^licen[sc]e/i.test(f));
  const text = file ? read(`node_modules/${name}/${file}`) : `The package carries no license text of its own. Its package.json names the ${license} license.`;
  return [`${name} ${version}`, license, `https://www.npmjs.com/package/${name}`, text];
}

const pyodide = JSON.parse(read("node_modules/pyodide/package.json")).version;
const parts = [
  ["Syne (font)", "SIL Open Font License 1.1", "https://gitlab.com/bonjour-monde/fonderie/syne-typeface", read("licenses/syne.txt")],
  ["Instrument Sans (font)", "SIL Open Font License 1.1", "https://github.com/Instrument/instrument-sans", read("licenses/instrument-sans.txt")],
  ["JetBrains Mono (font)", "SIL Open Font License 1.1", "https://github.com/JetBrains/JetBrainsMono", read("licenses/jetbrains-mono.txt")],
  [`Pyodide ${pyodide}, which runs Python in your browser`, "Mozilla Public License 2.0", `Its source code: https://github.com/pyodide/pyodide/tree/${pyodide}`, read("licenses/pyodide.txt")],
  ["Python and its standard library, inside Pyodide", "Python Software Foundation License 2", "https://www.python.org", read("licenses/python.txt")],
  ...PACKAGES.map(fromPackage),
];

const line = "=".repeat(78);
writeFileSync(here("public/licenses.txt"), [
  "Software and fonts on this site, and their licenses.\nNothing here was changed, except that code and fonts were made smaller for the web.",
  ...parts.map(([name, license, link, text]) => `${line}\n${name}\n${license}\n${link}\n${line}\n\n${text}`),
].join("\n\n\n") + "\n");
console.log(`public/licenses.txt: ${parts.length} parts`);
