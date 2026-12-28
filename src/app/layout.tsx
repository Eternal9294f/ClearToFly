import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ClearToFly — Pre-Departure & Transit Briefs",
  description:
    "Editable pre-departure briefs, visa & entry-rule notes, transit-buffer checklists, and revision diffs powered by your own Claude via MCP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-canvas text-ink-primary min-h-screen`}
      >
        {children}
      </body>
    </html>
  );
}
