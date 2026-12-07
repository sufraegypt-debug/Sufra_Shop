import type { Metadata } from "next";

export const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://sufra.site";
export const SITE_NAME = "Sufra";
export const DEFAULT_TITLE = "Sufra | Ready-to-Cook Meal Kits in Egypt";
export const DEFAULT_DESCRIPTION =
  "Sufra delivers fresh, pre-portioned ingredients and authentic recipes directly to your door in Egypt. Fast, easy, and delicious home-cooked meals starting at 125 EGP.";

export interface MetadataOptions {
  title?: string;
  description?: string;
  slug?: string;
  image?: string;
  noIndex?: boolean;
  type?: "website" | "article";
  publishedTime?: string;
  /** "en" | "ar" — drives og:locale and hreflang generation */
  locale?: "en" | "ar";
  /** Explicit hreflang alternate URLs — if not provided, derived from slug */
  alternates?: { en?: string; ar?: string };
}

export function constructMetadata({
  title,
  description = DEFAULT_DESCRIPTION,
  slug = "",
  image,
  noIndex = false,
  type = "website",
  locale = "en",
  alternates: altUrls,
}: MetadataOptions = {}): Metadata {
  let cleanPath = slug ? (slug.startsWith("/") ? slug : `/${slug}`) : "";
  if (cleanPath === "/" || cleanPath === "/ar" || cleanPath === "/en") {
    cleanPath = "";
  } else if (cleanPath.startsWith("/ar/") || cleanPath.startsWith("/en/")) {
    cleanPath = cleanPath.slice(3);
  }
  if (cleanPath.length > 1) {
    cleanPath = cleanPath.replace(/\/+$/, "");
  }

  const canonicalPath = `/${locale}${cleanPath}`;
  const url = `${SITE_URL}${canonicalPath}`;
  const fullTitle = title ? `${title}` : DEFAULT_TITLE;
  const ogLocale = locale === "ar" ? "ar_EG" : "en_EG";
  const alternateOgLocale = locale === "ar" ? ["en_EG"] : ["ar_EG"];

  // Ensure Open Graph image is always a raster PNG/JPG/WebP (never .svg)
  const isRasterImage = Boolean(
    image && !image.toLowerCase().split("?")[0].endsWith(".svg")
  );
  const resolvedImage = isRasterImage
    ? (image!.startsWith("http") ? image! : `${SITE_URL}${image!.startsWith("/") ? image! : `/${image!}`}`)
    : `${SITE_URL}/api/og?lang=${locale}&title=${encodeURIComponent(fullTitle)}`;

  // Build reciprocal hreflang alternates for indexable pages
  const hreflangAlternates: Record<string, string> = {};
  if (!noIndex) {
    hreflangAlternates["en"] = altUrls?.en || `${SITE_URL}/en${cleanPath}`;
    hreflangAlternates["ar"] = altUrls?.ar || `${SITE_URL}/ar${cleanPath}`;
    hreflangAlternates["x-default"] = `${SITE_URL}/ar`;
  }

  return {
    title: fullTitle,
    description,
    metadataBase: new URL(SITE_URL),
    icons: {
      icon: [
        { url: "/logoo.svg", type: "image/svg+xml" },
        { url: "/logoo.png", type: "image/png" },
      ],
      shortcut: "/logoo.svg",
      apple: "/logoo.png",
    },
    alternates: {
      canonical: url,
      ...(Object.keys(hreflangAlternates).length > 0
        ? { languages: hreflangAlternates as Record<string, string> }
        : {}),
    },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      locale: ogLocale,
      alternateLocale: alternateOgLocale,
      type,
      images: [
        {
          url: resolvedImage,
          width: 1200,
          height: 630,
          alt: title || SITE_NAME,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [resolvedImage],
      creator: "@SufraEgypt",
    },
    robots: noIndex
      ? {
          index: false,
          follow: true,
          nocache: true,
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        },
  };
}
