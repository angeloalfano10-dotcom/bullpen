import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import { AuthCallback } from "@/components/auth-callback";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const serif = Newsreader({ subsets: ["latin"], variable: "--font-serif", weight: ["400", "500"] });

const siteUrl = process.env.URL || process.env.DEPLOY_PRIME_URL || "https://bullpen.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Bullpen — Start or scale your business with AI", template: "%s · Bullpen" },
  description: "Start a new business from scratch or scale the one you already run. Get a concrete plan, a live offer page, verified leads, outreach, and online quotes in minutes.",
  openGraph: {
    type: "website",
    siteName: "Bullpen",
    title: "Bullpen — Start or scale your business with AI",
    description: "Start a new business from scratch or scale the one you already run. Free instant audit or AI business idea blueprint — no account needed.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Bullpen — Start or scale your business with AI",
    description: "Start a new business from scratch or scale the one you already run. Free instant audit or AI business idea blueprint — no account needed.",
  },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const THEME = `try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable}`} data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Picks the theme before the first paint, so there is no flash. */}
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body className="min-h-dvh">
        <AuthCallback />
        {children}
      </body>
    </html>
  );
}
