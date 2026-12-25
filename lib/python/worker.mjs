// Runs Python in the background, so the page keeps moving while it thinks. lib/engine.ts talks to it.
import { boot } from "./boot.mjs";

const python = boot((stage) => postMessage({ stage }));
python.then(() => postMessage({ ready: true }), (problem) => postMessage({ failed: String(problem) }));

onmessage = async ({ data: { id, name, args } }) => {
  try {
    postMessage({ id, answer: (await python)(name, args) });
  } catch (problem) {
    postMessage({ id, failed: String(problem) });
  }
};
