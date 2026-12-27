import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const serif = Newsreader({ subsets: ["latin"], variable: "--font-serif", weight: ["400", "500"] });

export const metadata: Metadata = { title: "Bullpen", description: "Your path to a first paying customer." };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const THEME = `try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable}`} data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Picks the theme before the first paint, so there is no flash. */}
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
