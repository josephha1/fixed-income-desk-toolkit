import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import Loader from "@/components/Loader";
import Nav from "@/components/Nav";
import Ticker from "@/components/Ticker";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--archivo" });

export const metadata: Metadata = {
  title: { default: "Fixed Income Desk Toolkit", template: "%s | Desk Toolkit" },
  description: "Interactive rates, bond and credit analytics built on official market data.",
};
export const viewport: Viewport = { themeColor: "#062a1d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <Loader />
        <Ticker />
        <Nav />
        <main>{children}</main>
        <footer>
          <strong>Desk Toolkit</strong>
          <p>
            Treasury yields: <a href="https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics">US Treasury daily par yield curve</a>.
            Educational project, not investment advice.
          </p>
        </footer>
      </body>
    </html>
  );
}
