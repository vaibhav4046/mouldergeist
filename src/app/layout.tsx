import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mouldergeist — UK Damp & Mould Risk Model",
  description:
    "Estimates indoor mould risk across Britain from public weather and building data.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-GB">
      <body className="min-h-screen antialiased bg-[var(--night)] text-[var(--lilac)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded focus:bg-[var(--crypt)] focus:px-4 focus:py-2 focus:text-[var(--bone)]"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
