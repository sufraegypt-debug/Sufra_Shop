import { MetadataRoute } from "next";
import { prisma } from "@/lib/db/prisma";
import { SITE_URL } from "@/lib/seo/metadata";
import { SEO_CATEGORIES, SEO_CATEGORY_SLUGS } from "@/lib/seo/categoriesData";

export const dynamic = "force-dynamic";

const SITE_LAUNCH_REVISION = new Date("2026-12-06T00:00:00.000Z");

const STATIC_PATHS = [
  { route: "", priority: 1.0, changeFrequency: "weekly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/menu", priority: 0.9, changeFrequency: "daily" as const, lastModified: SITE_LAUNCH_REVISION },
  // Categories flagged noIndex (no live products yet) stay out of the sitemap
  ...SEO_CATEGORY_SLUGS.filter((slug) => !SEO_CATEGORIES[slug].noIndex).map((slug) => ({
    route: `/category/${slug}`,
    priority: 0.85,
    changeFrequency: "weekly" as const,
    lastModified: SITE_LAUNCH_REVISION,
  })),
  { route: "/delivery/alexandria", priority: 0.85, changeFrequency: "weekly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/plans", priority: 0.85, changeFrequency: "weekly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/how-it-works", priority: 0.8, changeFrequency: "monthly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/faq", priority: 0.8, changeFrequency: "monthly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/about", priority: 0.7, changeFrequency: "monthly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/guides/easy-home-cooking", priority: 0.75, changeFrequency: "monthly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/guides/ready-meals-vs-cooking", priority: 0.75, changeFrequency: "monthly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/sustainability", priority: 0.7, changeFrequency: "monthly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/partnerships", priority: 0.7, changeFrequency: "monthly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/partnerships/apply", priority: 0.6, changeFrequency: "monthly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/founders", priority: 0.6, changeFrequency: "monthly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/contact", priority: 0.65, changeFrequency: "monthly" as const, lastModified: SITE_LAUNCH_REVISION },
  { route: "/terms", priority: 0.5, changeFrequency: "yearly" as const, lastModified: new Date("2026-10-01T00:00:00.000Z") },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const xDefaultUrl = `${SITE_URL}/ar`;

  let products: Array<{ slug: string; updatedAt: Date }> = [];
  try {
    products = await prisma.product.findMany({
      where: { isActive: true, status: "ACTIVE", visibility: "VISIBLE" },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    });
  } catch (error) {
    console.error("Sitemap: Failed to load products:", error);
  }

  const latestCatalogDate =
    products.length > 0 && products[0].updatedAt > SITE_LAUNCH_REVISION
      ? products[0].updatedAt
      : SITE_LAUNCH_REVISION;

  // Static pages — both EN and AR variants with reciprocal hreflang + x-default
  for (const item of STATIC_PATHS) {
    const enFull = `${SITE_URL}/en${item.route}`;
    const arFull = `${SITE_URL}/ar${item.route}`;
    const lastModified =
      item.route === "" || item.route === "/menu" ? latestCatalogDate : item.lastModified;

    const alternates = {
      languages: {
        en: enFull,
        ar: arFull,
        "x-default": xDefaultUrl,
      },
    };

    entries.push({
      url: enFull,
      lastModified,
      changeFrequency: item.changeFrequency,
      priority: item.priority,
      alternates,
    });
    entries.push({
      url: arFull,
      lastModified,
      changeFrequency: item.changeFrequency,
      priority: item.priority,
      alternates,
    });
  }

  // Dynamic product pages — real product.updatedAt
  for (const product of products) {
    const enFull = `${SITE_URL}/en/products/${product.slug}`;
    const arFull = `${SITE_URL}/ar/products/${product.slug}`;
    const alternates = {
      languages: {
        en: enFull,
        ar: arFull,
        "x-default": xDefaultUrl,
      },
    };

    entries.push({
      url: enFull,
      lastModified: product.updatedAt,
      changeFrequency: "weekly",
      priority: 0.85,
      alternates,
    });
    entries.push({
      url: arFull,
      lastModified: product.updatedAt,
      changeFrequency: "weekly",
      priority: 0.85,
      alternates,
    });
  }

  return entries;
}
