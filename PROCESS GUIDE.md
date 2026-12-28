# PROCESS GUIDE

How to put this site online at your own address, keep it running, and change it later. Prices and steps were checked on December 26, 2026. You need about 30 minutes for the site and 30 more for the daily email, and there is nothing to install.

| Part | What you do | Time |
| --- | --- | --- |
| [1](#1-put-the-site-online) | Put the site online, free | 10 minutes |
| [2](#2-add-your-own-domain) | Buy a domain and connect it | 15 minutes |
| [3](#3-check-that-it-works) | Check that it works | 5 minutes |
| [4](#4-change-the-site) | Change the site whenever you like | 2 minutes each time |
| [5](#5-turn-on-the-daily-email) | Turn on the daily email | 30 minutes |
| [6](#6-if-something-goes-wrong) | Fix a problem | |
| [7](#7-the-legal-part) | Keep it legal | Read once, 5 minutes |

## What it costs

| | Price | Do you need it? |
| --- | --- | --- |
| GitHub, which holds the code and updates the data | $0 | Yes |
| Vercel Hobby, which runs the site | $0 a month | Yes |
| A `.com` domain | About $12 a year | Yes, for your own address |
| Resend, which keeps the email list and sends the daily email | $0 up to 1,000 readers. After that, $40 a month for up to 5,000 | Only for the daily email |
| Vercel Pro | $20 a month | No, unless the site earns money or outgrows the free plan |
| A morning brief written by AI | Pay per use | No. Simple rules write it for free |

**Expect about $12 a year, or $1 a month.** Tax can be added.

A domain's price can jump after the first year, so compare the renewal price. These are [Vercel's prices](https://vercel.com/domains/pricing):

| Ending | First year | Each year after |
| --- | ---: | ---: |
| .com | $11.90 | $11.90 |
| .org | $9.99 | $10.99 |
| .dev | $9.99 | $13.00 |
| .me | $13.99 | $20.00 |
| .finance | $11.99 | $61.00 |
| .io | $14.99 | $66.70 |

A `.com` costs about the same at [Cloudflare and Porkbun](https://costgoat.com/compare/domains/com). Namecheap starts near $12 and renews near $20.

## 1. Put the site online

1. Open [vercel.com/signup](https://vercel.com/signup). Choose the **Hobby** plan and **Continue with GitHub**, and sign in as `josephha1`.
2. Open [vercel.com/new](https://vercel.com/new). If the list of repositories is empty, choose to install the Vercel app on GitHub and give it access to `fixed-income-desk-toolkit`.
3. Beside `fixed-income-desk-toolkit`, press **Import**.
4. Change nothing. The preset should say **Next.js**. Press **Deploy**.
5. Wait a few minutes. You get an address that ends in `.vercel.app`. **The site is now public, and anyone with the address can open it.**

Open that address in a private browser window. If it asks you to log in to Vercel, open the project's **Settings**, then **Deployment Protection**, and turn protection off for production.

## 2. Add your own domain

Pick something short that is easy to say out loud. Leave out the names of banks and employers, because those are trademarks.

### The easy way: buy it from Vercel

Vercel sets everything up for you.

1. Open [vercel.com/domains](https://vercel.com/domains), search for a name, and buy it. Use the same email as your Vercel account, so that your contact details are confirmed automatically. Otherwise, answer the email that asks you to confirm them, or the domain can be suspended.
2. Open your project, then **Settings**, then **Domains**. If the new domain is not listed, press **Add Existing** and type it.
3. Accept the suggestion to add the `www` version too. Let the plain address redirect to `www`, which is what Vercel recommends.

### If you buy it somewhere else

1. In your Vercel project, open **Settings**, then **Domains**, and press **Add Existing**. Type your domain, and add the `www` version as well.
2. Vercel shows two records. Copy its exact values, because they differ for each project.
3. At the shop where you bought the domain, open the **DNS** settings. Delete any old A, AAAA or CNAME record for `@` and `www`, then add the two from Vercel:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | The number that Vercel shows |
| CNAME | `www` | The address that Vercel shows |

4. Wait until Vercel shows the domain as ready. This often takes minutes and can take a day or more. The padlock (HTTPS) comes by itself.

### Tell the site its new address

Do this once, so that shared links and Google use the right address.

1. Open [EDIT-THE-SITE.json](https://github.com/josephha1/fixed-income-desk-toolkit/edit/main/EDIT-THE-SITE.json).
2. Set `"web address"` to your full address, such as `"https://www.yourname.com"`.
3. Press **Commit changes**.

## 3. Check that it works

- [ ] The site opens on your phone with Wi-Fi turned off.
- [ ] The address shows a padlock.
- [ ] The address without `www` leads to the same site.
- [ ] **News** says that it was checked just now.
- [ ] In the **Bond lab**, the sliders work after a few seconds.
- [ ] On GitHub, the [Update market data](https://github.com/josephha1/fixed-income-desk-toolkit/actions/workflows/update-data.yml) page shows green check marks.

Then add the address to your GitHub page: open [the repository](https://github.com/josephha1/fixed-income-desk-toolkit), press the gear beside **About**, and paste it under **Website**.

### Does it stay online by itself?

Yes. Your computer can be off. The numbers and the news keep updating without you:

- While someone reads, the site checks Treasury yields every 15 minutes and the news every five.
- On weekdays GitHub looks for new data every hour, saves it, and Vercel puts the new version online. GitHub sometimes runs hours late.

No host can promise that a site never goes down. The free plan has monthly limits, and Vercel can pause a site that goes over them. The main one is 100 GB of traffic. A first visit to a lab uses about 7 MB, so that is roughly 14,000 of those visits a month. Vercel emails you as you get close.

Keep the domain on **automatic renewal** and your card up to date. If a domain runs out, the site disappears from that address.

## 4. Change the site

Every change works the same way: you save it on GitHub, and Vercel puts it online for everyone. Expect a few minutes. If a change is broken, the old version stays online.

### Words, name, headline or a notice: use the edit file

**[Open EDIT-THE-SITE.json](https://github.com/josephha1/fixed-income-desk-toolkit/edit/main/EDIT-THE-SITE.json)**, change the text between the quotes on the right, and press **Commit changes** twice.

| Line | What it changes |
| --- | --- |
| `site name` | The name beside the logo. Up to 20 characters |
| `browser title` | The name on the browser tab and in Google |
| `your name` | The name at the bottom of every page |
| `your LinkedIn` | Where your name leads |
| `contact email` | An address on the Legal and Privacy pages where visitors can reach you. **Everyone can see it.** Leave it empty to show only your LinkedIn |
| `copyright year` | The year at the bottom |
| `home headline` | The large words on the home page. One to three lines, up to 16 characters each |
| `home introduction` | The sentence under the headline |
| `notice` | A bright strip on the home page, such as "New: the Paper desk". Leave it empty to hide it |
| `notice link` | Where the notice leads. It can stay empty |
| `web address` | Your own domain |

Keep the quotes and the commas. The last line has no comma. To put a quotation mark inside the text, write `\"`.

### Other words

Open the file on GitHub, press the pencil, change the words, and press **Commit changes**.

| To change | Open |
| --- | --- |
| A lesson | [docs/lessons](docs/lessons) |
| A glossary word | [lib/terms.ts](lib/terms.ts) |
| The name and description of a page in the menu | [lib/pages.ts](lib/pages.ts) |
| The words on one page | `page.tsx` in that page's folder in [app](app) |
| Colors | The lines that start with `--` at the top of [app/globals.css](app/globals.css) |

### Anything bigger

Ask Claude in your project, in plain words: "Add a page about municipal bonds and put it online." Claude makes the change, tests it and saves it to GitHub. From there it goes online by itself.

### See whether a change is online

Open your project on [vercel.com](https://vercel.com/dashboard) and look at **Deployments**. The newest line says **Building**, then **Ready**. Reload your site, and the change is there.

## 5. Turn on the daily email

The sign-up form is on the home page and on the **Daily email** page. It says "Sign-ups open soon" until you finish this part. You need your own domain first, because email cannot be sent from a `.vercel.app` address.

Once it is on, the email goes out by itself on every day that the New York stock market opens, between about 7:15 and 7:30 AM New York time. Weekends and market holidays are skipped.

### Set up Resend

1. Open [resend.com/signup](https://resend.com/signup) and make a free account.
2. Open [Domains](https://resend.com/domains) and add `mail.` in front of your domain, such as `mail.yourname.com`.
3. If you bought the domain from Vercel, press **Auto Configure** and allow it. Otherwise copy each record that Resend shows into the **DNS** settings at your domain shop, then press **Verify DNS Records**. This takes minutes, or sometimes a few hours.
4. Leave open tracking and click tracking **off**. The privacy page does not mention tracking.
5. Open [API Keys](https://resend.com/api-keys) and create a key with **full access**. A key that can only send is not enough, because the site also keeps the list. Copy the key now, because Resend shows it only once.

### Give Vercel the five settings

In your Vercel project, open **Settings**, then **Environment Variables**. Add these for **Production**, and mark the first two as sensitive.

| Name | Value |
| --- | --- |
| `RESEND_API_KEY` | The key from Resend. It starts with `re_` |
| `CRON_SECRET` | A random password of 40 letters and numbers, made by a password manager. Do not make one up. At least 32 are needed |
| `LETTER_FROM` | The sender, such as `daily@mail.yourname.com`. The part after `@` has to be the domain in Resend |
| `LETTER_REPLY_TO` | An inbox that you read. Replies, test copies and warnings go there, and **readers can see it** |
| `LETTER_ADDRESS` | A postal address. **Every reader sees it** |

**About the postal address:** US law asks for a valid one in promotional email. It can be a street address, a PO box registered with the Postal Service, or a [registered private mailbox](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business). If you do not want strangers to see where you live, rent a PO box or a mailbox. That costs extra.

Then open **Deployments**, press the three dots on the newest one, and choose **Redeploy**. New settings only count after that.

### Try it before anyone else

1. In the evening, open your project on Vercel, then **Observability**, then **Schedules**. Choose `daily-email` and press **Run Schedule**. A copy marked **[Test]** arrives at your reply address. Nobody else gets it.
2. Sign up on your own site, open the message, and press the button on the page. You should appear in Resend under **Audience**.
3. The next morning that the market opens, the first real email comes. If it is in the spam folder, mark it as not spam.

**Between 7:00 and 9:30 AM on a trading day, Run Schedule sends the real email to everyone.** It still goes out only once a day.

### Limit how often strangers can use the form

The site already counts tries. Vercel can do it more firmly, and one such rule is free.

1. In your Vercel project, open **Firewall**, then **Configure**, then **New Rule**.
2. Set **If** to **Request Path**, **Starts with**, `/api/letter/`. Do not limit the schedule: add a second condition, **Request Path**, **Does not equal**, `/api/letter/send`.
3. Set **Then** to **Rate Limit**, with a window of 10 minutes and 10 requests, counted by **IP**.
4. Press **Save Rule**, **Review Changes** and **Publish**.

### Look after it

- **Readers:** Resend lists them under **Audience**. The unsubscribe link in every email works by itself.
- **Someone wants to be deleted:** they can do it themselves on your site, at `/letter/delete`. If they write to you instead, delete their contact in Resend.
- **Do not delete people who only unsubscribed.** Resend keeps them marked, so that nobody writes to them by mistake.
- **Stop for a while:** on Vercel, open the `daily-email` schedule, open the menu next to **Run Schedule**, and choose **Disable**. It stays off until you choose **Enable**.
- **Free limits:** 1,000 readers, and 100 confirmation messages a day.
- **Stay subscribed yourself.** If nothing has come by 9 AM on a trading day, look at the table below.
- **Quiz questions:** there are 120 in [lib/quizBank.ts](lib/quizBank.ts), enough for 40 days before they repeat. You can add more. Never change the `id` of an old one, because sent emails link to it.

## 6. If something goes wrong

| Problem | What to do |
| --- | --- |
| The newest deployment says **Error** | Your site is still online in its last good version. Open the deployment and read the red lines. A mistake in the edit file is named there, such as `"your name" is empty`. Correct it and commit again |
| A change looks wrong | On GitHub, open [the list of commits](https://github.com/josephha1/fixed-income-desk-toolkit/commits/main), open the change, and undo it by editing the file back |
| You need the old version right now | On Vercel, open the project and press **Instant Rollback**. After that, new changes do **not** go online until you press **Manage** and choose the newest deployment |
| The domain says **Invalid Configuration** | Compare the records at your domain shop with the ones Vercel shows. Remove old records with the same name |
| The numbers are old | Yields come out on trading days only. If a trading day is missing, open [Update market data](https://github.com/josephha1/fixed-income-desk-toolkit/actions/workflows/update-data.yml) and press **Run workflow** |
| Sign-up still says "Sign-ups open soon" | One of the five settings is missing or cannot be right, or you have not redeployed since. `CRON_SECRET` needs at least 32 characters |
| The daily email did not come | In Resend, open **Broadcasts**. If today's is there, look in your spam folder. If it is a draft, open it and send it once. If it is missing, open **Logs** on Vercel and look for "Daily email" |
| The email says that its numbers are older | The Treasury had not answered by 8:45 AM. The next email is normal again |
| The site says it is paused | A free limit was passed. Vercel's email says which one. Wait, or move to Pro |

## 7. The legal part

This is general information from December 28, 2026, for a free, educational site that is yours alone. It is not legal advice.

**What the law asks of you**

| Rule | How the site handles it | What is left for you |
| --- | --- | --- |
| [Email law (CAN-SPAM)](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business): an honest sender and subject, a postal address, and a working way out. Penalties go up to $53,088 for one email | Every email has all of them, and nothing goes out without a postal address in the settings | Use a real address. If someone asks you to stop, do it within 10 business days, whichever way they ask. Never add people who did not sign up, and never pass the list on |
| Privacy: [California](https://california.public.law/codes/business_and_professions_code_section_22575) asks commercial sites that collect email addresses for a privacy policy | The Privacy page covers its list, even though this site sells nothing | If you add visitor statistics, ads, a chat or anything else that collects data, change that page first |
| Photos, fonts and software: each one needs a license | [lib/images.ts](lib/images.ts) records every photo, [licenses](licenses) and [public/licenses.txt](public/licenses.txt) the rest. A test fails if one is missing | Never add a picture from a web search. After you add a package or a font, run `node scripts/build-licenses.mjs` |

**What keeps you out of trouble**

- **Never advise one person.** The site and the email say the same to everyone, and [US law treats general publications differently](https://www.law.cornell.edu/supremecourt/text/472/181) from personal advice. If a reader asks what to do with their own money, do not answer that. Do not take money for a trade idea either.
- **Ask before your job starts.** Banks and brokers often have rules about websites, newsletters and social media of their staff, interns too. Tell your recruiter or the compliance team about this site before your first day, and do what they say, even if that means pausing the email. Never put anything from work on it.
- **Keep it free, or tell someone first.** Ads, sponsors or paid parts change the rules, the hosting plan and your taxes.

**If a letter or a complaint comes**

1. Find the deadline in it and write it down.
2. Save the message, screenshots of the page and the license record. Then take the disputed item down.
3. Do not answer, admit anything or pay yet. Ask a lawyer when there is a deadline, a demand for money or a court.

**If the email list or a key leaks**

1. In Resend, delete the key and make a new one. Put it into Vercel and redeploy. Change `CRON_SECRET` as well.
2. Write down what happened and when, and which addresses it touched.
3. Ask a lawyer the same day whether you have to tell people. The rules differ by state.

**What you can skip for now:** a cookie banner, because the site sets no cookies and does not track anyone. Registering a trademark. A company, as long as the site earns nothing.

## Keep in mind

- Everything in this repository is public. Never put a password, a key or a reader's address in a file here. Keys for the daily email belong in Vercel, as in part 5. A key for the morning brief belongs in GitHub under **Settings**, **Secrets and variables**, **Actions**.
- [Vercel's terms](https://vercel.com/legal/terms) allow the free plan for "personal or non-commercial use". Move to Pro before you add ads or sell anything, in the daily email too.
- Keep the Legal page, and the lines that say the bonds and companies are made up and that this is not investment advice. The New York Fed notice on the Credit page has to stay too.
