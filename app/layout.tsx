import type { Metadata, Viewport } from "next";
import { Instrument_Sans, JetBrains_Mono, Syne } from "next/font/google";
import Dock from "@/components/Dock";
import Footer from "@/components/Footer";
import Loader from "@/components/Loader";
import Nav from "@/components/Nav";
import Page from "@/components/Page";
import Passage, { Arrival } from "@/components/Passage";
import Search from "@/components/Search";
import SkipLink from "@/components/SkipLink";
import Ticker from "@/components/Ticker";
import news from "@/data/news.json";
import { ADDRESS } from "@/lib/address";
import { SITE } from "@/lib/site";
import { topStories, type NewsItem } from "@/lib/news";
import "./globals.css";
import "./styles/shell.css";
import "./styles/loader.css";
import "./styles/shared.css";
import "./styles/home.css";
import "./styles/rates.css";
import "./styles/charts.css";
import "./styles/time.css";
import "./styles/interview.css";
import "./styles/deal.css";
import "./styles/bonds.css";
import "./styles/paper.css";
import "./styles/news.css";
import "./styles/brief.css";
import "./styles/credit.css";
import "./styles/outlook.css";
import "./styles/money.css";
import "./styles/lessons.css";
import "./styles/letter.css";
import "./styles/quiz.css";
import "./styles/live.css";

// No automatic fallback font: it would be a resized Arial.
const syne = Syne({ subsets: ["latin"], variable: "--syne", adjustFontFallback: false });
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--sans", adjustFontFallback: false });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--jetbrains", adjustFontFallback: false });

export const metadata: Metadata = {
  metadataBase: new URL(ADDRESS),
  title: { default: SITE.title, template: `%s | ${SITE.siteName}` },
  description: "Chart 20 years of Treasury yields, price a bond, stress a buyout and follow official market news. Free, in your browser, on official data.",
  alternates: { canonical: "./" }, // without the settings that a lab adds to its address
  openGraph: { siteName: SITE.title, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#06291c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${syne.variable} ${sans.variable} ${jetbrains.variable}`}>
      <body>
        <noscript><style>{".loader { display: none; }"}</style></noscript>
        <Loader />
        <SkipLink />
        <Ticker />
        <Nav />
        <Page><Arrival>{children}</Arrival></Page>
        <Footer />
        <Dock snapshot={topStories(news.items as NewsItem[], 5)} />
        <Search />
        <Passage />
      </body>
    </html>
  );
}
