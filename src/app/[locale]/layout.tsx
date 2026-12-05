import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { notFound } from "next/navigation";
import { dicts, dirOf, isLocale } from "@/lib/i18n";
import "../globals.css";

const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex" });

export const metadata: Metadata = { title: "Ratio Coffee Academy", robots: { index: false }, appleWebApp: { capable: true, title: "Ratio Academy" } };
export const viewport = { themeColor: "#07014F" };

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} dir={dirOf(locale)} className={plex.variable}>
      <body className="min-h-dvh font-sans" aria-label={dicts[locale].app}>{children}</body>
    </html>
  );
}
