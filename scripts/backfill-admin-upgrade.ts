import { PrismaClient, DiscountType } from "@prisma/client";
import { PRODUCT_ARABIC_BY_SLUG, CATEGORY_ARABIC_BY_SLUG } from "../lib/i18n.catalog";

const prisma = new PrismaClient();

const UNIT_AR_MAP: Record<string, string> = {
  g: "جم",
  gram: "جم",
  grams: "جم",
  kg: "كجم",
  ml: "مل",
  l: "لتر",
  pcs: "قطعة",
  pc: "قطعة",
  piece: "قطعة",
  pieces: "قطعة",
  loaf: "رغيف",
  tbsp: "ملعقة كبيرة",
  tsp: "ملعقة صغيرة",
  pack: "عبوة",
};

function extractPlaceholders(html: string, subject: string): string[] {
  const combined = `${subject} ${html}`;
  const matches = combined.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g);
  return Array.from(new Set(Array.from(matches, (m) => m[1])));
}

export async function runBackfill() {
  // 1. AppSettings default row
  await prisma.appSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      transactionalFromEmail: process.env.RESEND_FROM_TRANSACTIONAL || "support@sufra.site",
      transactionalFromName: "Sufra",
      transactionalReplyTo: "support@sufra.site",
      marketingFromEmail: process.env.RESEND_FROM_MARKETING || "hello@sufra.site",
      marketingFromName: "Sufra",
      ceoEmail: "ceo@sufra.site",
      dmarcPolicy: "v=DMARC1; p=none; rua=mailto:support@sufra.site",
    },
  });

  // 2. Categories
  const categories = await prisma.category.findMany();
  for (const cat of categories) {
    const mappedAr = CATEGORY_ARABIC_BY_SLUG[cat.slug] || null;
    await prisma.category.update({
      where: { id: cat.id },
      data: {
        nameAr: cat.nameAr || mappedAr,
        status: cat.isActive ? "ACTIVE" : "INACTIVE",
      },
    });
  }

  // 3. Products
  const products = await prisma.product.findMany();
  for (const p of products) {
    const ar = PRODUCT_ARABIC_BY_SLUG[p.slug];
    const basePiasters = p.basePricePiasters > 0 ? p.basePricePiasters : Math.round(Number(p.basePrice) * 100);
    const discountPiasters =
      p.discountType === DiscountType.FIXED && p.discountValuePiasters === 0
        ? Math.round(Number(p.discountValue) * 100)
        : p.discountValuePiasters;

    await prisma.product.update({
      where: { id: p.id },
      data: {
        nameEn: p.nameEn || p.name,
        nameAr: p.nameAr || ar?.nameAr || null,
        slugEn: p.slugEn || p.slug,
        shortDescEn: p.shortDescEn || p.shortDescription,
        shortDescAr: p.shortDescAr || ar?.shortDescriptionAr || null,
        longDescEn: p.longDescEn || p.description,
        longDescAr: p.longDescAr || ar?.descriptionAr || null,
        sku: p.sku || `SFR-${p.id.slice(-6).toUpperCase()}`,
        basePricePiasters: basePiasters,
        discountValuePiasters: discountPiasters,
        status: p.isActive ? (p.status === "ARCHIVED" ? "ARCHIVED" : "ACTIVE") : "INACTIVE",
      },
    });
  }

  // 4. Ingredients
  const ingredients = await prisma.ingredient.findMany();
  for (const ing of ingredients) {
    const unitKey = ing.unit.toLowerCase().trim();
    await prisma.ingredient.update({
      where: { id: ing.id },
      data: {
        nameEn: ing.nameEn || ing.name,
        unitLabelEn: ing.unitLabelEn || ing.unit,
        unitLabelAr: ing.unitLabelAr || UNIT_AR_MAP[unitKey] || ing.unit,
        status: ing.isActive ? "ACTIVE" : "INACTIVE",
      },
    });
  }

  // 5. ProductIngredients
  const productIngredients = await prisma.productIngredient.findMany();
  for (const pi of productIngredients) {
    const qty = Number(pi.quantity);
    const maxQ = Number(pi.maxQuantity);
    await prisma.productIngredient.update({
      where: { id: pi.id },
      data: {
        defaultQuantity: Number(pi.defaultQuantity) === 1 && qty !== 1 ? qty : pi.defaultQuantity,
        maxQuantity: maxQ < qty ? qty : pi.maxQuantity,
      },
    });
  }

  // 6. OrderItems snapshots
  const orderItems = await prisma.orderItem.findMany({
    where: { unitPriceSnapshotPiasters: 0 },
  });
  for (const item of orderItems) {
    const unitPiasters = Math.round(Number(item.unitPrice) * 100);
    await prisma.orderItem.update({
      where: { id: item.id },
      data: {
        productNameEn: item.productNameEn || item.productName,
        basePriceSnapshotPiasters: unitPiasters,
        unitPriceSnapshotPiasters: unitPiasters,
      },
    });
  }

  // 7. Users marketing consent
  const users = await prisma.user.findMany();
  for (const u of users) {
    if (u.isSubscribedToNewsletter && !u.marketingConsent) {
      await prisma.user.update({
        where: { id: u.id },
        data: {
          marketingConsent: true,
          consentUpdatedAt: u.consentUpdatedAt || u.createdAt,
        },
      });
    }
  }

  // 8. EmailTemplates bilingual fields & placeholders
  const templates = await prisma.emailTemplate.findMany();
  for (const tpl of templates) {
    const subjectEn = tpl.subjectEn || tpl.subject;
    const bodyEn = tpl.bodyEn || tpl.htmlBody;
    const placeholders = tpl.placeholders.length > 0 ? tpl.placeholders : extractPlaceholders(bodyEn, subjectEn);
    await prisma.emailTemplate.update({
      where: { id: tpl.id },
      data: {
        subjectEn,
        bodyEn,
        isMarketing: !tpl.isSystem,
        placeholders,
      },
    });
  }

  console.log(
    `Backfill complete: ${categories.length} categories, ${products.length} products, ${ingredients.length} ingredients, ${productIngredients.length} product-ingredients, ${users.length} users, ${templates.length} email templates.`
  );
}

if (require.main === module) {
  runBackfill()
    .catch((err) => {
      console.error("Backfill error:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
