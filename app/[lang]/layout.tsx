import type { Metadata } from "next";
import "../globals.css";
import Navbar from "../_Components/Navbar";
import Footer from "../_Components/Footer";
import { Poppins, Cairo } from "next/font/google";
import WebPushManager from "../_Components/WebPushManager";
import { getOrganizationSchema, getWebSiteSchema } from "@/lib/seo/schema";
import { getDictionary, getLocaleConfig, isValidLocale, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-poppins",
  display: "swap",
});

const cairo = Cairo({
  subsets: ["arabic"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-cairo",
  display: "swap",
});

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://sufra.site"),
  };
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const locale = lang as Locale;
  const { dir } = getLocaleConfig(locale);
  const isRtl = dir === "rtl";
  const orgSchema = getOrganizationSchema();
  const websiteSchema = getWebSiteSchema();

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${poppins.variable} ${cairo.variable} h-full antialiased`}
    >
      <head>
        <link rel="icon" href="/logoo.svg" type="image/svg+xml" />
        <link rel="alternate icon" href="/logoo.png" type="image/png" />
        <link rel="apple-touch-icon" href="/logoo.png" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#ffffff" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Sufra" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
      </head>
      <body
        className={`min-h-full flex flex-col pt-20 ${
          isRtl ? "font-cairo" : "font-poppins"
        }`}
        style={isRtl ? { fontFamily: "var(--font-cairo), Cairo, sans-serif" } : {}}
      >
        <Navbar locale={locale} />
        {children}
        <WebPushManager />
        <Footer locale={locale} />
      </body>
    </html>
  );
}
