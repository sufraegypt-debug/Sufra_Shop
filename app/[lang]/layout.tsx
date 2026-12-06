import type { Metadata, Viewport } from "next";
import "../globals.css";
import Navbar from "../_Components/Navbar";
import Footer from "../_Components/Footer";
import { Poppins, Cairo } from "next/font/google";
import WebPushManager from "../_Components/WebPushManager";
import {
  getOrganizationSchema,
  getLocalBusinessSchema,
  getWebSiteSchema,
} from "@/lib/seo/structuredData";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://sufra.site"),
    manifest: "/manifest.json",
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/logoo.svg", type: "image/svg+xml" },
        { url: "/logoo.png", type: "image/png" },
      ],
      apple: "/apple-touch-icon.png",
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Sufra",
    },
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
  const dict = await getDictionary(locale);
  const orgSchema = getOrganizationSchema();
  const localBusinessSchema = getLocalBusinessSchema(locale);
  const websiteSchema = getWebSiteSchema(locale);

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${poppins.variable} ${cairo.variable} h-full antialiased`}
    >
      <body
        className={`min-h-dvh flex flex-col pt-[calc(5rem+env(safe-area-inset-top))] ${
          isRtl ? "font-cairo" : "font-poppins"
        }`}
        style={isRtl ? { fontFamily: "var(--font-cairo), Cairo, sans-serif" } : {}}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
        <Navbar locale={locale} />
        {children}
        <WebPushManager locale={locale} />
        <Footer locale={locale} dict={dict.footer} />
      </body>
    </html>
  );
}
