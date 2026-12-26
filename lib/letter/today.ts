// Collects what goes into the email of one day. The saved files are the start, and the newest official numbers and headlines replace them.
import calendar from "@/data/calendar.json";
import live from "@/data/live.json";
import markets from "@/data/markets.json";
import news from "@/data/news.json";
import { ADDRESS } from "@/lib/address";
import { daysBetween, type BondCalendar } from "@/lib/calendar";
import { quizOf } from "@/lib/dailyQuiz";
import { loadMarket, type Market } from "@/lib/market";
import { loadNews, type News } from "@/lib/news";
import { PAGES } from "@/lib/pages";
import { SITE } from "@/lib/site";
import type { Facts } from "./write";

export const siteFacts = (postal: string): Facts["site"] => ({ name: SITE.siteName, address: ADDRESS, owner: SITE.name, linkedin: SITE.linkedin, year: SITE.year, postal });

const TOOLS = PAGES.filter((page) => (page.group === "Labs" || page.group === "Markets" || page.href === "/money"));

/** The facts with the numbers saved on this site. */
export function savedFacts(day: string, postal: string): Facts {
  const { date: month, spread } = markets.premium[markets.premium.length - 1], count = daysBetween("2026-01-01", day);
  return {
    day, market: live.market as Market, news: news.items as News["items"], calendar: calendar as BondCalendar, companies: { month, spread },
    quiz: quizOf(day)[count % 3], tool: TOOLS[count % TOOLS.length], site: siteFacts(postal),
  };
}

/** The same with the newest numbers. An office that does not answer keeps its saved ones. */
export async function newestFacts(day: string, postal: string): Promise<Facts> {
  const saved = savedFacts(day, postal), [market, fresh] = await Promise.all([loadMarket(saved.market), loadNews(news as News)]);
  return { ...saved, market, news: fresh.items };
}
