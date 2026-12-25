// Copies Pyodide (Python for the browser) and our Python files into public/engine.
// npm runs this before "dev" and "build".
import fs from "node:fs";

const out = "public/engine/";
fs.mkdirSync(out, { recursive: true });
for (const file of ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]) {
  fs.copyFileSync(`node_modules/pyodide/${file}`, out + file);
}
for (const file of ["boot.mjs", "worker.mjs"]) fs.copyFileSync(`lib/python/${file}`, out + file);
const sources = {};
for (const file of fs.readdirSync("analytics").filter((name) => name.endsWith(".py"))) {
  sources[file] = fs.readFileSync(`analytics/${file}`, "utf8");
}
fs.writeFileSync(out + "analytics.json", JSON.stringify(sources));
