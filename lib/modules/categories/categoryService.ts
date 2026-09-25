import { prisma } from "@/lib/db/prisma";

export async function getCategories() {
  return await prisma.category.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });
}
