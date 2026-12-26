# PROCESS GUIDE

How to put this site online at your own address, keep it running, and change it later. Prices and steps were checked on December 25, 2026. You need about 30 minutes, and there is nothing to install.

| Part | What you do | Time |
| --- | --- | --- |
| [1](#1-put-the-site-online) | Put the site online, free | 10 minutes |
| [2](#2-add-your-own-domain) | Buy a domain and connect it | 15 minutes |
| [3](#3-check-that-it-works) | Check that it works | 5 minutes |
| [4](#4-change-the-site) | Change the site whenever you like | 2 minutes each time |
| [5](#5-if-something-goes-wrong) | Fix a problem | |

## What it costs

| | Price | Do you need it? |
| --- | --- | --- |
| GitHub, which holds the code and updates the data | $0 | Yes |
| Vercel Hobby, which runs the site | $0 a month | Yes |
| A `.com` domain | About $12 a year | Yes, for your own address |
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

## 5. If something goes wrong

| Problem | What to do |
| --- | --- |
| The newest deployment says **Error** | Your site is still online in its last good version. Open the deployment and read the red lines. A mistake in the edit file is named there, such as `"your name" is empty`. Correct it and commit again |
| A change looks wrong | On GitHub, open [the list of commits](https://github.com/josephha1/fixed-income-desk-toolkit/commits/main), open the change, and undo it by editing the file back |
| You need the old version right now | On Vercel, open the project and press **Instant Rollback**. After that, new changes do **not** go online until you press **Manage** and choose the newest deployment |
| The domain says **Invalid Configuration** | Compare the records at your domain shop with the ones Vercel shows. Remove old records with the same name |
| The numbers are old | Yields come out on trading days only. If a trading day is missing, open [Update market data](https://github.com/josephha1/fixed-income-desk-toolkit/actions/workflows/update-data.yml) and press **Run workflow** |
| The site says it is paused | A free limit was passed. Vercel's email says which one. Wait, or move to Pro |

## Keep in mind

- Everything in this repository is public. Never put a password or a key in a file here. Keys belong in GitHub under **Settings**, **Secrets and variables**, **Actions**.
- [Vercel's terms](https://vercel.com/legal/terms) allow the free plan for "personal or non-commercial use". Move to Pro before you add ads or sell anything.
- Keep the lines that say the bonds and companies are made up and that this is not investment advice. The New York Fed notice on the Credit page has to stay too.
