"use client";

// Runs the Python files in analytics/ inside the browser. Python works in the background (lib/python/worker.mjs),
// so sliders and animations stay smooth while it is busy.
import { useEffect, useRef, useState } from "react";

/** Calls one Python function. Arguments and answer are JSON text. */
type Engine = (name: string, args: string) => Promise<string>;
type Answer<T> = { result: T; error: string | null; ready: boolean };
type Report = (stage: string) => void;

let loading: Promise<Engine> | undefined;

/** Starts Python once. Later calls share the same copy. */
export function startEngine(report: Report = () => {}): Promise<Engine> {
  loading ??= load(report).catch((problem) => { loading = undefined; throw problem; });
  return loading;
}

async function load(report: Report): Promise<Engine> {
  const folder = new URL("/engine/", location.href).href;
  try {
    return await inBackground(`${folder}worker.mjs`, report);
  } catch {
    // Some sites that embed pages do not allow workers. Python then runs on the page itself.
    const { boot } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${folder}boot.mjs`) as {
      boot: (report: Report) => Promise<(name: string, args: string) => string>;
    };
    const call = await boot(report);
    return async (name, args) => call(name, args);
  }
}

function inBackground(file: string, report: Report): Promise<Engine> {
  type Message = { stage?: string; ready?: true; id?: number; answer?: string; failed?: string };
  return new Promise((started, failed) => {
    const worker = new Worker(file, { type: "module" });
    const waiting = new Map<number, { answer: (text: string) => void; fail: (problem: Error) => void }>();
    let last = 0;
    const ask: Engine = (name, args) => new Promise((answer, fail) => {
      waiting.set(++last, { answer, fail });
      worker.postMessage({ id: last, name, args });
    });
    worker.onerror = () => {
      const problem = new Error("Python could not run in the background.");
      failed(problem);
      waiting.forEach((w) => w.fail(problem));
      waiting.clear();
    };
    worker.onmessage = ({ data }: MessageEvent<Message>) => {
      if (data.stage) return report(data.stage);
      if (data.ready) return started(ask);
      const one = waiting.get(data.id ?? 0);
      if (!one) { worker.terminate(); return failed(new Error(data.failed)); }
      waiting.delete(data.id!);
      if (data.answer != null) one.answer(data.answer); else one.fail(new Error(data.failed));
    };
  });
}

const BROKEN = "Python could not load, so the inputs are switched off. Reload the page, or try a newer browser.";

/**
 * Calls a Python function. Shows `opening` until Python has loaded, and keeps the last good answer on an error.
 * The answer to a change arrives a few hundredths of a second later, so `result` can briefly belong to the inputs before.
 * `args` is null while the page is still waiting for something it needs, such as a data file. Nothing is asked until then.
 */
export function usePython<T>(name: string, args: object | null, opening: T): Answer<T> {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [state, setState] = useState<{ result: T; error: string | null }>({ result: opening, error: null });
  const text = args && JSON.stringify(args);
  const newest = useRef(text), busy = useRef(false), here = useRef(true);
  newest.current = text;

  useEffect(() => {
    here.current = true;
    startEngine().then((e) => { if (here.current) setEngine(() => e); }, (problem) => {
      console.error(problem);
      if (here.current) setState((old) => ({ ...old, error: BROKEN }));
    });
    return () => { here.current = false; };
  }, []);

  // One question at a time. If the inputs moved while Python was working, ask again with the newest ones.
  useEffect(() => {
    if (!engine || busy.current || !text) return;
    busy.current = true;
    (async () => {
      for (let asked = ""; here.current && newest.current && asked !== newest.current;) {
        asked = newest.current;
        const { result, error } = JSON.parse(await engine(name, asked)) as { result?: T; error?: string };
        if (here.current) setState((old) => ({ result: result ?? old.result, error: error ?? null }));
      }
    })().catch((problem) => {
      console.error(problem);
      if (here.current) setState((old) => ({ ...old, error: BROKEN }));
    }).finally(() => { busy.current = false; });
  }, [engine, name, text]);

  return { ...state, ready: engine != null && state.error !== BROKEN };
}
