import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Instrument_Sans, JetBrains_Mono, Syne } from "next/font/google";
import Dock from "@/components/Dock";
import Guilloche from "@/components/Guilloche";
import Loader from "@/components/Loader";
import MotionButton from "@/components/MotionButton";
import Nav from "@/components/Nav";
import Page from "@/components/Page";
import Signature from "@/components/Signature";
import Ticker from "@/components/Ticker";
import news from "@/data/news.json";
import "./globals.css";
import "./styles/shell.css";
import "./styles/loader.css";
import "./styles/shared.css";
import "./styles/home.css";
import "./styles/rates.css";
import "./styles/charts.css";
import "./styles/time.css";
import "./styles/deal.css";
import "./styles/bonds.css";
import "./styles/news.css";
import "./styles/brief.css";
import "./styles/credit.css";
import "./styles/outlook.css";
import "./styles/money.css";

// No automatic fallback font: it would be a resized Arial.
const syne = Syne({ subsets: ["latin"], variable: "--syne", adjustFontFallback: false });
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--sans", adjustFontFallback: false });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--jetbrains", adjustFontFallback: false });

export const metadata: Metadata = {
  title: { default: "Fixed Income Desk Toolkit", template: "%s | Desk Toolkit" },
  description: "Interactive rates, bond and credit analytics built on official market data.",
};
export const viewport: Viewport = { themeColor: "#06291c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${syne.variable} ${sans.variable} ${jetbrains.variable}`}>
      <body>
        <noscript><style>{".loader { display: none; }"}</style></noscript>
        <Loader />
        <Ticker />
        <Nav />
        <Page>{children}</Page>
        <footer className="floor">
          <Guilloche petals={16} color="#b7e32e" />
          <strong>Desk Toolkit</strong>
          <div>
            <p>
              Treasury yields: <a href="https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics">US Treasury daily par yield curve</a>.
              Educational project, not investment advice. <Link href="/methodology">Methodology and data sources</Link>.
            </p>
            <MotionButton />
          </div>
          <Signature />
        </footer>
        <Dock snapshot={news.items.slice(0, 5)} />
      </body>
    </html>
  );
}
