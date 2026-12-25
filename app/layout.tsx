import type { Metadata, Viewport } from "next";
import Nav from "@/components/Nav";
import { latest } from "@/lib/data";
import { formatDate } from "@/lib/format";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Fixed Income Desk Toolkit", template: "%s | Desk Toolkit" },
  description: "Interactive Treasury curve analytics built on official US Treasury data.",
};
export const viewport: Viewport = { themeColor: "#0b0e13", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <strong>Desk Toolkit</strong>
          <Nav />
          <span className="asof">Treasury close, {formatDate(latest.date)}</span>
        </header>
        <main>{children}</main>
        <footer>
          Source:{" "}
          <a href="https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics">
            US Treasury daily par yield curve
          </a>
          . Educational project, not investment advice.
        </footer>
      </body>
    </html>
  );
}
