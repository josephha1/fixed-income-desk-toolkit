"use client";

// Runs the Python files in analytics/ inside the browser, using Pyodide.
import { useEffect, useMemo, useState } from "react";

type Engine = { call: (name: string, args: string) => string };
type Answer<T> = { result: T; error: string | null; ready: boolean };

let loading: Promise<Engine> | undefined;

/** Starts Python once. Later calls share the same copy. */
export function startEngine(report: (stage: string) => void = () => {}): Promise<Engine> {
  loading ??= load(report).catch((problem) => { loading = undefined; throw problem; });
  return loading;
}

async function load(report: (stage: string) => void): Promise<Engine> {
  report("Fetching the pricing models");
  const base = new URL("engine/", document.baseURI).href;
  const [{ loadPyodide }, sources] = await Promise.all([
    import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${base}pyodide.mjs`),
    fetch(`${base}analytics.json`).then((r) => r.json() as Promise<Record<string, string>>),
  ]);
  report("Starting Python in your browser");
  const python = await loadPyodide({ indexURL: base });
  report("Loading the bond math");
  python.FS.mkdirTree("/home/pyodide/analytics");
  for (const [file, text] of Object.entries(sources)) {
    python.FS.writeFile(`/home/pyodide/analytics/${file}`, text);
  }
  return python.pyimport("analytics.engine") as Engine;
}

function useEngine() {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    startEngine().then((e) => active && setEngine(() => e), (problem) => {
      console.error(problem);
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, []);
  return { engine, failed };
}

/** Calls a Python function. Shows `opening` until Python has loaded, and keeps the last good answer on an error. */
export function usePython<T>(name: string, args: object, opening: T): Answer<T> {
  const { engine, failed } = useEngine();
  const text = JSON.stringify(args);
  const answer = useMemo(
    () => (engine ? (JSON.parse(engine.call(name, text)) as { result?: T; error?: string }) : null),
    [engine, name, text],
  );
  const [good, setGood] = useState(opening);
  useEffect(() => { if (answer?.result) setGood(answer.result); }, [answer]);
  return {
    result: answer?.result ?? good,
    error: failed ? "Python could not load, so the inputs are switched off. Reload the page to try again." : answer?.error ?? null,
    ready: engine != null,
  };
}
