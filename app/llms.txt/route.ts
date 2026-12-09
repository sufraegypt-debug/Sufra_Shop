import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/seo/metadata";
import { getProducts } from "@/lib/modules/products/productService";

export const dynamic = "force-dynamic";

export async function GET() {
  let products: Awaited<ReturnType<typeof getProducts>> = [];
  try {
    products = await getProducts();
  } catch (err) {
    console.error("llms.txt product load error:", err);
  }

  const prices = products
    .map((p) => Number(p.discountedPrice))
    .filter((n) => Number.isFinite(n) && n > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : null;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : null;
  const priceLineEn =
    minPrice !== null
      ? `Current active dish prices: ${minPrice === maxPrice ? `${minPrice} EGP` : `${minPrice}–${maxPrice} EGP`} per box.`
      : "Current dish prices: Listed on the live menu in EGP.";
  const priceLineAr =
    minPrice !== null
      ? `الأسعار الحالية على المنيو: ${minPrice === maxPrice ? `${minPrice} ج.م` : `${minPrice}–${maxPrice} ج.م`} للبوكس.`
      : "الأسعار الحالية: موضحة بالجنيه المصري في صفحة المنيو.";

  const productLinesEn =
    products.length > 0
      ? products
          .map(
            (p) =>
              `- ${p.name}: ${p.discountedPrice} EGP (${p.prepTime || 35} mins, serves ${p.servingsDefault || 2}) — ${SITE_URL}/en/products/${p.slug}`
          )
          .join("\n")
      : `- Full Menu: ${SITE_URL}/en/menu`;

  const productLinesAr =
    products.length > 0
      ? products
          .map(
            (p) =>
              `- ${p.nameAr || p.name}: ${p.discountedPrice} ج.م (${p.prepTime || 35} دقيقة، يكفي ${p.servingsDefault || 2} أفراد) — ${SITE_URL}/ar/products/${p.slug}`
          )
          .join("\n")
      : `- المنيو الكامل: ${SITE_URL}/ar/menu`;

  const body = `# Sufra (سفرة)

> Sufra is an Egyptian ready-to-cook meal kit service delivering fresh, pre-measured ingredients and step-by-step recipe guides in insulated boxes so households cook authentic Egyptian dishes at home in 20–35 minutes.

## Key Facts (English)
- Brand: Sufra (https://sufra.site)
- Product Type: Ready-to-cook Egyptian meal kits (un-cooked fresh ingredients + recipe steps; not hot takeaway)
- ${priceLineEn}
- Preparation Time: 20–35 minutes on average depending on the dish
- Service Area: Alexandria pilot in Egypt (nationwide expansion TBD)
- Payment Methods: Cash on Delivery (COD), credit/debit cards (Visa/MasterCard), InstaPay, and Sufra Wallet / e-wallet transfer
- Ordering Flow: Pick a dish on /en/menu -> optionally adjust ingredient portions with sliders -> place order -> receive chilled insulated box -> cook at home using recipe card or video
- Support Email: support@sufra.site | General: hello@sufra.site
- Phone / WhatsApp: [TODO: confirm verified Egypt support phone number before publishing]
- Delivery Fee & Cutoff Times: [TODO: confirm exact Alexandria delivery fee in EGP and order cutoff window]

## Active Meal Kits (EN)
${productLinesEn}

## Primary URLs (English)
- Home: ${SITE_URL}/en
- Meal Kits Menu: ${SITE_URL}/en/menu
- Hawawshi Kits Category: ${SITE_URL}/en/category/hawawshi
- Bechamel & Pasta Category: ${SITE_URL}/en/category/bechamel-and-pasta
- Chicken Meal Kits: ${SITE_URL}/en/category/chicken
- Beef Meal Kits: ${SITE_URL}/en/category/beef
- Alexandria Delivery: ${SITE_URL}/en/delivery/alexandria
- How It Works & FAQ: ${SITE_URL}/en/how-it-works
- FAQ: ${SITE_URL}/en/faq
- Weekly Plans & Sufra Wallet: ${SITE_URL}/en/plans
- Easy Home Cooking Guide: ${SITE_URL}/en/guides/easy-home-cooking
- Ready-to-Cook vs Takeaways Guide: ${SITE_URL}/en/guides/ready-meals-vs-cooking
- Sustainability: ${SITE_URL}/en/sustainability
- Partnerships: ${SITE_URL}/en/partnerships
- Founders: ${SITE_URL}/en/founders
- Contact & Support: ${SITE_URL}/en/contact
- Terms & Conditions: ${SITE_URL}/en/terms

---

## الحقائق الأساسية (العربية)
- الاسم التجاري: سفرة (https://sufra.site)
- طبيعة الخدمة: بوكسات طبخ مصرية جاهزة للتحضير تحتوي على مكونات طازجة مقاسة بالجرام وخطوات تحضير واضحة للطبخ في البيت خلال ٢٠–٣٥ دقيقة (وليست وجبات مطبوخة مسبقاً).
- ${priceLineAr}
- نطاق التغطية: مرحلة التشغيل التجريبي في الإسكندرية، مصر
- طرق الدفع: الدفع عند الاستلام، البطاقات البنكية، إنستا باي، محفظة سفرة، والتحويل الإلكتروني
- البريد الإلكتروني للدعم: support@sufra.site | استفسارات عامة: hello@sufra.site

## الوجبات المتاحة حالياً (AR)
${productLinesAr}

## الروابط الرئيسية (العربية)
- الرئيسية: ${SITE_URL}/ar
- المنيو: ${SITE_URL}/ar/menu
- قسم الحواوشي: ${SITE_URL}/ar/category/hawawshi
- البشاميل والمكرونة: ${SITE_URL}/ar/category/bechamel-and-pasta
- وجبات الفراخ: ${SITE_URL}/ar/category/chicken
- وجبات اللحوم: ${SITE_URL}/ar/category/beef
- التوصيل في الإسكندرية: ${SITE_URL}/ar/delivery/alexandria
- إزاي بتشتغل والأسئلة الشائعة: ${SITE_URL}/ar/how-it-works
- الأسئلة الشائعة: ${SITE_URL}/ar/faq
- الخطط الأسبوعية ومحفظة سفرة: ${SITE_URL}/ar/plans
- دليل الطبخ السريع في البيت: ${SITE_URL}/ar/guides/easy-home-cooking
- مقارنة بوكس سفرة بالأكل الجاهز: ${SITE_URL}/ar/guides/ready-meals-vs-cooking
- الاستدامة: ${SITE_URL}/ar/sustainability
- الشراكات: ${SITE_URL}/ar/partnerships
- المؤسسون: ${SITE_URL}/ar/founders
- تواصل معنا: ${SITE_URL}/ar/contact
- الشروط والأحكام: ${SITE_URL}/ar/terms
`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
}
