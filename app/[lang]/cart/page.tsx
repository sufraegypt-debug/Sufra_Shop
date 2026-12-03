import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import CartClient from "../../cart/CartClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "سلتك | سفرة" : "Shopping Basket",
    noIndex: true,
    slug: isAr ? "/ar/cart" : "/cart",
    locale: lang as Locale,
  });
}

export default async function LocaleCartPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();
  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  const sp = searchParams ? await searchParams : {};
  const emptyRedirect = sp.empty === "1";
  return (
    <CartClient
      locale={locale}
      dict={dict.cart}
      comingSoonDict={dict.comingSoon}
      emptyRedirect={emptyRedirect}
    />
  );
}
