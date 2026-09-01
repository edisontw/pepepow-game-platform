import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import "./fullscreen.css";

const GA_MEASUREMENT_ID = "G-LR88J4FNE2";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PEPEPOW Game Platform",
  description: "Seven lightweight PEPEPOW browser games for phone and desktop.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/brand/pepepow-symbol.png",
    shortcut: "/brand/pepepow-symbol.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            window.gtag = window.gtag || gtag;
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}', {
              linker: {
                domains: [
                  'edison.pepepow.net',
                  'game.pepepow.net',
                  'pepepow-game-platform.edisonhuang.chatgpt.site',
                  'pepepow-auto-battleground.edisonhuang.chatgpt.site'
                ]
              }
            });
          `}
        </Script>
      </body>
    </html>
  );
}
