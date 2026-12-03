import { MetadataRoute } from "next";
import { prisma } from "@/lib/db/prisma";
import { SITE_URL } from "@/lib/seo/metadata";

const STATIC_PATHS = [
  { en: "/en", ar: "/ar", priority: 1.0, changeFrequency: "weekly" as const },
  { en: "/en/menu", ar: "/ar/menu", priority: 0.9, changeFrequency: "daily" as const },
  { en: "/en/plans", ar: "/ar/plans", priority: 0.85, changeFrequency: "weekly" as const },
  { en: "/en/how-it-works", ar: "/ar/how-it-works", priority: 0.8, changeFrequency: "monthly" as const },
  { en: "/en/sustainability", ar: "/ar/sustainability", priority: 0.7, changeFrequency: "monthly" as const },
  { en: "/en/partnerships", ar: "/ar/partnerships", priority: 0.7, changeFrequency: "monthly" as const },
  { en: "/en/partnerships/apply", ar: "/ar/partnerships/apply", priority: 0.6, changeFrequency: "monthly" as const },
  { en: "/en/founders", ar: "/ar/founders", priority: 0.6, changeFrequency: "monthly" as const },
  { en: "/en/terms", ar: "/ar/terms", priority: 0.5, changeFrequency: "yearly" as const },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const now = new Date();

  // Static pages — both EN and AR variants with hreflang alternates
  for (const path of STATIC_PATHS) {
    const enFull = `${SITE_URL}${path.en}`;
    const arFull = `${SITE_URL}${path.ar}`;
    const alternates = { languages: { en: enFull, ar: arFull } };

    entries.push({
      url: enFull,
      lastModified: now,
      changeFrequency: path.changeFrequency,
      priority: path.priority,
      alternates,
    });
    entries.push({
      url: arFull,
      lastModified: now,
      changeFrequency: path.changeFrequency,
      priority: path.priority,
      alternates,
    });
  }

  // Dynamic product pages — both EN and AR variants with hreflang alternates
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
    });

    for (const product of products) {
      const enFull = `${SITE_URL}/en/products/${product.slug}`;
      const arFull = `${SITE_URL}/ar/products/${product.slug}`;
      const alternates = { languages: { en: enFull, ar: arFull } };

      entries.push({
        url: enFull,
        lastModified: product.updatedAt,
        changeFrequency: "weekly",
        priority: 0.8,
        alternates,
      });
      entries.push({
        url: arFull,
        lastModified: product.updatedAt,
        changeFrequency: "weekly",
        priority: 0.8,
        alternates,
      });
    }
  } catch (error) {
    console.error("Sitemap: Failed to load products:", error);
  }

  return entries;
}
