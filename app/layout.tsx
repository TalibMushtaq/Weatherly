import React from "react";
import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Inter, IBM_Plex_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { AppStateProvider } from "@/components/AppState";
import { AppShell } from "@/components/ui/AppShell";
import { BetaNotice } from "@/components/BetaNotice";
import { IS_BETA } from "@/lib/beta";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["500", "700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

// Editorial display face for the hero temperature/city and page titles. Mixed
// with Space Grotesk's UI voice, it gives the app a magazine-like focal point.
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
});

// Set NEXT_PUBLIC_SITE_URL in production so canonical/OG URLs resolve absolutely
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Weatherly · Weather Forecast",
    template: "%s · Weatherly",
  },
  description:
    "Clean multi-source weather forecasts: current conditions and an 8-day outlook, merged from three independent providers.",
  applicationName: "Weatherly",
  keywords: ["weather", "forecast", "8-day forecast", "current conditions", "weather dashboard"],
  // Brand logomark doubles as favicon; keeps a single asset for icon surfaces
  icons: {
    icon: [{ url: "/musim-logomark.webp", type: "image/webp" }],
    apple: [{ url: "/musim-logomark.webp" }],
  },
  openGraph: {
    title: "Weatherly · Weather Forecast",
    description:
      "Multi-source weather forecasts: current conditions and an 8-day outlook merged from three independent providers.",
    url: "/",
    siteName: "Weatherly",
    type: "website",
    images: [{ url: "/musim-logomark.webp", width: 256, height: 256, alt: "Weatherly logomark" }],
  },
  twitter: {
    card: "summary",
    title: "Weatherly · Weather Forecast",
    description:
      "Multi-source weather forecasts: current conditions and an 8-day outlook merged from three independent providers.",
  },
  ...(IS_BETA ? { robots: { index: false, follow: false } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#E7E1CF",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${ibmPlexMono.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body>
        <AppStateProvider>
          <AppShell>
            {children}
          </AppShell>
          <BetaNotice />
        </AppStateProvider>
      </body>
    </html>
  );
}
