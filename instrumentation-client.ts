/** Next.js calls this the moment a page change begins. components/Passage.tsx listens for it. */
export function onRouterTransitionStart(url: string, type: "push" | "replace" | "traverse") {
  dispatchEvent(new CustomEvent("passage", { detail: { url, type } }));
}
