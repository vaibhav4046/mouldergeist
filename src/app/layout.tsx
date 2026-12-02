import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "MoulderGeist — Real-Time UK Damp, Mould Physics & Statutory Radar",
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
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased bg-[#080B10] text-slate-100 font-[family-name:var(--font-sans)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:border focus:border-cyan-400/40 focus:bg-[#0F141D] focus:px-4 focus:py-2 focus:text-slate-100"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
