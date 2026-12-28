"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import Envelope from "./Envelope";
import { Ring } from "./RingLink";
import Words from "./Words";
import { inNewYork, longDay } from "@/lib/calendar";
import { post } from "@/lib/post";

const INSIDE = ["The latest yields", "What changed", "Today’s dates", "Three headlines", "A quiz question"];
const LOOKS_RIGHT = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/; // the server looks more closely

// One sentence for everything that can go wrong. The names come from the server and from lib/post.ts
const TROUBLE: Record<string, string> = {
  empty: "Type your email address first.",
  email: "That does not look like an email address. Check it for a typo.",
  busy: "That was a lot of tries in a short time. Wait a while, then try again.",
  closed: "Sign-ups are not open yet, so your address was not added.",
  down: "We could not send the email just now. You are not signed up yet. Try again in a few minutes.",
  offline: "We could not reach the site. Check your connection, then try again.",
  lost: "Sign-up did not work here, and you are not signed up. Try again later.",
};

type Props = {
  /** False until the owner has set the email service up. */
  open: boolean;
  /** Where the example of the email is. */
  example?: string;
};

/** Collects an email address. Nobody is on the list until they press the button behind the link that we send. */
export default function Join({ open, example = "/letter" }: Props) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // "idle", "checking", "sent", or one of TROUBLE
  const field = useRef<HTMLInputElement>(null), trap = useRef<HTMLInputElement>(null), result = useRef<HTMLHeadingElement>(null);
  const address = email.trim(), checking = state === "checking", sent = state === "sent";
  const trouble = open ? TROUBLE[state] : null, complete = LOOKS_RIGHT.test(address);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!open || checking) return;
    let next = address ? "email" : "empty";
    if (complete) {
      setState("checking");
      next = await post("/api/letter/join", { email: address, website: trap.current?.value ?? "" });
    }
    setState(next === "ok" ? "sent" : Object.hasOwn(TROUBLE, next) ? next : "lost");
    if (next === "email" || next === "empty") field.current?.focus();
  }
  useEffect(() => { if (sent) result.current?.focus({ preventScroll: true }); }, [sent]);
  const again = () => { setState("idle"); requestAnimationFrame(() => field.current?.focus()); };

  // The candle on the stamp rises with every letter, fills when the address is complete, and falls when it is wrong
  const level = trouble ? -0.6 : complete ? 1 : Math.min(0.8, 0.35 + address.length * 0.025);
  const today = sent ? longDay(inNewYork(Date.now()).day, { month: "short", day: "numeric" }).split(" ") as [string, string] : null;

  return (
    <section className={`join ${checking || sent ? "closed" : ""}`} id="join" aria-labelledby={`${id}title`}>
      <div className="join-say">
        <Words id={`${id}title`}>Bonds before the bell</Words>
        <p>A short email with the latest yields, what changed, what is due today and one quick question.</p>
        <Link href={example} className="ring-link"><span>See an example</span><Ring /></Link>
      </div>

      <div className="letter">
        <div className="letter-sheet">
          <p>Inside every email</p>
          <ul>{INSIDE.map((part) => <li key={part}>{part}</li>)}</ul>
        </div>
        <Envelope level={level} filled={complete && !trouble} mark={today}>
          {sent ? (
            <div className="sent">
              <h3 ref={result} tabIndex={-1}>Check your inbox</h3>
              <p>We sent a message to <b>{address}</b>. Open the link in it and press the button on the page. Without that, nothing else comes.</p>
              <p>Not there after a few minutes? Look in your spam folder. We send at most one a day, so a second try brings no new one until tomorrow.</p>
              <button type="button" className="btn" onClick={again}>Use another address</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <label htmlFor={`${id}email`}>Your email address</label>
              <input ref={field} id={`${id}email`} type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} maxLength={254}
                value={email} readOnly={checking} disabled={!open} aria-invalid={state === "email" || state === "empty" || undefined} aria-describedby={`${id}says`}
                onChange={(e) => { setEmail(e.target.value); setState("idle"); }} />
              {/* Only robots fill this in. "hidden" keeps it away from people, screen readers and autofill */}
              <div hidden><label>Website <input ref={trap} name="website" tabIndex={-1} autoComplete="off" /></label></div>
              <p className="says" id={`${id}says`} aria-live="polite">
                {!open ? "Sign-ups open soon." : checking ? "Sending." : trouble}
              </p>
              <button className="btn primary" disabled={!open} aria-disabled={checking || undefined}>
                {trouble && state !== "email" && state !== "empty" ? "Try again" : "Send me the daily email"}
              </button>
              <noscript><p>Signing up needs JavaScript, and it is turned off in your browser.</p></noscript>
            </form>
          )}
        </Envelope>
        <p className="letter-note">
          Around 7:30 AM New York time on days the stock market opens. Free, for ages 13 and up. Unsubscribe with one click.{" "}
          <Link href="/privacy">What happens to your address</Link>
        </p>
      </div>
    </section>
  );
}
