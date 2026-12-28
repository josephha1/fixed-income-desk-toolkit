import type { Metadata } from "next";
import Forget from "@/components/Forget";
import { letterOpen } from "@/lib/letter/settings";

export const metadata: Metadata = { title: "Delete your email address", description: "Have your address deleted from the daily email.", robots: { index: false, follow: false } };

export default function Page() {
  return <Forget open={letterOpen()} />;
}
