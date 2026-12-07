"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import MenuCardImage from "@/app/_Components/MenuCardImage";
import type { Locale } from "@/lib/i18n.shared";
import { trackEvent } from "@/lib/analytics/trackEvent";

interface Product {
  id: string;
  name: string;
  nameAr?: string | null;
  slug: string;
  shortDescription?: string | null;
  shortDescriptionAr?: string | null;
  description?: string | null;
  descriptionAr?: string | null;
  basePrice: number;
  discountedPrice: number;
  discountBadge?: string | null;
  imageUrl?: string | null;
  category?: { id: string; name: string; nameAr?: string | null; slug: string } | null;
  ingredients?: Array<{ name: string }>;
}

type MenuFilterKey = "protein" | "price" | "category";

interface MenuPageClientProps {
  locale?: Locale;
  dict?: Record<string, string>;
  initialProducts?: Product[];
  initialCategories?: { id: string; name: string; nameAr?: string; slug: string }[];
}

export default function MenuPageClient({
  locale = "en",
  dict,
  initialProducts,
  initialCategories,
}: MenuPageClientProps) {
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";

  const t = {
    search: dict?.searchPlaceholder ?? (isRtl ? "ابحث" : "Search"),
    protein: dict?.filterProtein ?? (isRtl ? "البروتين" : "Protein"),
    price: dict?.filterPriceCategory ?? (isRtl ? "الفئة السعرية" : "Price Category"),
    category: dict?.filterCategory ?? (isRtl ? "الفئة" : "Category"),
    clearAll: dict?.clearAll ?? (isRtl ? "مسح الكل" : "Clean All"),
    results: dict?.results ?? (isRtl ? "نتيجة" : "Results"),
    noResults: dict?.noResults ?? (isRtl ? "مفيش بوكسات بتناسب الفلتر ده." : "No meal kits found matching your criteria."),
    clearFilters: dict?.clearAllFilters ?? (isRtl ? "مسح كل الفلاتر" : "Clear all filters"),
    loading: dict?.loading ?? (isRtl ? "بنحمّل المنيو..." : "Loading Menu Items..."),
    addToCart: dict?.addToCart ?? (isRtl ? "ضيف للسلة" : "Add to cart"),
    addedToCart: dict?.addedToCart ?? (isRtl ? "اتضاف للسلة!" : "Added to your cart!"),
    cartError: dict?.addToCartError ?? (isRtl ? "مقدرناش نضيف المنتج." : "Could not add item to cart."),
    netError: dict?.networkError ?? (isRtl ? "خطأ في الشبكة. حاول تاني." : "Network error. Could not add item to cart."),
    guestCartSaved: dict?.guestCartSaved ?? (isRtl ? "سلّتك اتحفظت. سجّل دخولك عشان تحفظها على حسابك." : "Your cart is saved. Log in to keep it across devices."),
    loginToKeep: dict?.loginToKeepCart ?? (isRtl ? "سجّل دخولك لحفظ السلة" : "Log in to keep cart"),
    beef: dict?.proteinBeef ?? (isRtl ? "لحمة" : "Beef"),
    chicken: dict?.proteinChicken ?? (isRtl ? "فراخ" : "Chicken"),
    pasta: dict?.proteinPasta ?? (isRtl ? "مكرونة" : "Pasta"),
    u150: dict?.priceUnder150 ?? (isRtl ? "أقل من 150 جنيه" : "Under 150 EGP"),
    m150: dict?.price150to250 ?? (isRtl ? "150 - 250 جنيه" : "150 - 250 EGP"),
    a250: dict?.priceAbove250 ?? (isRtl ? "أكتر من 250 جنيه" : "Above 250 EGP"),
    egp: dict?.egp ?? (isRtl ? "جنيه" : "EGP"),
  };

  const [products, setProducts] = useState<Product[]>(initialProducts ?? []);
  const [categories, setCategories] = useState<{ id: string; name: string; nameAr?: string; slug: string }[]>(initialCategories ?? []);
  const [loading, setLoading] = useState(initialProducts === undefined);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProtein, setSelectedProtein] = useState("All");
  const [selectedPriceRange, setSelectedPriceRange] = useState("All");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [feedbackToast, setFeedbackToast] = useState<{ itemName?: string; message: string; isError?: boolean; isGuest?: boolean } | null>(null);
  const trackedMenuRef = useRef(false);

  // Filter dropdowns: one open at a time, panel anchored under the chip that opened it
  const [openFilter, setOpenFilter] = useState<MenuFilterKey | null>(null);
  const [panelLeft, setPanelLeft] = useState<number | null>(null);
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const panelRef = useRef<HTMLDivElement | null>(null);
  const filtersWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openFilter) {
      setPanelLeft(null);
      return;
    }
    // Measure once the panel is laid out, then keep it inside the viewport
    const frame = requestAnimationFrame(() => {
      const chip = chipRefs.current[openFilter];
      const panel = panelRef.current;
      if (!chip || !panel) return;
      const chipBox = chip.getBoundingClientRect();
      const panelWidth = panel.offsetWidth;
      const margin = 12;
      let viewportLeft = isRtl ? chipBox.right - panelWidth : chipBox.left;
      if (viewportLeft < margin) viewportLeft = margin;
      else if (viewportLeft + panelWidth > window.innerWidth - margin) {
        viewportLeft = window.innerWidth - margin - panelWidth;
      }
      setPanelLeft(Math.round(viewportLeft - chipBox.left));
    });
    return () => cancelAnimationFrame(frame);
  }, [openFilter, isRtl]);

  useEffect(() => {
    if (!openFilter) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const wrap = filtersWrapRef.current;
      if (wrap && !wrap.contains(event.target as Node)) setOpenFilter(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenFilter(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openFilter]);

  const toggleFilter = (key: MenuFilterKey) => {
    setPanelLeft(null);
    setOpenFilter((current) => (current === key ? null : key));
  };

  useEffect(() => {
    if (!loading && !trackedMenuRef.current) {
      trackedMenuRef.current = true;
      trackEvent({
        name: "menu_viewed",
        params: { locale, count: products.length },
      });
    }
  }, [loading, locale, products.length]);

  useEffect(() => {
    if (initialProducts !== undefined) return;
    async function fetchMenuData() {
      try {
        setLoading(true);
        const [prodRes, catRes] = await Promise.all([
          fetch("/api/v1/products"),
          fetch("/api/v1/categories"),
        ]);
        const prodJson = await prodRes.json();
        const catJson = await catRes.json();
        if (prodJson.success && Array.isArray(prodJson.data)) setProducts(prodJson.data);
        if (catJson.success && Array.isArray(catJson.data)) setCategories(catJson.data);
      } catch (err) {
        console.error("Failed to load menu data:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchMenuData();
  }, [initialProducts]);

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
        trackEvent({
          name: "add_to_cart",
          params: { locale, productId: product.id, productName: displayName(product) },
        });
        setFeedbackToast({
          itemName: displayName(product),
          message: t.addedToCart,
          isGuest: !json.data?.userId,
        });
      } else {
        setFeedbackToast({
          message: json.message || t.cartError,
          isError: true,
        });
      }
      window.setTimeout(() => setFeedbackToast(null), 5000);
    } catch {
      setFeedbackToast({
        message: t.netError,
        isError: true,
      });
      window.setTimeout(() => setFeedbackToast(null), 5000);
    }
  };

  const displayName = (p: Product) => isRtl && p.nameAr ? p.nameAr : p.name;
  const displayCatName = (cat: { name: string; nameAr?: string }) => isRtl && cat.nameAr ? cat.nameAr : cat.name;

  const filteredProducts = products.filter((p) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const nm = displayName(p).toLowerCase().includes(q);
      const dc = ((isRtl ? p.descriptionAr : p.description) || p.shortDescription || "").toLowerCase().includes(q);
      if (!nm && !dc) return false;
    }
    if (selectedCategory !== "All") {
      if (!p.category) return false;
      if (p.category.id !== selectedCategory && p.category.slug !== selectedCategory) return false;
    }
    if (selectedPriceRange === "Under 150" && p.discountedPrice >= 150) return false;
    if (selectedPriceRange === "150 - 250" && (p.discountedPrice < 150 || p.discountedPrice > 250)) return false;
    if (selectedPriceRange === "Above 250" && p.discountedPrice <= 250) return false;
    if (selectedProtein !== "All" && p.ingredients) {
      const pName = selectedProtein.toLowerCase();
      if (!p.ingredients.some((i) => i.name.toLowerCase().includes(pName))) return false;
    }
    return true;
  });

  const clearAllFilters = () => {
    setSearchQuery(""); setSelectedProtein("All"); setSelectedPriceRange("All"); setSelectedCategory("All");
  };

  const hasActiveFilters = searchQuery !== "" || selectedProtein !== "All" || selectedPriceRange !== "All" || selectedCategory !== "All";
  const selectedCategoryObj = categories.find((c) => c.id === selectedCategory || c.slug === selectedCategory);

  const filterDefs: {
    key: MenuFilterKey;
    label: string;
    value: string;
    setter: (value: string) => void;
    options: { v: string; l: string }[];
  }[] = [
    {
      key: "protein",
      label: t.protein,
      value: selectedProtein,
      setter: setSelectedProtein,
      options: [
        { v: "All", l: t.protein },
        { v: "Beef", l: t.beef },
        { v: "Chicken", l: t.chicken },
        { v: "Pasta", l: t.pasta },
      ],
    },
    {
      key: "price",
      label: t.price,
      value: selectedPriceRange,
      setter: setSelectedPriceRange,
      options: [
        { v: "All", l: t.price },
        { v: "Under 150", l: t.u150 },
        { v: "150 - 250", l: t.m150 },
        { v: "Above 250", l: t.a250 },
      ],
    },
    {
      key: "category",
      label: t.category,
      value: selectedCategory,
      setter: setSelectedCategory,
      options: [{ v: "All", l: t.category }, ...categories.map((c) => ({ v: c.id, l: displayCatName(c) }))],
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900">
      {feedbackToast && (
        <div
          role="status"
          className={`fixed top-24 end-4 sm:end-6 z-50 max-w-sm rounded-2xl p-4 shadow-xl border text-xs sm:text-sm ${
            feedbackToast.isError
              ? "bg-red-50 border-[#ED1C24] text-[#ED1C24]"
              : "bg-white border-gray-200 text-gray-900"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-bold">
                {feedbackToast.itemName
                  ? `${feedbackToast.itemName} — ${feedbackToast.message}`
                  : feedbackToast.message}
              </p>
              {feedbackToast.isGuest && (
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
              onClick={() => setFeedbackToast(null)}
              aria-label="Close"
              className="text-gray-400 hover:text-gray-700 font-bold"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16">
        {/* HERO BANNER */}
        <section className="w-full bg-[#FFEB3B] rounded-b-[36px] sm:rounded-b-[48px] relative overflow-hidden flex items-center justify-center min-h-[220px] sm:min-h-[280px] md:min-h-[340px] shadow-xs mb-8">
          <div className="absolute inset-0 w-full h-full pointer-events-none">
            <Image src="/menue/pattern.svg" alt="Sufra Graphic Pattern" fill className="object-cover object-center" priority />
          </div>
          <div className="relative z-10 w-full max-w-xl h-48 sm:h-64 md:h-72 flex items-center justify-center p-2">
            <Image src="/menue/50d8cecb-f060-4ab5-a9f9-89415e01d469-Photoroom.png" alt={isRtl ? "أطباق سفرة الجاهزة للطبخ" : "Sufra ready-to-cook Egyptian meal kits"} width={480} height={320} className="object-contain max-h-full drop-shadow-xl transform hover:scale-103 transition-transform duration-300" priority />
          </div>
        </section>

        {/* PAGE H1 HEADER */}
        <section className="mb-6">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#ED1C24] tracking-tight mb-2">
            {isRtl ? "منيو بوكسات الوجبات الجاهزة للطبخ" : "Ready-to-Cook Egyptian Meal Kits Menu"}
          </h1>
          <p className="text-sm sm:text-base text-gray-600 max-w-2xl">
            {isRtl
              ? "مكونات طازجة مقاسة بالجرام ووصفات مصرية أصيلة جاهزة للطبخ في البيت في ٣٠–٣٥ دقيقة."
              : "Fresh pre-measured ingredients and authentic Egyptian recipes delivered ready to cook at home in under 35 minutes."}
          </p>
        </section>

        {/* SEARCH + FILTERS */}
        <section className="flex flex-col md:flex-row items-center justify-between gap-4 mb-4">
          <div className="w-full md:w-auto flex items-center gap-2">
            <div className="relative flex items-center w-full md:w-80">
              <input
                type="text"
                placeholder={t.search}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                dir="auto"
                className={`w-full bg-white border border-gray-200 rounded-full py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors ${isRtl ? "pr-5 pl-12" : "pl-5 pr-12"}`}
              />
              <button type="button" aria-label={t.search} className="absolute end-1 w-9 h-9 bg-[#FFEF43] rounded-full flex items-center justify-center hover:bg-[#ffe710] transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-black stroke-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>
            </div>
          </div>

          <div
            ref={filtersWrapRef}
            className="relative w-full md:w-auto flex flex-wrap items-center gap-1.5 sm:gap-2 md:justify-end"
          >
            {filterDefs.map((filter) => {
              const isOpen = openFilter === filter.key;
              const isActive = filter.value !== "All";
              const activeOption = filter.options.find((o) => o.v === filter.value);
              return (
                <div key={filter.key} className="relative shrink-0">
                  <button
                    type="button"
                    ref={(el) => {
                      chipRefs.current[filter.key] = el;
                    }}
                    onClick={() => toggleFilter(filter.key)}
                    aria-haspopup="listbox"
                    aria-expanded={isOpen}
                    aria-label={filter.label}
                    className={`flex items-center gap-1.5 rounded-full border ps-3.5 pe-2.5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#FDE8E8] border-[#ED1C24] text-[#ED1C24]"
                        : "bg-gray-100/80 border-gray-200 text-gray-700 hover:bg-gray-200/60"
                    }`}
                  >
                    <span dir="auto">{isActive && activeOption ? activeOption.l : filter.label}</span>
                    <svg
                      className={`w-3.5 h-3.5 fill-current transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`}
                      viewBox="0 0 20 20"
                      aria-hidden="true"
                    >
                      <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                    </svg>
                  </button>

                  {isOpen && (
                    <div
                      ref={panelRef}
                      role="listbox"
                      aria-label={filter.label}
                      style={{
                        left: panelLeft ?? 0,
                        right: "auto",
                        visibility: panelLeft === null ? "hidden" : "visible",
                      }}
                      className="absolute top-full mt-2 z-40 w-max min-w-[11rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-gray-200 bg-white p-1.5 shadow-xl ring-1 ring-black/5"
                    >
                      {filter.options.map((option) => {
                        const isSelected = option.v === filter.value;
                        return (
                          <button
                            key={option.v}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              filter.setter(option.v);
                              setOpenFilter(null);
                            }}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-start text-xs sm:text-sm transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-[#FDE8E8] text-[#ED1C24] font-bold"
                                : "text-gray-700 font-medium hover:bg-[#FFF9C4]"
                            }`}
                          >
                            <span dir="auto">{option.l}</span>
                            {isSelected && (
                              <svg className="w-3.5 h-3.5 shrink-0 fill-current" viewBox="0 0 20 20" aria-hidden="true">
                                <path
                                  fillRule="evenodd"
                                  d="M16.707 5.293a1 1 0 010 1.414l-7.5 7.5a1 1 0 01-1.414 0l-3.5-3.5a1 1 0 111.414-1.414l2.793 2.793 6.793-6.793a1 1 0 011.414 0z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* FILTER CHIPS */}
        <section className="mb-6">
          <div className="flex items-center flex-wrap gap-2.5 mb-2">
            {hasActiveFilters && (
              <button onClick={clearAllFilters} className="bg-[#FDE8E8] text-[#ED1C24] hover:bg-[#fbd0d0] border border-red-100 rounded-full px-3.5 py-1 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer">
                <span>{t.clearAll}</span>
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
              </button>
            )}
            {selectedCategoryObj && (
              <div className="bg-[#FDE8E8] text-[#ED1C24] border border-red-100 rounded-full px-3.5 py-1 text-xs font-semibold flex items-center gap-1.5">
                <span>{displayCatName(selectedCategoryObj)}</span>
                <button onClick={() => setSelectedCategory("All")} className="hover:text-red-800 cursor-pointer"><svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg></button>
              </div>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 mb-3">
            {isRtl ? "الأطباق المتاحة" : "Available Meal Kits"}
          </h2>
          <p className="text-xs text-gray-500 font-medium ps-1">
            {filteredProducts.length} {t.results}
          </p>
        </section>

        {/* PRODUCT GRID */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-[#ED1C24] border-t-transparent mb-4" />
            <p className="text-gray-500 font-medium text-sm">{t.loading}</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-20 text-center bg-gray-50 rounded-2xl border border-gray-100 my-8">
            <p className="text-gray-600 font-semibold text-base mb-2">{t.noResults}</p>
            <button onClick={clearAllFilters} className="text-[#ED1C24] font-bold text-sm underline hover:text-[#d0161d]">{t.clearFilters}</button>
          </div>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-20">
            {filteredProducts.map((item, index) => {
              const bgVariant = index % 2 === 0 ? "yellow" : "red";
              const badgeBg = index % 2 === 0 ? "red" : "yellow";
              const name = displayName(item);
              const desc = (isRtl ? item.shortDescriptionAr || item.descriptionAr : item.shortDescription || item.description) || (isRtl ? "بوكس وجبة مصرية أصيلة." : "Authentic Egyptian meal kit.");

              return (
                <div key={item.id} className="bg-white border border-gray-200/90 rounded-2xl p-3 flex flex-col justify-between shadow-xs hover:shadow-md transition-all duration-200 group">
                  <Link href={`${prefix}/products/${item.slug}`} className="block">
                    <MenuCardImage
                      imageUrl={item.imageUrl}
                      altText={isRtl ? (item.nameAr || item.name) : item.name}
                      placeholderName={name}
                      bgVariant={bgVariant}
                      badgeText={item.discountBadge || undefined}
                      badgeVariant={badgeBg}
                      priority={index < 2}
                    />
                  </Link>

                  <div className="px-1 flex-1 flex flex-col justify-between">
                    <div>
                      <Link href={`${prefix}/products/${item.slug}`}>
                        <h3 dir="auto" className="text-2xl font-extrabold text-gray-900 leading-tight mb-1 group-hover:text-[#ED1C24] transition-colors">{name}</h3>
                      </Link>
                      <p dir="auto" className="text-xs text-gray-500 font-medium mb-3 line-clamp-2">{desc}</p>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1.5" dir="ltr">
                        <span className="text-sm font-extrabold text-gray-900">{item.discountedPrice} {t.egp}</span>
                        <span className="text-xs font-bold text-[#ED1C24] line-through">{item.basePrice}</span>
                      </div>
                      <button
                        onClick={(e) => handleAddToCart(e, item)}
                        aria-label={`${t.addToCart} ${name}`}
                        className="w-7 h-7 rounded-lg bg-[#ED1C24] text-white flex items-center justify-center hover:bg-[#d0161d] active:scale-95 transition-all shadow-sm cursor-pointer"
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
          </section>
        )}

        {/* BROWSE CATEGORIES & GUIDES */}
        <section className="border-t border-gray-200 pt-8 pb-6">
          <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 mb-3">
            {isRtl ? "تصفّح حسب الفئة والأدلة" : "Explore by Category & Guide"}
          </h2>
          <div className="flex flex-wrap gap-2.5 text-xs sm:text-sm font-semibold">
            <Link href={`${prefix}/category/hawawshi`} className="px-4 py-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-900 transition-colors">
              {isRtl ? "بوكسات الحواوشي" : "Hawawshi Kits"}
            </Link>
            <Link href={`${prefix}/category/bechamel-and-pasta`} className="px-4 py-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-900 transition-colors">
              {isRtl ? "البشاميل والمكرونة" : "Bechamel & Pasta"}
            </Link>
            <Link href={`${prefix}/category/chicken`} className="px-4 py-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-900 transition-colors">
              {isRtl ? "وجبات الفراخ" : "Chicken Meal Kits"}
            </Link>
            <Link href={`${prefix}/category/beef`} className="px-4 py-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-900 transition-colors">
              {isRtl ? "وجبات اللحوم" : "Beef Meal Kits"}
            </Link>
            <Link href={`${prefix}/delivery/alexandria`} className="px-4 py-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-900 transition-colors">
              {isRtl ? "التوصيل في الإسكندرية" : "Alexandria Delivery"}
            </Link>
            <Link href={`${prefix}/guides/easy-home-cooking`} className="px-4 py-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-900 transition-colors">
              {isRtl ? "دليل الطبخ السريع" : "Easy Home Cooking"}
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
