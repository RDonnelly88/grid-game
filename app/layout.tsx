import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Jost } from "next/font/google";

import { Providers } from "@/components/providers";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { PREPAINT } from "@/lib/preferences";
import { ABOUT, NAME, SITE } from "@/lib/site";

import "./globals.css";

const display = Jost({ subsets: ["latin"], weight: "700", variable: "--font-display-face" });
const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-sans-face",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  applicationName: NAME,
  title: { default: NAME, template: `%s · ${NAME}` },
  description: ABOUT,
  openGraph: { siteName: NAME, type: "website" },
  twitter: { card: "summary_large_image" },
  // Not ready to be found yet
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#093c43" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en-GB"
      className={`${display.variable} ${sans.variable}`}
      // The inline script sets the player's theme before React arrives
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT }} />
      </head>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <Providers>
          <SiteHeader />
          <div className="flex-1">{children}</div>
          <SiteFooter />
        </Providers>
        {/* Counts visits. There's nothing to count them with anywhere else */}
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
