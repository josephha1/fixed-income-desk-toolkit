import type { Metadata } from "next";
import Link from "next/link";
import Reach from "@/components/Reach";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy", description: "What this site knows about you, where it is kept, and how to have it deleted." };

export default function Page() {
  return (
    <div className="privacy">
      <div className="privacy-top">
        <h1>Privacy</h1>
        <p>The site needs nothing from you. If you want the daily email, it needs your email address and nothing else.</p>
        <p className="date">In effect since December 28, 2026</p>
      </div>
      <div>
        <section>
          <h2>Your email address</h2>
          <p>
            When you type your address and press the button, we send a message to it, at most one a day. Your address goes on the list only after you press
            the button behind the link in that message. We use it for the daily email and for nothing else. It is never sold, and never shared for ads.
          </p>
        </section>
        <section>
          <h2>What stays in your browser</h2>
          <p>The site remembers these things on your own device. They are not sent to us, and you can delete them in the settings of your browser.</p>
          <ul>
            <li>Your days, answers and scores in the daily quiz and the trainer.</li>
            <li>The lessons and interview questions you finished, and the notes you wrote in a lesson.</li>
            <li>Your practice trades on the paper desk.</li>
            <li>Which headlines you have seen and when you last looked, so that new ones can be marked.</li>
            <li>Whether you turned motion off, where you put the floating coin, and that you have seen the opening screen.</li>
          </ul>
          <p>If you record yourself in the interview, the sound stays in the open tab and is gone when you close it. The site sets no cookies.</p>
        </section>
        <section>
          <h2>Who handles it</h2>
          <p>
            Resend sends the emails and stores the list. It also keeps a copy of each message it sent for a while, so an address that was typed in but never
            confirmed stays in its records until then. Vercel hosts the site and sees normal server logs, such as IP addresses and which page
            was opened. If you answer the quiz question in an email, the address that opens names the question and your answer, so it can be in those logs too.
            To stop misuse, the forms for signing up and for deleting an address count tries from one internet address. The count is only in the memory of the server and is never saved.
          </p>
          <p>Headlines and sources link to other websites. When you open one, that website has its own rules.</p>
        </section>
        <section>
          <h2>How to leave</h2>
          <p>
            Press the unsubscribe link at the bottom of any email. No more emails come, and Resend keeps your address with a note that you left, so that we do not write to you
            by mistake.
          </p>
          <p>To have the address deleted too, <Link href="/letter/delete">use this page</Link>. It works at any time, whether or not you unsubscribed first.</p>
        </section>
        <section>
          <h2>See or correct it</h2>
          <p>
            All that the list holds about you is your address, the day you joined and whether you unsubscribed. To ask about it, reply to any of the emails
            or write to <Reach />. If your address changed, delete the old one and sign up with the new one.
          </p>
        </section>
        <section>
          <h2>Tracking</h2>
          <p>
            Nobody follows you from this site to others: not us, and no other company through this site. It has no ads and no visitor statistics, and the emails do not
            report whether you opened them. Browsers can send a &ldquo;Do Not Track&rdquo; signal. Because there is nothing to turn off, the site works the same with and without it.
          </p>
        </section>
        <section>
          <h2>Children</h2>
          <p>The daily email is for people aged 13 and older. If a younger child signed up, tell us or <Link href="/letter/delete">delete the address</Link>.</p>
        </section>
        <section>
          <h2>If this page changes</h2>
          <p>The new version is put here with a new date. If we ever want to use your address for something else, we ask you by email first.</p>
        </section>
        <section>
          <h2>Who runs this site</h2>
          <p>
            {SITE.name} runs {SITE.siteName} as an educational project. Questions about your data go to <Reach />. The <Link href="/legal">Legal</Link> page has everything else.
          </p>
        </section>
      </div>
    </div>
  );
}
