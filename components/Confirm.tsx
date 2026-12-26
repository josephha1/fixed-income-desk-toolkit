"use client";

import { useEffect, useRef, useState } from "react";
import Envelope from "./Envelope";
import RingLink from "./RingLink";
import { post } from "@/lib/post";

// What the page says in every state. "ready" and "working" share one text, so that nothing jumps while the server works.
const SAYS: Record<string, [title: string, text: string]> = {
  ready: ["One last press", "Press the button to get the daily email. We ask here because some mail programs open every link by themselves."],
  done: ["You are on the list", "Your first email comes on the next morning the New York stock market opens, between about 7:15 and 7:30 AM New York time."],
  missing: ["Nothing to confirm", "This address has no sign-up in it. If you have pressed the button before, you are all set. If not, open the link in our message again, or sign up once more."],
  expired: ["This link no longer works", "It is too old, or a part of it is missing. Sign up again to get a new one. We send at most one message a day, so if nothing comes, try again tomorrow."],
  closed: ["Sign-ups are not open yet", "Your address was not added. Please come back another day."],
  down: ["That did not go through", "We could not add your address just now. Try again in a few minutes."],
  busy: ["One moment, please", "That was a lot of tries in a short time. Wait ten minutes, then press again."],
  offline: ["We could not reach the site", "We cannot tell whether it worked. Check your connection, then press again to be sure."],
  lost: ["That did not work", "The site did not answer as it should. Try again later."],
};
const RETRY = ["down", "busy", "offline", "lost"];

/** The page behind the link in our first message. It never confirms by itself, because mail scanners open links too. */
export default function Confirm() {
  const [state, setState] = useState("ready"); // one of SAYS, or "working"
  const token = useRef(""), title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // The part after # never leaves the browser until someone presses the button
    const read = () => { token.current = location.hash.slice(1); setState(token.current ? "ready" : "missing"); };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  async function confirm() {
    if (state === "working" || !token.current) return;
    setState("working");
    const answer = await post("/api/letter/confirm", { token: token.current }), next = answer === "ok" ? "done" : Object.hasOwn(SAYS, answer) ? answer : "lost";
    if (next === "done") history.replaceState(null, "", location.pathname); // a copied address must not carry the token
    setState(next);
    title.current?.focus({ preventScroll: true });
  }

  const [heading, text] = SAYS[state] ?? SAYS.ready, done = state === "done", asks = ["ready", "working", ...RETRY].includes(state);
  return (
    <section className="confirm">
      <Envelope level={done ? 1 : asks ? 0.5 : -0.6} filled={done} mark={done ? ["On the", "list"] : null}>
        <h1 ref={title} tabIndex={-1}>{heading}</h1>
        <p>{text}</p>
        {asks && (
          <button type="button" className="btn primary" aria-disabled={state === "working" || undefined} onClick={confirm}>
            {state === "working" ? "One moment" : RETRY.includes(state) ? "Try again" : "Yes, send me the daily email"}
          </button>
        )}
        {done && <RingLink href="/quiz">Play today&rsquo;s quiz</RingLink>}
        {(state === "missing" || state === "expired") && <RingLink href="/letter">Sign up again</RingLink>}
        {state === "closed" && <RingLink href="/">Go to the home page</RingLink>}
        <p className="unseen" role="status">{state === "working" ? "One moment." : ""}</p>
        <noscript><p>This page needs JavaScript, and it is turned off in your browser.</p></noscript>
      </Envelope>
    </section>
  );
}
