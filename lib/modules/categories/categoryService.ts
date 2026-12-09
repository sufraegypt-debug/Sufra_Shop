import { prisma } from "@/lib/db/prisma";
import { getCategoryArabicName } from "@/lib/i18n.catalog";

export async function getCategories() {
  const categories = await prisma.category.findMany({
    where: {
      isActive: true,
      slug: { not: "e2e-category" },
    },
    orderBy: { name: "asc" },
  });

  return categories.map((cat) => ({
    ...cat,
    nameAr: getCategoryArabicName(cat.slug, cat.name),
  }));
}
