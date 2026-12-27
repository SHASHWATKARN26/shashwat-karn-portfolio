import type { Metadata, Viewport } from "next";
import { Anybody, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const big = Anybody({ subsets: ["latin"], axes: ["wdth"], variable: "--f-big", display: "swap" });
const text = Instrument_Sans({ subsets: ["latin"], variable: "--f-text", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--f-mono", display: "swap" });

const description = "Shashwat Karn, computer science student at VIT Vellore. One lap of a night circuit: every turn is a project you can use.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  title: "Shashwat Karn",
  description,
  icons: { icon: "/icon.png" },
  openGraph: {
    type: "website",
    title: "Shashwat Karn",
    description: "I build software that shows its working. One lap of a night circuit: every turn is a project you can use.",
    images: ["/share.jpg"],
  },
  twitter: { card: "summary_large_image", images: ["/share.jpg"] },
};

export const viewport: Viewport = {
  themeColor: "#05070d",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${big.variable} ${text.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
