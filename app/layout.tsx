import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Instrument_Sans, JetBrains_Mono, Syne } from "next/font/google";
import Loader from "@/components/Loader";
import Nav from "@/components/Nav";
import Ticker from "@/components/Ticker";
import "./globals.css";
import "./styles/shell.css";
import "./styles/home.css";
import "./styles/rates.css";
import "./styles/time.css";
import "./styles/deal.css";
import "./styles/bonds.css";
import "./styles/words.css";
import "./styles/outlook.css";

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
        <Loader />
        <Ticker />
        <Nav />
        <main>{children}</main>
        <footer>
          <strong>Desk Toolkit</strong>
          <p>
            Treasury yields: <a href="https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics">US Treasury daily par yield curve</a>.
            Educational project, not investment advice. <Link href="/methodology">Methodology and data sources</Link>.
          </p>
        </footer>
      </body>
    </html>
  );
}
