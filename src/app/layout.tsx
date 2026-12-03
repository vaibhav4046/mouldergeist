import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Fraunces, IBM_Plex_Mono, Newsreader } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-editorial",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-book",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const viewport: Viewport = {
  themeColor: "#120D1A",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://mouldergeist.vercel.app"),
  title: "MoulderGeist: Gothic 3D Street Atlas of British Home Damp",
  description:
    "Live UK 3D satellite street atlas stitching 30M+ GOV.UK EPCs, ISO 13788 condensation physics, Awaab's Law Phase 2 clocks, ONS deprivation deciles, NHS boards, and NO2/PM2.5 air quality.",
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: "https://mouldergeist.vercel.app",
    siteName: "MoulderGeist",
    title: "MoulderGeist: British Satellite Street Atlas of Damp & Home Warmth",
    description:
      "Mould is building physics, not blame. Inspect any England & Wales postcode with live EPCs, 72h weather, outdoor air quality, Awaab's Law deadlines, and Council CSV triage.",
    images: [
      {
        url: "/art/gothic-street-plate.jpg",
        width: 1376,
        height: 768,
        alt: "MoulderGeist 1818 gothic copperplate street atlas of British home damp",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MoulderGeist: Gothic 3D Street Atlas of British Home Damp",
    description:
      "Nine live UK public subsystems bound into one real-time 3D satellite building-physics atlas.",
    images: ["/art/gothic-street-plate.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-GB"
      className={`${fraunces.variable} ${cormorant.variable} ${newsreader.variable} ${plexMono.variable}`}
    >
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=swap"
        />
      </head>
      <body className="min-h-screen antialiased bg-[#120D1A] text-[#F2E9D8] font-sans">
        <noscript>
          <div style={{ padding: "1rem 1.25rem", background: "#1A1326", color: "#F2E9D8", fontFamily: "Georgia, serif" }}>
            MoulderGeist needs JavaScript for the interactive satellite atlas. Without it you can
            still read the idea: enter any England &amp; Wales postcode and the atlas checks live
            weather, EPC records and flood data to estimate mould risk. Please enable JavaScript
            and reload to use the atlas.
          </div>
        </noscript>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:border focus:border-[#E06D1F] focus:bg-[#1A1326] focus:px-4 focus:py-2 focus:text-[#F2E9D8]"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
