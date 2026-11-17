import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import PwaRegister from "@/components/PwaRegister";
import ThemeProvider from "@/components/ThemeProvider";
import CookieNotice from "@/components/CookieNotice";
import { themeBootstrap } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", preload: true });

export const metadata: Metadata = {
  title: "CVSU LMS - Cavite State University Learning Management System",
  description:
    "CVSU LMS - run classes, submit coursework, and track grades. The learning platform for Cavite State University.",
};

export const viewport: Viewport = {
  themeColor: "#2e7d32",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3" />
        <link rel="icon" href="/favicon.png?v=3" type="image/png" />
      </head>
      <body suppressHydrationWarning>
        <PwaRegister />
        <ThemeProvider><CookieNotice>{children}</CookieNotice></ThemeProvider>
      </body>
    </html>
  );
}

