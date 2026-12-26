import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy", description: "What this site knows about you, where it is kept, and how to have it deleted." };

export default function Page() {
  const owner = SITE.linkedin ? <a href={SITE.linkedin} target="_blank" rel="noreferrer">{SITE.name}</a> : SITE.name;
  return (
    <div className="privacy">
      <div className="privacy-top">
        <h1>Privacy</h1>
        <p>The site needs nothing from you. If you want the daily email, it needs your email address and nothing else.</p>
        <p className="date">December 26, 2026</p>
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
            To stop misuse, the sign-up form counts tries from one internet address. The count is only in the memory of the server and is never saved.
          </p>
          <p>Headlines and sources link to other websites. When you open one, that website has its own rules.</p>
        </section>
        <section>
          <h2>How to leave</h2>
          <p>
            Press the unsubscribe link at the bottom of any email. To have your address deleted as well, reply to any of the emails and ask for it.
          </p>
        </section>
        <section>
          <h2>Children</h2>
          <p>The daily email is not for children under 13.</p>
        </section>
        <section>
          <h2>Who runs this site</h2>
          <p>{owner} runs {SITE.siteName} as an educational project. You can sign up for the <Link href="/letter">daily email here</Link>.</p>
        </section>
      </div>
    </div>
  );
}
