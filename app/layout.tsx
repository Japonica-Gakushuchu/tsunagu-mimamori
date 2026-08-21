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
  title: "つなぐ便り｜話すほど家族を理解するAI",
  description: "AIが電話で家族の近況や変化を自然につなぎ、会話を重ねるほどその家庭に合うコミュニケーションを育てます。",
  metadataBase: new URL(publicSiteUrl),
  openGraph: {
    title: "つなぐ便り｜話すほど家族を理解するAI",
    description: "電話で暮らしを理解し、必要なことを整理し、承認された家族の記憶を次の会話へ。",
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
