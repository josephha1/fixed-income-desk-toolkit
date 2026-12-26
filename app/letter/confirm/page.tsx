import type { Metadata } from "next";
import Confirm from "@/components/Confirm";

export const metadata: Metadata = { title: "Confirm your email", description: "The last step to get the daily email.", robots: { index: false, follow: false } };

export default function Page() {
  return <Confirm />;
}
