// Starts Python with Pyodide and gives it the files from analytics/. scripts/prepare-engine.mjs copies
// this file to public/engine, where everything it asks for sits next to it.

/** Returns call(name, arguments). Both the arguments and the answer are JSON text. */
export async function boot(report) {
  const here = new URL("./", import.meta.url).href;
  report("Fetching the pricing models");
  const [{ loadPyodide }, sources] = await Promise.all([
    import("./pyodide.mjs"),
    fetch(`${here}analytics.json`).then((answer) => answer.json()),
  ]);
  report("Starting Python in your browser");
  const python = await loadPyodide({ indexURL: here });
  report("Loading the bond math");
  python.FS.mkdirTree("/home/pyodide/analytics");
  for (const [file, text] of Object.entries(sources)) {
    python.FS.writeFile(`/home/pyodide/analytics/${file}`, text);
  }
  const engine = python.pyimport("analytics.engine");
  return (name, args) => engine.call(name, args);
}
