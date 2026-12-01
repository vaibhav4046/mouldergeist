import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mouldergeist",
  description: "Estimate mould risk in your home from public weather and building data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
