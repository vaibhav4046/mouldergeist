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
  variable: "--font-sans",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "MoulderGeist — UK Damp, Mould Physics & Statutory Radar",
  description:
    "Estimates indoor condensation and mould risk across England & Wales using live weather, MHCLG EPC data, VTT physics, and Groq Qwen autoresearch.",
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
      <body className="min-h-screen antialiased bg-[#0D0A14] text-[#F4EFE6] font-[family-name:var(--font-sans)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:border focus:border-[#7B4DFF] focus:bg-[#181028] focus:px-4 focus:py-2 focus:text-[#F4EFE6]"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
