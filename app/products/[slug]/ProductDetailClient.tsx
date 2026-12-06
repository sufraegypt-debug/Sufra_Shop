"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import defaultMealImg from "@/public/Meal.svg";
import ComingSoonModal, { type ComingSoonDictionary } from "@/app/_Components/ComingSoonModal";
import IngredientSlider, { type SliderIngredient } from "@/app/_Components/IngredientSlider";
import { ORDERS_ENABLED } from "@/lib/config/features";
import { trackEvent } from "@/lib/analytics/trackEvent";

interface IngredientItem extends SliderIngredient {
  imageUrl?: string;
  quantity: number;
  isRequired: boolean;
  shelfLifeDays?: number;
}

interface ProductDetail {
  id: string;
  name: string;
  nameAr?: string;
  slug: string;
  description?: string;
  descriptionAr?: string;
  shortDescription?: string;
  shortDescriptionAr?: string;
  basePrice: number;
  discountedPrice: number;
  discountBadge?: string;
  imageUrl?: string;
  images?: string[];
  prepTime?: number;
  servingsDefault?: number;
  ingredients?: IngredientItem[];
  recipe?: {
    imageUrl?: string;
    videoProvider?: string;
    videoId?: string;
    videoUrl?: string;
    isShorts?: boolean;
    steps?: string[];
    stepsAr?: string[];
  };
}

interface ProductDetailClientProps {
  slug: string;
  locale?: import("@/lib/i18n.shared").Locale;
  dict?: Record<string, string>;
  comingSoonDict?: ComingSoonDictionary;
  initialProduct?: ProductDetail | null;
  initialRecommendations?: ProductDetail[];
}

