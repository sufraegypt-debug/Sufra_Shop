"use client";

import React, { useState, useEffect, use } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/app/_Components/Navbar";
import Footer from "@/app/_Components/Footer";

export default function ProductDetailsPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = use(params);
  const slug = resolvedParams?.slug || "bachamel-ready-to-cook";
  const router = useRouter();

  // Dynamic Product Data States
  const [product, setProduct] = useState<any>(null);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [addingToCart, setAddingToCart] = useState<boolean>(false);
  const [buyingNow, setBuyingNow] = useState<boolean>(false);
  const [isPlayingVideo, setIsPlayingVideo] = useState<boolean>(false);

  // Customization selection state
  const [removedMeat, setRemovedMeat] = useState<boolean>(false);
  const [removedPasta, setRemovedPasta] = useState<boolean>(false);
  const [removedSauce, setRemovedSauce] = useState<boolean>(false);
  const [addedCombo, setAddedCombo] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        // Fetch Product Details
        const res = await fetch(`/api/v1/products/${slug}`);
        const json = await res.json();

        if (json.success && json.data) {
          setProduct(json.data);
        } else {
          setProduct(getFallbackProduct());
        }

        // Fetch Product Recommendations ("For you" section)
        const recRes = await fetch("/api/v1/products?featured=true");
        const recJson = await recRes.json();
        if (recJson.success && Array.isArray(recJson.data)) {
          setRecommendations(recJson.data.slice(0, 4));
        }
      } catch (err) {
        setProduct(getFallbackProduct());
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [slug]);

  function getFallbackProduct() {
    return {
      id: "bachamel-ready-to-cook",
      name: "Bachamel",
      slug: "bachamel-ready-to-cook",
      shortDescription: "Lorem ipsum dolor sit amet consectetur adipiscing elit Ut et.",
      description: "Prepare authentic Egyptian Penne Béchamel in your kitchen in 35 minutes.",
      basePrice: 212,
      discountedPrice: 125,
      discountBadge: "20%",
      imageUrl: "/Meal.svg",
      recipe: {
        imageUrl: "/Resepy.png",
        videoProvider: "YOUTUBE",
        videoId: "dQw4w9WgXcQ",
      },
    };
  }

  // Authoritative dynamic price calculations
  const basePrice = product ? product.discountedPrice || 125 : 125;
  const originalPrice = product ? product.basePrice || 212 : 212;
  const comboAddonPrice = addedCombo ? 15 : 0;
  const currentPrice = basePrice + comboAddonPrice;

  // Recipe Video Sanitation & Safe Embedding
  const rawVideoId = product?.recipe?.videoId;
  const videoProvider = product?.recipe?.videoProvider || "YOUTUBE";
  const isValidVideoId =
    videoProvider === "YOUTUBE" &&
    rawVideoId &&
    typeof rawVideoId === "string" &&
    /^[a-zA-Z0-9_-]+$/.test(rawVideoId);

  // Add to Cart handler via backend API
  async function handleAddToCart(productIdToAdd?: string) {
    setAddingToCart(true);
    setFeedbackMsg(null);

    const targetId = productIdToAdd || product?.id || "bachamel-ready-to-cook";

    const customizationData = [
      { id: "opt-meat", name: "Meat 125 G", active: !removedMeat },
      { id: "opt-pasta", name: "Penne Pasta", active: !removedPasta },
      { id: "opt-sauce", name: "Béchamel Sauce", active: !removedSauce },
      ...(addedCombo ? [{ id: "opt-vcola", name: "V-Cola Can (330ml)", priceModifier: 15 }] : []),
    ];

    try {
      const res = await fetch("/api/v1/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: targetId,
          quantity: 1,
          customizationData,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setFeedbackMsg("Added to cart successfully!");
        setTimeout(() => setFeedbackMsg(null), 3000);
      } else {
        setFeedbackMsg(json.message || "Failed to add item to cart.");
      }
    } catch (e) {
      setFeedbackMsg("Network error adding to cart.");
    } finally {
      setAddingToCart(false);
    }
  }

  // Buy Now handler
  async function handleBuyNow() {
    setBuyingNow(true);
    await handleAddToCart();
    setBuyingNow(false);
    router.push("/cart");
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-white">
        <Navbar />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-20 text-center font-sans">
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-[#ED1C24] border-t-transparent mb-4"></div>
          <p className="text-[#494949] font-medium">Loading Sufra Meal Kit...</p>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white font-sans">
      {/* 1. HEADER / NAVBAR (Imported as-is) */}


      {/* MAIN CONTENT WRAPPER */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-12">
        {/* Feedback Alert Toast */}
        {feedbackMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-[#ED1C24] text-[#ED1C24] text-xs font-bold text-center">
            {feedbackMsg}
          </div>
        )}

        {/* ================================================= */}
        {/* 1. HERO SECTION (YELLOW PRODUCT MEDIA CONTAINER) */}
        {/* ================================================= */}
        <section className="w-full bg-[#FFEF43] rounded-b-[40px] border-t-0 pt-8 pb-6 px-6 sm:px-12 relative flex flex-col items-center justify-between mb-8 overflow-hidden min-h-[360px] sm:min-h-[440px]">
          {/* Large Product Dish Image */}
          <div className="relative w-full max-w-2xl h-64 sm:h-80 md:h-[380px] flex items-center justify-center my-auto transform hover:scale-102 transition-transform duration-300">
            <Image
              src={product?.imageUrl || "/Meal.svg"}
              alt={product?.name || "Bachamel"}
              width={500}
              height={380}
              priority
              className="object-contain max-h-full max-w-full drop-shadow-xs scale-110 sm:scale-125"
            />
          </div>

          {/* Carousel Pagination Dots */}
          <div className="flex items-center space-x-2 mt-4 mb-1 z-10">
            <button
              onClick={() => setActiveImageIndex(0)}
              className={`rounded-full transition-all ${activeImageIndex === 0 ? "bg-[#333333] w-2 h-2" : "bg-[#333333]/40 w-1.5 h-1.5 hover:bg-[#333333]/70"
                }`}
              aria-label="Image 1"
            />
            <button
              onClick={() => setActiveImageIndex(1)}
              className={`rounded-full transition-all ${activeImageIndex === 1 ? "bg-[#333333] w-2 h-2" : "bg-[#333333]/40 w-1.5 h-1.5 hover:bg-[#333333]/70"
                }`}
              aria-label="Image 2"
            />
            <button
              onClick={() => setActiveImageIndex(2)}
              className={`rounded-full transition-all ${activeImageIndex === 2 ? "bg-[#333333] w-2 h-2" : "bg-[#333333]/40 w-1.5 h-1.5 hover:bg-[#333333]/70"
                }`}
              aria-label="Image 3"
            />
          </div>
        </section>

        {/* ================================================= */}
        {/* 2. PRODUCT INFORMATION & ACTION BUTTONS ROW */}
        {/* ================================================= */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start mb-12">
          {/* Left Side: Title, Description, Price */}
          <div className="md:col-span-7">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#ED1C24] tracking-tight mb-2">
              {product?.name || "Bachamel"}
            </h1>
            <p className="text-[#494949] text-base sm:text-lg font-normal leading-relaxed mb-4 max-w-lg">
              {product?.shortDescription || "Lorem ipsum dolor sit amet consectetur adipiscing elit Ut et."}
            </p>

            {/* Pricing Row */}
            <div className="flex items-baseline space-x-3">
              <span className="text-2xl sm:text-3xl font-black text-[#111111] tracking-tight">
                {currentPrice} EGP
              </span>
              <span className="text-lg sm:text-xl font-bold text-[#ED1C24] line-through">
                {originalPrice}
              </span>
            </div>
          </div>

          {/* Right Side: Action Buttons */}
          <div className="md:col-span-5 flex flex-col space-y-3 sm:space-y-4 pt-1">
            {/* BUY NOW BUTTON */}
            <button
              onClick={handleBuyNow}
              disabled={buyingNow}
              className="w-full bg-[#ED1C24] hover:bg-[#d0161d] active:scale-[0.99] text-white text-base sm:text-lg font-bold py-3.5 px-6 rounded-full transition-all flex items-center justify-center cursor-pointer text-center shadow-xs"
            >
              {buyingNow ? "Processing..." : "Buy Now"}
            </button>

            {/* ADD TO CART BUTTON */}
            <button
              onClick={() => handleAddToCart()}
              disabled={addingToCart}
              className="w-full bg-white border border-[#ED1C24] hover:bg-red-50 active:scale-[0.99] text-[#ED1C24] text-base sm:text-lg font-bold py-3.5 px-6 rounded-full transition-all flex items-center justify-center cursor-pointer text-center"
            >
              {addingToCart ? "Adding..." : "Add To Cart"}
            </button>
          </div>
        </section>

        {/* ================================================= */}
        {/* 3. CUSTOMIZE IT SECTION */}
        {/* ================================================= */}
        <section className="mb-14">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#ED1C24] mb-6 tracking-tight">
            Customize it
          </h2>

          {/* Ingredients Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-6 mb-8 max-w-4xl">
            {/* Card 1: Meat (Yellow Header) */}
            <div
              className={`bg-white border border-gray-200/90 rounded-2xl p-2.5 flex flex-col justify-between shadow-xs transition-all ${removedMeat ? "opacity-40" : ""
                }`}
            >
              <div className="relative w-full h-40 sm:h-44 rounded-xl flex items-center justify-center overflow-hidden bg-[#FFEF43]">
                <button
                  onClick={() => setRemovedMeat(!removedMeat)}
                  className="absolute top-2.5 right-2.5 w-6 h-6 rounded-md bg-white text-[#ED1C24] font-bold flex items-center justify-center text-xs shadow-xs z-10 hover:bg-gray-50 cursor-pointer"
                  title="Remove Meat"
                >
                  ✕
                </button>
                <div className="relative w-full h-full p-2 flex items-center justify-center">
                  <Image
                    src="/details/0c6bfec6-b11b-4de5-bc8b-4ae9ad216a35-Photoroom 2.svg"
                    alt="Meat"
                    width={140}
                    height={120}
                    className="object-contain max-h-full max-w-full"
                  />
                </div>
              </div>
              <div className="px-1 text-left mt-2">
                <p className="text-sm font-bold text-[#111111] leading-tight mb-0.5">Meat</p>
                <p className="text-xs text-[#494949] font-medium">Amount</p>
                <p className="text-xs text-[#494949] font-medium">125 G</p>
              </div>
            </div>

            {/* Card 2: Penne Pasta (Red Header) */}
            <div
              className={`bg-white border border-gray-200/90 rounded-2xl p-2.5 flex flex-col justify-between shadow-xs transition-all ${removedPasta ? "opacity-40" : ""
                }`}
            >
              <div className="relative w-full h-40 sm:h-44 rounded-xl flex items-center justify-center overflow-hidden bg-[#ED1C24]">
                <button
                  onClick={() => setRemovedPasta(!removedPasta)}
                  className="absolute top-2.5 right-2.5 w-6 h-6 rounded-md bg-white text-[#ED1C24] font-bold flex items-center justify-center text-xs shadow-xs z-10 hover:bg-gray-50 cursor-pointer"
                  title="Remove Pasta"
                >
                  ✕
                </button>
                <div className="relative w-full h-full p-2 flex items-center justify-center">
                  <Image
                    src="/details/d0d953a4-5e25-49eb-a0f7-223f7e418bae-Photoroom 2.svg"
                    alt="Pasta"
                    width={140}
                    height={120}
                    className="object-contain max-h-full max-w-full"
                  />
                </div>
              </div>
              <div className="px-1 text-left mt-2">
                <p className="text-sm font-bold text-[#111111] leading-tight mb-0.5">Bachamel Sous</p>
                <p className="text-xs text-[#494949] font-medium">Amount</p>
              </div>
            </div>

            {/* Card 3: Béchamel Sauce (Yellow Header) */}
            <div
              className={`bg-white border border-gray-200/90 rounded-2xl p-2.5 flex flex-col justify-between shadow-xs transition-all ${removedSauce ? "opacity-40" : ""
                }`}
            >
              <div className="relative w-full h-40 sm:h-44 rounded-xl flex items-center justify-center overflow-hidden bg-[#FFEF43]">
                <button
                  onClick={() => setRemovedSauce(!removedSauce)}
                  className="absolute top-2.5 right-2.5 w-6 h-6 rounded-md bg-white text-[#ED1C24] font-bold flex items-center justify-center text-xs shadow-xs z-10 hover:bg-gray-50 cursor-pointer"
                  title="Remove Béchamel Sauce"
                >
                  ✕
                </button>
                <div className="relative w-full h-full p-2 flex items-center justify-center">
                  <Image
                    src="/details/ChatGPT Image Sep 15, 2026, 08_43_59 PM-Photoroom 4.svg"
                    alt="Béchamel Sauce"
                    width={140}
                    height={120}
                    className="object-contain max-h-full max-w-full"
                  />
                </div>
              </div>
              <div className="px-1 text-left mt-2">
                <p className="text-sm font-bold text-[#111111] leading-tight mb-0.5">Bachamel Sous</p>
                <p className="text-xs text-[#494949] font-medium">Amount</p>
              </div>
            </div>
          </div>

          {/* Combo Section Subtitle & Card */}
          <div className="mt-8 mb-4">
            <h3 className="text-base sm:text-lg font-bold text-[#494949]">Combo</h3>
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
            </div>
          </div>
        </section>

        {/* ================================================= */}
        {/* 4. RECIPE SECTION (YOUTUBE EMBEDDED PLAYER) */}
        {/* ================================================= */}
        <section className="mb-14">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#ED1C24] mb-6 tracking-tight">
            Recipe
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Left Column: Recipe Poster / YouTube Iframe Player */}
            {isPlayingVideo && isValidVideoId ? (
              <div className="md:col-span-5 relative rounded-3xl overflow-hidden shadow-xs aspect-video max-w-md mx-auto md:mx-0 w-full bg-black border border-gray-100 flex items-center justify-center">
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
                  src={product?.recipe?.imageUrl || "/Resepy.png"}
                  alt="Sufra Bechamel Recipe Cooking Steps"
                  fill
                  sizes="(max-width: 768px) 100vw, 400px"
                  className="object-cover"
                />
                {isValidVideoId && (
                  <button
                    onClick={() => setIsPlayingVideo(true)}
                    className="absolute z-10 w-14 h-14 bg-[#ED1C24] hover:bg-[#d0161d] rounded-full flex items-center justify-center shadow-md cursor-pointer hover:scale-105 transition-transform"
                    aria-label="Play recipe video"
                  >
                    <Image src="/details/play.svg" alt="Play Recipe Video" width={20} height={20} className="ml-1" />
                  </button>
                )}
              </div>
            )}

            {/* Right Column: Numbered Step Badges */}
            <div className="md:col-span-7 flex flex-col space-y-6 pl-0 md:pl-4">
              {/* Step 1 */}
              <div className="flex items-center space-x-4">
                <span className="w-10 h-10 rounded-full bg-[#FFEF43] text-black font-black text-lg flex items-center justify-center shrink-0 shadow-xs">
                  1
                </span>
              </div>

              {/* Step 2 */}
              <div className="flex items-center space-x-4">
                <span className="w-10 h-10 rounded-full bg-[#FFEF43] text-black font-black text-lg flex items-center justify-center shrink-0 shadow-xs">
                  2
                </span>
              </div>

              {/* Step 3 */}
              <div className="flex items-center space-x-4">
                <span className="w-10 h-10 rounded-full bg-[#FFEF43] text-black font-black text-lg flex items-center justify-center shrink-0 shadow-xs">
                  3
                </span>
              </div>

              {/* Step 4 */}
              <div className="flex items-center space-x-4">
                <span className="w-10 h-10 rounded-full bg-[#FFEF43] text-black font-black text-lg flex items-center justify-center shrink-0 shadow-xs">
                  4
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================= */}
        {/* 5. FOR YOU SECTION (PRODUCT RECOMMENDATIONS) */}
        {/* ================================================= */}
        <section className="mb-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#ED1C24] mb-6 tracking-tight">
            For you
          </h2>

          {/* 4 Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {(recommendations.length > 0
              ? recommendations
              : [
                { id: "1", title: "Bachamel", basePrice: 215, discountedPrice: 125, bgVariant: "yellow", badgeBg: "red" },
                { id: "2", title: "Bachamel", basePrice: 215, discountedPrice: 125, bgVariant: "red", badgeBg: "yellow" },
                { id: "3", title: "Bachamel", basePrice: 215, discountedPrice: 125, bgVariant: "yellow", badgeBg: "red" },
                { id: "4", title: "Bachamel", basePrice: 215, discountedPrice: 125, bgVariant: "red", badgeBg: "yellow" },
              ]
            ).map((item, index) => {
              const bgVariant = index % 2 === 0 ? "yellow" : "red";
              const badgeBg = index % 2 === 0 ? "red" : "yellow";

              return (
                <div
                  key={item.id || index}
                  className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col justify-between shadow-xs hover:shadow-md transition-all duration-200"
                >
                  {/* Product Top Image Box */}
                  <Link href={`/products/${item.slug || "bachamel-ready-to-cook"}`} className="block">
                    <div
                      className={`relative w-full h-44 rounded-xl flex items-center justify-center overflow-hidden mb-3 ${bgVariant === "yellow" ? "bg-[#FFEF43]" : "bg-[#ED1C24]"
                        }`}
                    >
                      {/* 20% Discount Badge */}
                      <div
                        className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-black z-10 ${badgeBg === "yellow" ? "bg-[#FFEF43] text-black" : "bg-[#ED1C24] text-white"
                          }`}
                      >
                        {item.discountBadge || "20%"}
                      </div>

                      {/* Meal Dish Image */}
                      <div className="relative w-36 h-28 flex items-center justify-center transform hover:scale-105 transition-transform duration-300">
                        <Image
                          src={item.imageUrl || "/Meal.svg"}
                          alt={item.name || "Bachamel"}
                          width={140}
                          height={110}
                          className="object-contain max-h-full"
                        />
                      </div>
                    </div>
                  </Link>

                  {/* Content & Actions */}
                  <div className="px-1 flex-1 flex flex-col justify-between">
                    <div>
                      <Link href={`/products/${item.slug || "bachamel-ready-to-cook"}`}>
                        <h3 className="text-xl font-bold text-gray-900 leading-tight mb-1 hover:text-[#ED1C24]">
                          {item.name || "Bachamel"}
                        </h3>
                      </Link>
                      <p className="text-xs text-[#494949] font-medium mb-3 line-clamp-2">
                        {item.shortDescription || "Lorem ipsum dolor sit amet."}
                      </p>
                    </div>

                    {/* Price & Add Button */}
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-sm font-extrabold text-gray-900">
                          {item.discountedPrice || 125} EGP
                        </span>
                        <span className="text-xs font-bold text-[#ED1C24] line-through">
                          {item.basePrice || 212}
                        </span>
                      </div>

                      <button
                        onClick={() => handleAddToCart(item.id)}
                        aria-label="Add to cart"
                        className="w-7 h-7 rounded-lg bg-[#ED1C24] text-[#ffffff] flex items-center justify-center hover:bg-[#d0161d] active:scale-95 transition-all shadow-xs cursor-pointer"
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
      </main>

      {/* FOOTER (Imported as-is) */}
      <Footer />
    </div>
  );
}
