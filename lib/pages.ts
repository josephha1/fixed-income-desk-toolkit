// Every page of the site, in the order menus and search show them.
export type Group = "Markets" | "Labs" | "Read" | "Learn";
export type Page = {
  href: string; name: string; group: Group;
  /** One plain sentence on what a visitor gets there. */
  about: string;
  /** Other words people may search for. */
  words: string;
};

export const PAGES: Page[] = [
  { href: "/rates", name: "Rates", group: "Markets", about: "The Treasury curve today, against a day, week, month or year ago.", words: "yield curve treasury 2-year 10-year 30-year real yield breakeven inflation TIPS 2s10s" },
  { href: "/charts", name: "Chart desk", group: "Markets", about: "Candle charts of yields, slopes, SOFR and spreads since 2006.", words: "candles candlestick chart technical moving average history download" },
  { href: "/time-machine", name: "Time machine", group: "Markets", about: "Play 20 years of curves, crises and recessions.", words: "history inversion recession 2008 covid 3D surface" },
  { href: "/credit", name: "Credit", group: "Markets", about: "SOFR, corporate spreads and market stress.", words: "SOFR corporate spread high yield investment grade distress excess bond premium" },
  { href: "/projections", name: "Projections", group: "Markets", about: "What the market, the Fed and history say could come next.", words: "forecast future recession odds dot plot FOMC forward rates scenario" },
  { href: "/deal-lab", name: "Deal lab", group: "Labs", about: "Buy a company with borrowed money, then stress it.", words: "LBO leveraged buyout IRR debt EBITDA covenant credit memo" },
  { href: "/bond-lab", name: "Bond lab", group: "Labs", about: "Price any bond and see what a yield change costs you.", words: "price yield duration convexity DV01 z-spread g-spread cash flow" },
  { href: "/relative-value", name: "Relative value", group: "Labs", about: "Find cheap and rich bonds, then build a pair trade.", words: "screener spread rich cheap pair trade carry" },
  { href: "/curve-lab", name: "Curve lab", group: "Labs", about: "Turn today's yields into zero and forward rates.", words: "zero curve forward rate 5y5y bootstrap discount factor" },
  { href: "/paper-desk", name: "Paper desk", group: "Labs", about: "Put on a curve trade with play money and follow it with every close.", words: "paper trading simulator steepener flattener butterfly profit loss carry roll-down short position book P&L" },
  { href: "/news", name: "News", group: "Read", about: "Headlines from official sources, checked again while you read.", words: "headlines federal reserve treasury press release calendar" },
  { href: "/brief", name: "Morning brief", group: "Read", about: "One page on the market. Every number shows its source.", words: "summary trade idea print daily" },
  { href: "/letter", name: "Daily email", group: "Read", about: "The market in two minutes before the opening bell, with a quiz.", words: "newsletter subscribe sign up inbox mail morning letter" },
  { href: "/lessons", name: "Lessons", group: "Learn", about: "Fourteen short days, from your first yield to a credit memo.", words: "course learn study beginner lesson day interview questions tutorial school" },
  { href: "/money", name: "Your money", group: "Learn", about: "See what a Treasury would pay you, and what could go wrong.", words: "savings calculator interest invest treasury bill inflation" },
  { href: "/trainer", name: "Trainer", group: "Learn", about: "Name curve moves, read candles, do desk math and practice an interview.", words: "quiz game steepener flattener interview questions practice clock" },
  { href: "/quiz", name: "Daily quiz", group: "Learn", about: "Three quick questions a day. Keep your run going.", words: "question streak game test today practice" },
  { href: "/glossary", name: "Glossary", group: "Learn", about: "Desk words in plain English, with today's numbers.", words: "definition meaning dictionary terms" },
  { href: "/methodology", name: "How it works", group: "Learn", about: "Every formula, assumption and data source.", words: "methodology formula source assumptions data" },
];

/** True on the page itself and on the pages under it, such as a lesson under Lessons. */
export const isWithin = (page: Page, path: string) => path === page.href || path.startsWith(`${page.href}/`);

/** The tab title and the description that search engines and shared links show. */
export function pageInfo(href: string) {
  const { name, about } = PAGES.find((page) => page.href === href)!;
  return { title: name, description: about };
}
