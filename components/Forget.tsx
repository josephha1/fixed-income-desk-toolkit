"use client";

import { useEffect, useId, useRef, useState } from "react";
import Envelope from "./Envelope";
import RingLink from "./RingLink";
import { post } from "@/lib/post";

const START = "Type the address you signed up with. If we have it, we send it a link that deletes it. That way nobody else can do it for you.";
const PRESS = "Press the button to have your address deleted from the daily email. You can sign up again whenever you like.";

// What the page says in every state. The names come from the server and from lib/post.ts
const SAYS: Record<string, [title: string, text: string]> = {
  type: ["Delete your address", START],
  sent: ["Check your inbox", "If that address is on our list, a message with a link is on its way. We send at most one of these a day. Nothing after a few minutes? Look in your spam folder. If it is not there, we may not have your address."],
  press: ["One last press", PRESS],
  gone: ["Your address is deleted", "It is off the list, and no more emails will come. Resend, which sends our emails, keeps a copy of the messages it sent for a while longer."],
  email: ["Delete your address", "That does not look like an email address. Check it for a typo."],
  expired: ["This link no longer works", "It is too old, or a part of it is missing. Type your address to get a new one. We send at most one a day, so if nothing comes, try again tomorrow."],
  closed: ["There is no list yet", "The daily email has not started, so we have no addresses."],
  busy: ["One moment, please", "That was a lot of tries in a short time. Wait ten minutes, then try again."],
  down: ["That did not go through", "We could not do it just now, and nothing was changed. Try again in a few minutes."],
  offline: ["We could not reach the site", "We cannot tell whether it worked. Check your connection, then try again."],
  lost: ["That did not work", "The site did not answer as it should. Try again later."],
};
const ENDS = ["sent", "gone", "closed"];

/** Lets someone delete their address without asking anyone. With a link from our message it asks for one press, and without one it asks for the address. */
export default function Forget({ open }: { open: boolean }) {
  const id = useId();
  const [state, setState] = useState(open ? "type" : "closed"); // one of SAYS
  const [working, setWorking] = useState(false), [linked, setLinked] = useState(false), [email, setEmail] = useState("");
  const token = useRef(""), title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) return;
    // The part after # never leaves the browser until someone presses the button
    const read = () => { token.current = location.hash.slice(1); setLinked(!!token.current); setState(token.current ? "press" : "type"); };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, [open]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (working) return;
    setWorking(true);
    const answer = await post("/api/letter/forget", linked ? { token: token.current } : { email: email.trim() });
    const next = answer === "ok" ? (linked ? "gone" : "sent") : Object.hasOwn(SAYS, answer) ? answer : "lost";
    if (next === "gone" || next === "expired") { // the link is used up, so the page goes back to asking for an address
      history.replaceState(null, "", location.pathname);
      token.current = ""; setLinked(false);
    }
    setWorking(false);
    setState(next);
    title.current?.focus({ preventScroll: true });
  }

  const [heading, text] = SAYS[state], ended = ENDS.includes(state);
  return (
    <section className="confirm">
      <Envelope level={state === "gone" ? -1 : ended ? 0.2 : 0.5} filled={state !== "gone"} mark={state === "gone" ? ["Off the", "list"] : null}>
        <h1 ref={title} tabIndex={-1}>{heading}</h1>
        <p id={`${id}says`}>{text}</p>
        {!ended && (
          <form onSubmit={send} noValidate>
            {!linked && (
              <>
                <label htmlFor={`${id}email`}>Your email address</label>
                <input id={`${id}email`} type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} maxLength={254}
                  value={email} readOnly={working} aria-invalid={state === "email" || undefined} aria-describedby={`${id}says`} onChange={(e) => setEmail(e.target.value)} />
              </>
            )}
            <button className="btn primary" aria-disabled={working || undefined}>
              {working ? "One moment" : linked ? "Yes, delete my address" : "Send me the link"}
            </button>
          </form>
        )}
        {ended && <RingLink href="/">Go to the home page</RingLink>}
        <p className="unseen" role="status">{working ? "One moment." : ""}</p>
        <noscript><p>This page needs JavaScript, and it is turned off in your browser.</p></noscript>
      </Envelope>
    </section>
  );
}
