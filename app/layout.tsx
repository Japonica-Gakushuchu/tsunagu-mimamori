import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./operations.css";
import "./voice.css";
import "./family-home.css";
import "./family-screens.css";
import "./login.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MIMORIA｜今日の様子が、ひと目でわかる",
  description: "AIとの自然な電話から、離れて暮らすご家族の日々の様子と普段との変化をやさしくお届けします。",
  metadataBase: new URL(process.env.SITE_URL ?? "https://tsunagu-mimamori.vercel.app"),
  openGraph: {
    title: "MIMORIA｜今日の様子が、ひと目でわかる",
    description: "離れていても、今日も大丈夫そうだと安心できる家族向け見守りサービス。",
    images: [{ url: "/og.png", width: 1693, height: 929, alt: "MIMORIA ミモリア 家族向け見守りサービス" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
  themeColor: "#f5f7f8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" style={{ backgroundColor: "#f5f7f8", colorScheme: "light" }}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <style>{"html,body{background:#f5f7f8;color-scheme:light}"}</style>
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        style={{ backgroundColor: "#f5f7f8" }}
      >
        {children}
      </body>
    </html>
  );
}
