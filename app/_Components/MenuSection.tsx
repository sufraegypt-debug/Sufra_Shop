"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import defaultMealImg from "@/public/Meal.svg";
import type { Locale } from "@/lib/i18n.shared";

interface Product {
  id: string;
  name: string;
  nameAr?: string;
  slug: string;
  shortDescription?: string;
  shortDescriptionAr?: string;
  description?: string;
  basePrice: number;
  discountedPrice: number;
  discountBadge?: string;
  imageUrl?: string;
}

interface MenuSectionProps {
  locale?: Locale;
  dict?: Record<string, string>;
}

export default function MenuSection({ locale = "en", dict }: MenuSectionProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ itemName?: string; message: string; isError?: boolean; isGuest?: boolean } | null>(null);
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";

  const t = {
    title:          dict?.pageTitle      ?? (isRtl ? "المنيو"                       : "Our Menu"),
    viewAll:        dict?.viewMenu       ?? (isRtl ? "كل المنيو"                    : "View All"),
    loading:        dict?.loading        ?? (isRtl ? "بنحمّل المنيو..."              : "Loading menu..."),
    empty:          isRtl ? "مفيش منتجات متاحة دلوقتي." : "No products available at the moment.",
    addLabel:       dict?.addToCart      ?? (isRtl ? "ضيف للسلة"                    : "Add to cart"),
    addedToCart:    dict?.addedToCart    ?? (isRtl ? "اتضاف للسلة!"                 : "Added to your cart!"),
    addToCartError: dict?.addToCartError ?? (isRtl ? "مقدرناش نضيف المنتج للسلة."    : "Could not add item to cart."),
    networkError:   dict?.networkError   ?? (isRtl ? "خطأ في الشبكة. حاول تاني."    : "Network error. Could not add item to cart."),
    guestCartSaved: dict?.guestCartSaved ?? (isRtl ? "سلّتك اتحفظت. سجّل دخولك عشان تحفظها على حسابك." : "Your cart is saved. Log in to keep it across devices."),
    loginToKeep:    dict?.loginToKeepCart ?? (isRtl ? "سجّل دخولك لحفظ السلة"      : "Log in to keep cart"),
    egp:            dict?.egp            ?? (isRtl ? "جنيه"                         : "EGP"),
  };

  useEffect(() => {
    async function fetchFeaturedProducts() {
      try {
        setLoading(true);
        const res = await fetch("/api/v1/products?featured=true");
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setProducts(json.data.slice(0, 4));
        } else {
          const fallbackRes = await fetch("/api/v1/products");
          const fallbackJson = await fallbackRes.json();
          if (fallbackJson.success && Array.isArray(fallbackJson.data)) {
            setProducts(fallbackJson.data.slice(0, 4));
          }
        }
      } catch (err) {
        console.error("Failed to load homepage menu products:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchFeaturedProducts();
  }, []);

  const handleAddToCart = async (e: React.MouseEvent, product: Product) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const res = await fetch("/api/v1/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, quantity: 1, customizationData: [] }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        const count = typeof json.data?.itemCount === "number" ? json.data.itemCount : 0;
        window.dispatchEvent(new CustomEvent("sufra_cart_change", { detail: { count } }));
        setToast({
          itemName: displayName(product),
          message: t.addedToCart,
          isGuest: !json.data?.userId,
        });
      } else {
        setToast({
          message: json.message || t.addToCartError,
          isError: true,
        });
      }
    } catch {
      setToast({
        message: t.networkError,
        isError: true,
      });
    }
    window.setTimeout(() => setToast(null), 5000);
  };

  // Resolve display name and description per locale
  const displayName = (p: Product) =>
    isRtl && p.nameAr ? p.nameAr : p.name;
  const displayDesc = (p: Product) =>
    isRtl && p.shortDescriptionAr
      ? p.shortDescriptionAr
      : p.shortDescription || p.description || (isRtl ? "بوكس وجبة مصرية أصيلة." : "Authentic Egyptian meal kit.");

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-10 relative">
      {toast && (
        <div
          role="status"
          className={`fixed top-24 end-4 sm:end-6 z-50 max-w-sm rounded-2xl p-4 shadow-xl border text-xs sm:text-sm ${
            toast.isError
              ? "bg-red-50 border-[#EC1C24] text-[#EC1C24]"
              : "bg-white border-gray-200 text-gray-900"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-bold">
                {toast.itemName ? `${toast.itemName} — ${toast.message}` : toast.message}
              </p>
              {toast.isGuest && (
                <p className="text-gray-600 text-xs">
                  {t.guestCartSaved}{" "}
                  <Link
                    href={`${prefix}/login?next=${encodeURIComponent(`${prefix}/cart`)}`}
                    className="font-bold text-[#EC1C24] underline hover:opacity-80"
                  >
                    {t.loginToKeep}
                  </Link>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Close"
              className="text-gray-400 hover:text-gray-700 font-bold"
            >
              ×
            </button>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#333333] tracking-tight">
          {t.title}
        </h2>
        <Link
          href={`${prefix}/menu`}
          className="bg-[#EC1C24] hover:bg-[#d0161d] text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors duration-200"
        >
          {t.viewAll}
        </Link>
      </div>

      {loading ? (
        <div className="py-12 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-[#EC1C24] border-t-transparent mb-2" />
          <p className="text-gray-500 text-xs font-medium">{t.loading}</p>
        </div>
      ) : products.length === 0 ? (
        <div className="py-12 text-center bg-gray-50 rounded-2xl border border-gray-100">
          <p className="text-[#494949] font-semibold text-sm">{t.empty}</p>
        </div>
      ) : (
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 md:pb-0 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-6 scrollbar-none carousel-scroll">
          {products.map((item, index) => {
            const bgVariant = index % 2 === 0 ? "yellow" : "red";
            const badgeBg   = index % 2 === 0 ? "red"    : "yellow";

            return (
              <div
                key={item.id}
                className="shrink-0 w-[260px] md:w-auto snap-start bg-white border border-gray-200 rounded-2xl p-3 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow duration-200 group"
              >
                <Link href={`${prefix}/products/${item.slug}`} className="block">
                  <div
                    className={`relative w-full h-44 rounded-xl flex items-center justify-center overflow-hidden mb-4 transition-transform duration-300 ${
                      bgVariant === "yellow" ? "bg-[#FFEF43]" : "bg-[#ED1C24]"
                    }`}
                  >
                    {/* Badge — always start-aligned (no dir flip), only shown if discount exists */}
                    {item.discountBadge && (
                      <div
                        className={`absolute top-3 start-3 px-2.5 py-1 rounded-full text-[11px] font-semibold z-10 ${
                          badgeBg === "yellow" ? "bg-[#FFEF43] text-black" : "bg-[#ED1C24] text-white"
                        }`}
                      >
                        {item.discountBadge}
                      </div>
                    )}
                    <div className="relative w-36 h-28 flex items-center justify-center transform group-hover:scale-105 transition-transform duration-300">
                      <Image
                        src={item.imageUrl || defaultMealImg}
                        alt={displayName(item)}
                        width={140}
                        height={110}
                        className="object-contain max-h-full"
                      />
                    </div>
                  </div>
                </Link>

                <div className="px-1 flex-1 flex flex-col justify-between">
                  <div>
                    <Link href={`${prefix}/products/${item.slug}`}>
                      <h3 dir="auto" className="text-2xl font-bold text-gray-900 leading-tight mb-1 group-hover:text-[#ED1C24] transition-colors">
                        {displayName(item)}
                      </h3>
                    </Link>
                    <p dir="auto" className="text-xs text-gray-500 font-medium mb-4 line-clamp-2">
                      {displayDesc(item)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {/* Price — always LTR for numerals */}
                    <div className="flex items-center gap-1.5" dir="ltr">
                      <span className="text-sm font-medium text-black text-xl sm:text-2xl lg:text-[24px]">
                        {item.discountedPrice} {t.egp}
                      </span>
                      <span className="text-xs font-bold text-[#EC1C24] line-through">
                        {item.basePrice}
                      </span>
                    </div>

                    <button
                      onClick={(e) => handleAddToCart(e, item)}
                      aria-label={`${t.addLabel} ${displayName(item)}`}
                      className="w-7 h-7 rounded-lg bg-[#ED1C24] text-white flex items-center justify-center hover:bg-[#d0161d] active:scale-95 transition-all shadow-xs cursor-pointer"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 stroke-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}