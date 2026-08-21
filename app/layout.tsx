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
  title: "つなぐ便り｜見守り × 家族理解AI",
  description: "AIが電話で親御さんの今日と普段との変化を伝え、話すほどその家庭に合うコミュニケーションを育てます。",
  metadataBase: new URL(publicSiteUrl),
  openGraph: {
    title: "今日がわかる。話すほど、家族らしくなる。｜つなぐ便り",
    description: "いつもの電話から今日の様子と変化を理解し、承認された家族の記憶を次の会話へ。",
    images: [{ url: "/og.png", width: 1536, height: 1024, alt: "見守りと家族理解AIを表した、つなぐ便りのサービスイメージ" }],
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
