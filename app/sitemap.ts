import { MetadataRoute } from "next";
import { prisma } from "@/lib/db/prisma";
import { SITE_URL } from "@/lib/seo/metadata";

const STATIC_PATHS = [
  { en: "/", ar: "/ar", priority: 1.0, changeFrequency: "weekly" as const },
  { en: "/menu", ar: "/ar/menu", priority: 0.9, changeFrequency: "daily" as const },
  { en: "/how-it-works", ar: "/ar/how-it-works", priority: 0.8, changeFrequency: "monthly" as const },
  { en: "/sustainability", ar: "/ar/sustainability", priority: 0.7, changeFrequency: "monthly" as const },
  { en: "/partnerships", ar: "/ar/partnerships", priority: 0.7, changeFrequency: "monthly" as const },
  { en: "/founders", ar: "/ar/founders", priority: 0.6, changeFrequency: "monthly" as const },
  { en: "/terms", ar: "/ar/terms", priority: 0.5, changeFrequency: "yearly" as const },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];

  // Static pages — both EN and AR variants
  for (const path of STATIC_PATHS) {
    entries.push({
      url: `${SITE_URL}${path.en}`,
      lastModified: new Date(),
      changeFrequency: path.changeFrequency,
      priority: path.priority,
    });
    entries.push({
      url: `${SITE_URL}${path.ar}`,
      lastModified: new Date(),
      changeFrequency: path.changeFrequency,
      priority: path.priority,
    });
  }

  // Dynamic product pages — both EN and AR variants
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
    });

    for (const product of products) {
      const enUrl = `/products/${product.slug}`;
      const arUrl = `/ar/products/${product.slug}`;
      entries.push({
        url: `${SITE_URL}${enUrl}`,
        lastModified: product.updatedAt,
        changeFrequency: "weekly",
        priority: 0.8,
      });
      entries.push({
        url: `${SITE_URL}${arUrl}`,
        lastModified: product.updatedAt,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  } catch (error) {
    console.error("Sitemap: Failed to load products:", error);
  }

  return entries;
}
