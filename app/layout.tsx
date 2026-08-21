import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./operations.css";
import "./voice.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const publicSiteUrl = process.env.SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  title: "つなぐ便り｜AIが家族の会話を最後までつなぐ",
  description: "聞きたい。でも今電話するほどでもない。AIが家族の会話を非同期で完結させます。",
  metadataBase: new URL(publicSiteUrl),
  openGraph: {
    title: "つなぐ便り｜AIが家族の会話を最後までつなぐ",
    description: "質問から回答、本人への返却まで。家族の会話をAIが次へ進めます。",
    images: [{ url: "/og.png", width: 1536, height: 864, alt: "つなぐ便りのサービスイメージ" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
