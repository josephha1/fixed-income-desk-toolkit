import type { NextConfig } from "next";

// What browsers are told with every page. The site shows no other website inside itself and may not be shown inside one, so
// nobody can lay an invisible copy of it over their own buttons. Only the interview recorder may ask for the microphone.
const RULES = {
  "Content-Security-Policy": "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "microphone=(self), camera=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
};

const config: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: Object.entries(RULES).map(([key, value]) => ({ key, value })) }],
};

export default config;
