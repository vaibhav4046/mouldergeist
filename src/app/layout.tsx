import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Fraunces, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-sans-fallback",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "MoulderGeist — Gothic 3D UK Damp Atlas & Home Physics",
  description:
    "Explore England and Wales homes in an interactive 3D gothic book-atlas powered by live EPC records, weather, river stations, and voice guidance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-GB"
      className={`${fraunces.variable} ${atkinson.variable} ${plexMono.variable}`}
    >
      <head>
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&f[]=cabinet-grotesk@700,800&display=swap"
        />
      </head>
      <body className="min-h-screen antialiased bg-[#0F0B16] text-[#F4EBDC] font-sans">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:border focus:border-[#E86F1F] focus:bg-[#171122] focus:px-4 focus:py-2 focus:text-[#F4EBDC]"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
