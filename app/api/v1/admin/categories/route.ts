import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { invalidateProductsCache } from "@/lib/modules/products/productService";
import { RecordStatus } from "@prisma/client";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const CreateCategorySchema = z.object({
  name: z.string().min(2),
  nameAr: z.string().nullable().optional(),
  slug: z.string().optional(),
  description: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
});

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
    .replace(/--+/g, "-");
}

export async function GET(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const categories = await prisma.category.findMany({
      where: { status: { not: RecordStatus.DELETED } },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { products: true } },
      },
    });

    return NextResponse.json({
      success: true,
      data: categories.map((c) => ({
        id: c.id,
        name: c.name,
        nameAr: c.nameAr,
        slug: c.slug,
        description: c.description,
        isActive: c.isActive,
        status: c.status,
        productsCount: c._count.products,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch categories.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const parsed = CreateCategorySchema.parse(body);

    const baseSlug = parsed.slug?.trim() ? slugify(parsed.slug) : slugify(parsed.name);
    let slug = baseSlug || `cat-${Date.now()}`;
    let counter = 1;
    while (await prisma.category.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter++}`;
    }

    const created = await prisma.category.create({
      data: {
        name: parsed.name.trim(),
        nameAr: parsed.nameAr || null,
        slug,
        description: parsed.description || null,
        isActive: parsed.isActive,
        status: parsed.isActive ? RecordStatus.ACTIVE : RecordStatus.INACTIVE,
      },
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "CATEGORY_CREATE",
      entityType: "CATEGORY",
      entityId: created.id,
      afterJson: created,
      req,
    });

    invalidateProductsCache();
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to create category.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