export default function ProductDetailClient({
  slug,
  locale = "en",
  dict,
  comingSoonDict,
  initialProduct,
  initialRecommendations,
}: ProductDetailClientProps) {
  const router = useRouter();
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";

  // Dynamic Product Data States
  const [product, setProduct] = useState<ProductDetail | null>(initialProduct ?? null);
  const [recommendations, setRecommendations] = useState<ProductDetail[]>(
    initialRecommendations ?? []
  );
  const [loading, setLoading] = useState<boolean>(initialProduct === undefined);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [addingToCart, setAddingToCart] = useState<boolean>(false);
  const [buyingNow, setBuyingNow] = useState<boolean>(false);
  const [isPlayingVideo, setIsPlayingVideo] = useState<boolean>(false);

  // Carousel arrow behaviour follows the rendered document direction (the layout sets dir="rtl" for Arabic)
  const [isRtlDirection, setIsRtlDirection] = useState<boolean>(isRtl);
  useEffect(() => {
    if (typeof document === "undefined") return;
    setIsRtlDirection(getComputedStyle(document.documentElement).direction === "rtl");
  }, [locale]);

  // Interactive ingredient slider quantities & debounced server price state
  const [ingredientQuantities, setIngredientQuantities] = useState<Record<string, number>>(() => {
    const initMap: Record<string, number> = {};
    for (const ing of initialProduct?.ingredients || []) {
      initMap[ing.id] = Number(ing.defaultQuantity ?? ing.quantity ?? 1);
    }
    return initMap;
  });
  const [serverPriceEgp, setServerPriceEgp] = useState<number | null>(
    initialProduct ? (initialProduct.discountedPrice ?? initialProduct.basePrice) : null
  );
  const [serverPreDiscountEgp, setServerPreDiscountEgp] = useState<number | null>(
    initialProduct ? initialProduct.basePrice : null
  );
  const [pricingLoading, setPricingLoading] = useState<boolean>(false);
  const priceDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sliderEditedRef = useRef<boolean>(false);
  const viewedSlugRef = useRef<string | null>(null);

  useEffect(() => {
    if (product && viewedSlugRef.current !== product.slug) {
      viewedSlugRef.current = product.slug;
      trackEvent({
        name: "product_viewed",
        params: { locale, slug: product.slug, price: product.discountedPrice },
      });
    }
  }, [locale, product]);

  const [addedCombo, setAddedCombo] = useState<boolean>(false);
  const [feedbackToast, setFeedbackToast] = useState<{ itemName?: string; message: string; isError?: boolean; isGuest?: boolean } | null>(null);
  const [comingSoonOpen, setComingSoonOpen] = useState<boolean>(false);
  const routePrefix = isRtl ? "/ar" : "/en";

  useEffect(() => {
    if (initialProduct !== undefined) return;
    async function fetchData() {
      setLoading(true);
      try {
        const res = await fetch(`/api/v1/products/${slug}`);
        const json = await res.json();

        if (json.success && json.data) {
          setProduct(json.data);
          const initMap: Record<string, number> = {};
          for (const ing of json.data.ingredients || []) {
            initMap[ing.id] = Number(ing.defaultQuantity ?? ing.quantity ?? 1);
          }
          setIngredientQuantities(initMap);
          setServerPriceEgp(json.data.discountedPrice ?? json.data.basePrice);
          setServerPreDiscountEgp(json.data.basePrice);
        } else {
          setProduct(null);
        }

        const recRes = await fetch("/api/v1/products?featured=true");
        const recJson = await recRes.json();
        if (recJson.success && Array.isArray(recJson.data)) {
          setRecommendations(
            recJson.data.filter((p: ProductDetail) => p.slug !== slug).slice(0, 4)
          );
        }
      } catch {
        setProduct(null);
      } finally {
        setLoading(false);
      }
    }

    if (slug) {
      fetchData();
    }
  }, [slug, initialProduct]);

  // 100ms debounced server price recomputation whenever sliders change
  useEffect(() => {
    if (!sliderEditedRef.current || !product?.id || Object.keys(ingredientQuantities).length === 0) return;
    if (priceDebounceRef.current) clearTimeout(priceDebounceRef.current);

    priceDebounceRef.current = setTimeout(async () => {
      setPricingLoading(true);
      try {
        const res = await fetch("/api/v1/pricing/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: product.id,
            quantities: ingredientQuantities,
          }),
        });
        const json = await res.json();
        if (json.success && json.data) {
          setServerPriceEgp(json.data.displayEgp);
          setServerPreDiscountEgp(json.data.preDiscountDisplayEgp);
        }
      } catch {
        // Keep last valid server price on transient network hiccup
      } finally {
        setPricingLoading(false);
      }
    }, 100);

    return () => {
      if (priceDebounceRef.current) clearTimeout(priceDebounceRef.current);
    };
  }, [product?.id, ingredientQuantities]);

  const basePrice = serverPriceEgp ?? (product ? product.discountedPrice : 0);
  const originalPrice = serverPreDiscountEgp ?? (product ? product.basePrice : 0);
  const comboAddonPrice = addedCombo ? 15 : 0;
  const currentPrice = basePrice + comboAddonPrice;

  const handleSliderChange = (ingredientId: string, nextVal: number) => {
    sliderEditedRef.current = true;
    setIngredientQuantities((prev) => ({
      ...prev,
      [ingredientId]: nextVal,
    }));
  };

  // Recipe Video Sanitation & Safe Embedding
  const rawVideoId = product?.recipe?.videoId;
  const videoProvider = product?.recipe?.videoProvider || "YOUTUBE";
  const isValidVideoId =
    videoProvider === "YOUTUBE" &&
    rawVideoId &&
    typeof rawVideoId === "string" &&
    /^[a-zA-Z0-9_-]+$/.test(rawVideoId);

  // Add to Cart handler via backend API
  async function handleAddToCart(productIdToAdd?: string, itemNameOverride?: string): Promise<boolean> {
    setAddingToCart(true);
    setFeedbackToast(null);

    const targetId = productIdToAdd || product?.id;
    if (!targetId) {
      setAddingToCart(false);
      return false;
    }

    const customizationData: Array<{ id: string; name: string; active?: boolean }> = [];
    if (!productIdToAdd && addedCombo) {
      customizationData.push({
        id: "opt-vcola",
        name: "V-Cola Can (330ml)",
        active: true,
      });
    }

    const displayItemName =
      itemNameOverride ||
      (isRtl && (product as ProductDetail & { nameAr?: string })?.nameAr
        ? (product as ProductDetail & { nameAr?: string }).nameAr
        : product?.name);

    try {
      const res = await fetch("/api/v1/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: targetId,
          quantity: 1,
          customizationData,
          ...(productIdToAdd ? {} : { ingredientQuantities }),
        }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        const count = typeof json.data?.itemCount === "number" ? json.data.itemCount : 0;
        window.dispatchEvent(new CustomEvent("sufra_cart_change", { detail: { count } }));
        trackEvent({
          name: "add_to_cart",
          params: { locale, productId: targetId, productName: displayItemName },
        });
        setFeedbackToast({
          itemName: displayItemName,
          message: dict?.addedFeedback ?? (isRtl ? "اتضاف للسلة!" : "Added to your basket!"),
          isGuest: !json.data?.userId,
        });
        return true;
      }

      setFeedbackToast({
        message: json.message || dict?.addToCartError || (isRtl ? "مقدرناش نضيف المنتج للسلة." : "Could not add item to basket."),
        isError: true,
      });
      return false;
    } catch {
      setFeedbackToast({
        message: dict?.networkError || (isRtl ? "خطأ في الشبكة. حاول تاني." : "Network error. Could not add item to basket."),
        isError: true,
      });
      return false;
    } finally {
      setAddingToCart(false);
    }
  }

  // Buy Now handler
  async function handleBuyNow() {
    if (!ORDERS_ENABLED) {
      setComingSoonOpen(true);
      return;
    }
    setBuyingNow(true);
    const ok = await handleAddToCart();
    setBuyingNow(false);
    if (ok) {
      router.push(`${routePrefix}/payment`);
    }
  }

  if (loading) {
    return (
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-[#ED1C24] border-t-transparent mb-4"></div>
        <p className="text-gray-500 font-medium">{isRtl ? "جاري تحميل بوكس الوجبة..." : "Loading Sufra Meal Kit..."}</p>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="text-3xl font-extrabold text-gray-900 mb-4">{isRtl ? "مالقيناش البوكس ده" : "Meal Kit Not Found"}</h1>
        <p className="text-gray-500 text-sm mb-8">
          {isRtl ? "البوكس ده مش موجود." : "The meal kit you are looking for does not exist or has been deactivated."}
        </p>
        <Link
          href={`${prefix}/menu`}
          className="inline-block bg-[#ED1C24] text-white font-bold text-sm px-8 py-3 rounded-full hover:bg-[#d0161d]"
        >
          {isRtl ? "ارجع للمنيو" : "Back to Menu"}
        </Link>
      </main>
    );
  }

  const allImages =
    product.images && product.images.length > 0
      ? product.images
      : product.imageUrl
        ? [product.imageUrl]
        : [];

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-12">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 py-3"
      >
        <Link href={routePrefix} className="hover:text-[#ED1C24] transition-colors">
          {isRtl ? "الرئيسية" : "Home"}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`${routePrefix}/menu`} className="hover:text-[#ED1C24] transition-colors">
          {isRtl ? "المنيو" : "Menu"}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-gray-900 truncate">
          {isRtl && product.nameAr ? product.nameAr : product.name}
        </span>
      </nav>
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
                  {dict?.guestCartSaved ??
                    (isRtl
                      ? "سلّتك اتحفظت. سجّل دخولك عشان تحفظها."
                      : "Your cart is saved. Log in to keep it.")}{" "}
                  <Link
                    href={`${routePrefix}/login?next=${encodeURIComponent(`${routePrefix}/cart`)}`}
                    className="font-bold text-[#EC1C24] underline hover:opacity-80"
                  >
                    {dict?.loginToKeepCart ?? (isRtl ? "سجّل دخولك لحفظ السلة" : "Log in to keep cart")}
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

      {/* 1. HERO SECTION & CAROUSEL */}
      <section
        onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchStartX === null || allImages.length <= 1) return;
          const touchEndX = e.changedTouches[0].clientX;
          const diff = touchStartX - touchEndX;
          if (diff > 40) {
            setActiveImageIndex((prev) => (prev < allImages.length - 1 ? prev + 1 : 0));
          } else if (diff < -40) {
            setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : allImages.length - 1));
          }
          setTouchStartX(null);
        }}
        className="w-full bg-[#FFEB3B] rounded-b-[40px] border-t-0 pt-8 pb-6 px-6 sm:px-12 relative flex flex-col items-center justify-between mb-8 overflow-hidden min-h-[360px] sm:min-h-[440px] select-none"
      >
        {/* Navigation Arrows for Carousel - direction aware: in RTL the left arrow advances and the right arrow goes back */}
        {allImages.length > 1 && (
          <>
            <button
              onClick={() =>
                isRtlDirection
                  ? setActiveImageIndex((prev) => (prev < allImages.length - 1 ? prev + 1 : 0))
                  : setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : allImages.length - 1))
              }
              dir="ltr"
              className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/80 hover:bg-white text-gray-800 flex items-center justify-center shadow-md font-bold text-xl transition-all cursor-pointer"
              aria-label={isRtlDirection ? "Next Image" : "Previous Image"}
            >
              ‹
            </button>
            <button
              onClick={() =>
                isRtlDirection
                  ? setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : allImages.length - 1))
                  : setActiveImageIndex((prev) => (prev < allImages.length - 1 ? prev + 1 : 0))
              }
              dir="ltr"
              className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/80 hover:bg-white text-gray-800 flex items-center justify-center shadow-md font-bold text-xl transition-all cursor-pointer"
              aria-label={isRtlDirection ? "Previous Image" : "Next Image"}
            >
              ›
            </button>
          </>
        )}

        <div className="relative w-full max-w-2xl h-64 sm:h-80 md:h-[380px] flex items-center justify-center my-auto transform hover:scale-102 transition-transform duration-300">
          <Image
            src={allImages[activeImageIndex] || defaultMealImg}
            alt={product.name}
            width={500}
            height={380}
            priority
            className="object-contain max-h-full max-w-full drop-shadow-xs scale-110 sm:scale-125 transition-opacity duration-300"
          />
        </div>

        {/* Carousel Dot Indicators */}
        {allImages.length > 1 && (
          <div className="flex items-center space-x-2 mt-4 mb-1 z-10">
            {allImages.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setActiveImageIndex(idx)}
                className={`rounded-full transition-all cursor-pointer ${activeImageIndex === idx ? "bg-[#333333] w-3 h-3" : "bg-[#333333]/40 w-2 h-2"
                  }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* 2. PRODUCT INFO & ACTIONS */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start mb-12">
        <div className="md:col-span-7">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#ED1C24] tracking-tight mb-2">
            {isRtl && product.nameAr ? product.nameAr : product.name}
          </h1>
          <p className="text-[#494949] text-base sm:text-lg font-normal leading-relaxed mb-4 max-w-lg">
            {isRtl && (product.shortDescriptionAr || product.descriptionAr)
              ? product.shortDescriptionAr || product.descriptionAr
              : product.shortDescription || product.description || (isRtl ? "بوكس وجبة مصرية أصيلة." : "Authentic Egyptian meal kit.")}
          </p>

          <div className="flex items-baseline gap-2 justify-start">
            <span
              className={`inline-block text-2xl sm:text-3xl font-bold text-[#111111] tracking-tight tabular-nums transition-opacity ${
                pricingLoading ? "opacity-55" : "opacity-100"
              }`}
              dir="ltr"
            >
              {currentPrice} {isRtl ? "ج.م" : "EGP"}
            </span>
            {originalPrice > currentPrice && (
              <span className="text-lg sm:text-xl font-medium text-[#ED1C24] line-through tabular-nums" dir="ltr">
                {originalPrice}
              </span>
            )}
          </div>
        </div>

        <div className="md:col-span-5 flex flex-col space-y-3 sm:space-y-4 pt-1">
          <button
            onClick={handleBuyNow}
            disabled={buyingNow}
            className="w-full bg-[#ED1C24] hover:bg-[#d0161d] active:scale-[0.99] text-white text-base sm:text-lg font-bold py-3.5 px-6 rounded-full transition-all flex items-center justify-center cursor-pointer text-center shadow-xs"
          >
            {buyingNow ? (isRtl ? "جاري..." : "Processing...") : (isRtl ? "اشتري دلوقتي" : "Buy Now")}
          </button>

          <button
            onClick={() => handleAddToCart()}
            disabled={addingToCart}
            className="w-full bg-white border border-[#ED1C24] hover:bg-red-50 active:scale-[0.99] text-[#ED1C24] text-base sm:text-lg font-bold py-3.5 px-6 rounded-full transition-all flex items-center justify-center cursor-pointer text-center"
          >
            {addingToCart ? (isRtl ? "جاري الإضافة..." : "Adding...") : (isRtl ? "ضيف للسلة" : "Add To Basket")}
          </button>
        </div>
      </section>

      {/* 3. DYNAMIC INGREDIENTS CUSTOMIZATION SECTION */}
      {product.ingredients && product.ingredients.length > 0 && (
        <section className="mb-14">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#ED1C24] mb-6 tracking-tight">
            {isRtl ? "خصّصها" : "Customize it"}
          </h2>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 sm:gap-6 mb-8 max-w-4xl pb-4 sm:pb-0 sm:grid sm:grid-cols-3 md:grid-cols-4 scrollbar-none carousel-scroll">
            {product.ingredients.map((ing, idx) => {
              const bgVariant = idx % 2 === 0 ? "bg-[#FFEB3B]" : "bg-[#ED1C24]";
              const textColor = idx % 2 === 0 ? "text-black" : "text-white";
              const arabicName = ing.nameAr && ing.nameAr.trim() ? ing.nameAr.trim() : null;
              const currentQty =
                ingredientQuantities[ing.id] ?? ing.defaultQuantity ?? ing.quantity;
              const isOut = ing.isActive === false || Number(ing.stockQuantity ?? 0) <= 0;

              return (
                <div
                  key={ing.id}
                  className={`shrink-0 w-[200px] sm:w-auto snap-start bg-white border border-gray-200/90 rounded-2xl p-2.5 flex flex-col justify-between shadow-xs transition-all ${
                    isOut ? "opacity-40" : ""
                  }`}
                >
                  <div>
                    <div
                      className={`relative w-full h-40 sm:h-44 rounded-xl flex items-center justify-center overflow-hidden ${bgVariant}`}
                    >
                      <div className="relative w-full h-full p-2 flex items-center justify-center">
                        {ing.imageUrl ? (
                          <Image
                            src={ing.imageUrl}
                            alt={arabicName || ing.name}
                            fill
                            sizes="(max-width: 640px) 200px, 250px"
                            className="object-contain p-2"
                          />
                        ) : (
                          <span className={`text-xl font-extrabold ${textColor} text-center px-2`}>
                            {arabicName || ing.name}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="px-1 text-start mt-2">
                      {arabicName && (
                        <p dir="rtl" className="text-sm font-bold text-[#111111] leading-tight">
                          {arabicName}
                        </p>
                      )}
                      <p
                        dir="ltr"
                        className={`${
                          arabicName
                            ? "text-xs font-medium text-[#6B6B6B] mt-0.5 text-start"
                            : "text-sm font-bold text-[#111111]"
                        } leading-tight`}
                      >
                        {ing.name}
                      </p>
                    </div>
                  </div>

                  <div className="px-1 mt-1">
                    <IngredientSlider
                      compact
                      ingredient={ing}
                      value={currentQty}
                      onChange={handleSliderChange}
                      locale={locale === "ar" ? "ar" : "en"}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Combo Add-on Option */}
          <div className="mt-8 mb-4">
            <h3 className="text-base sm:text-lg font-medium text-[#494949]">{isRtl ? "أضف كومبو (+15 جنيه)" : "Add Combo (+15 EGP)"}</h3>
          </div>

          <div className="w-full max-w-[210px]">
            <div
              onClick={() => setAddedCombo(!addedCombo)}
              className={`bg-white border border-gray-200/90 rounded-2xl p-2.5 flex flex-col justify-between shadow-xs cursor-pointer transition-all hover:shadow-sm ${addedCombo ? "ring-2 ring-[#ED1C24]" : ""
                }`}
            >
              <div className="relative w-full h-56 sm:h-64 rounded-xl flex items-center justify-center overflow-hidden bg-[#2D73C5]">
                <div className="relative w-full h-full p-2 flex items-center justify-center">
                  <Image
                    src="/details/v_cola.svg"
                    alt="V-Cola Can"
                    width={140}
                    height={180}
                    className="object-contain max-h-full max-w-full"
                  />
                </div>
              </div>
              <div className="px-1 text-start mt-2">
                <p className="text-sm font-bold text-[#111111]">
                  {isRtl ? "كانز في-كولا" : "V-Cola Can"}
                </p>
                <p className="text-xs text-gray-500 font-medium" dir="ltr">
                  330 ml (+15 {dict?.egp ?? (isRtl ? "جنيه" : "EGP")})
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. RECIPE SECTION */}
      <section className="mb-14">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#ED1C24] mb-6 tracking-tight">
          {dict?.recipeSteps ?? (isRtl ? "خطوات الطبخ" : "Recipe Guide")}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {isPlayingVideo && isValidVideoId ? (
            <div
              className={`md:col-span-5 relative rounded-3xl overflow-hidden shadow-xs mx-auto md:mx-0 w-full bg-black border border-gray-100 flex items-center justify-center ${product.recipe?.isShorts
                  ? "aspect-[9/16] max-w-[280px]"
                  : "aspect-video max-w-md"
                }`}
            >
              <iframe
                src={`https://www.youtube.com/embed/${encodeURIComponent(rawVideoId)}?autoplay=1`}
                title="Recipe Video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
          ) : (
            <div className="md:col-span-5 relative rounded-3xl overflow-hidden shadow-xs aspect-[4/5] max-w-sm mx-auto md:mx-0 w-full bg-gray-100 border border-gray-100 flex items-center justify-center">
              <Image
                src={product.recipe?.imageUrl || "/Resepy.png"}
                alt={`${product.name} Recipe Steps`}
                fill
                sizes="(max-width: 768px) 100vw, 400px"
                className="object-cover"
              />
              {isValidVideoId && (
                <button
                  onClick={() => setIsPlayingVideo(true)}
                  className="absolute z-10 w-16 h-16 bg-[#FFEB3B] hover:bg-[#FFEB3B] rounded-full flex items-center justify-center shadow-md cursor-pointer hover:scale-105 transition-transform"
                  aria-label="Play recipe video"
                >
                  <Image src="/details/play.svg" alt="Play Recipe Video" width={40} height={40} />
                </button>
              )}
            </div>
          )}

          <div className="md:col-span-7 flex flex-col space-y-4 ps-0 md:ps-4">
            {(isRtl && product.recipe?.stepsAr && product.recipe.stepsAr.length > 0
              ? product.recipe.stepsAr
              : product.recipe?.steps && product.recipe.steps.length > 0
                ? product.recipe.steps
                : isRtl
                  ? [
                      "افتح البوكس وجهّز المكونات الطازجة وأدوات الطبخ.",
                      "اتبع خطوات تحضير الصوص والبروتين المقاسة.",
                      `سوّي الأكل حسب وقت التحضير (${product.prepTime || 35} دقيقة).`,
                    ]
                  : [
                      "Unbox fresh ingredients and prepare cooking utensils.",
                      "Follow pre-measured sauce & protein prep instructions.",
                      `Bake/cook according to specified prep time (${product.prepTime || 35} mins).`,
                    ]
            ).map((stepText, idx) => (
              <div key={idx} className="flex items-center gap-4">
                <span className="w-10 h-10 rounded-full bg-[#FFEB3B] text-black font-black text-lg flex items-center justify-center shrink-0 shadow-xs">
                  {idx + 1}
                </span>
                <p className="text-sm font-semibold text-gray-800">{stepText}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. RECOMMENDATIONS SECTION */}
      {recommendations.length > 0 && (
        <section className="mb-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#ED1C24] mb-6 tracking-tight">
            {isRtl ? "ممكن يعجبك" : "For you"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recommendations.map((item, index) => {
              const bgVariant = index % 2 === 0 ? "yellow" : "red";
              const badgeBg = index % 2 === 0 ? "red" : "yellow";

              return (
                <div
                  key={item.id}
                  className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col justify-between shadow-xs hover:shadow-md transition-all duration-200"
                >
                  <Link href={`${prefix}/products/${item.slug}`} className="block">
                    <div
                      className={`relative w-full h-44 rounded-xl flex items-center justify-center overflow-hidden mb-3 ${bgVariant === "yellow" ? "bg-[#FFEB3B]" : "bg-[#ED1C24]"
                        }`}
                    >
                      {item.discountBadge && (
                        <div
                          className={`absolute top-3 start-3 px-2.5 py-1 rounded-full text-[11px] font-black z-10 ${badgeBg === "yellow" ? "bg-[#FFEB3B] text-black" : "bg-[#ED1C24] text-white"
                            }`}
                        >
                          {item.discountBadge}
                        </div>
                      )}

                      <div className="relative w-36 h-28 flex items-center justify-center transform hover:scale-105 transition-transform duration-300">
                        <Image
                          src={item.imageUrl || defaultMealImg}
                          alt={item.name}
                          width={140}
                          height={110}
                          className="object-contain max-h-full"
                        />
                      </div>
                    </div>
                  </Link>

                  <div className="px-1 flex-1 flex flex-col justify-between">
                    <div>
                      <Link href={`${routePrefix}/products/${item.slug}`}>
                        <h3 dir="auto" className="text-xl font-bold text-gray-900 leading-tight mb-1 hover:text-[#ED1C24]">
                          {isRtl && item.nameAr ? item.nameAr : item.name}
                        </h3>
                      </Link>
                      <p dir="auto" className="text-xs text-[#494949] font-medium mb-3 line-clamp-2">
                        {(isRtl && (item.shortDescriptionAr || item.descriptionAr)
                          ? item.shortDescriptionAr || item.descriptionAr
                          : item.shortDescription) ||
                          (isRtl ? "بوكس وجبة مصرية أصيلة." : "Authentic Egyptian meal kit.")}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1.5" dir="ltr">
                        <span className="text-sm font-extrabold text-gray-900">
                          {item.discountedPrice} {dict?.egp ?? (isRtl ? "جنيه" : "EGP")}
                        </span>
                        {item.basePrice > item.discountedPrice && (
                          <span className="text-xs font-bold text-[#ED1C24] line-through">
                            {item.basePrice}
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() =>
                          handleAddToCart(item.id, isRtl && item.nameAr ? item.nameAr : item.name)
                        }
                        aria-label={isRtl ? "ضيف للسلة" : "Add to cart"}
                        className="w-7 h-7 rounded-lg bg-[#ED1C24] text-white flex items-center justify-center hover:bg-[#d0161d] active:scale-95 transition-all shadow-xs cursor-pointer"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4 stroke-3"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      <ComingSoonModal
        isOpen={comingSoonOpen}
        onClose={() => setComingSoonOpen(false)}
        locale={locale}
        dict={comingSoonDict}
      />
    </main>
  );
}
