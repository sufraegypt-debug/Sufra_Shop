"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import defaultMealImg from "@/public/Meal.svg";

interface Product {
  id: string;
  name: string;
  slug: string;
  shortDescription?: string;
  description?: string;
  basePrice: number;
  discountedPrice: number;
  discountBadge?: string;
  imageUrl?: string;
}

export default function MenuSection() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    async function fetchFeaturedProducts() {
      try {
        setLoading(true);
        const res = await fetch("/api/v1/products?featured=true");
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setProducts(json.data.slice(0, 4));
        } else {
          // Fallback to general products if featured list is empty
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
        body: JSON.stringify({
          productId: product.id,
          quantity: 1,
          customizationData: [],
        }),
      });

      const json = await res.json();
      if (json.success) {
        setToastMsg(`Added "${product.name}" to your basket!`);
      } else {
        setToastMsg(json.message || "Failed to add item to basket.");
      }
    } catch (err) {
      setToastMsg("Network error adding to basket.");
    } finally {
      setTimeout(() => setToastMsg(null), 3000);
    }
  };

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-10 font-sans relative">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-24 right-6 z-50 bg-[#ED1C24] text-white px-5 py-3 rounded-xl shadow-lg text-sm font-semibold animate-bounce">
          {toastMsg}
        </div>
      )}

      {/* Header Row */}
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#333333] tracking-tight">
          Our Menu
        </h2>
        <Link
          href="/menu"
          className="bg-[#EC1C24] hover:bg-[#d0161d] text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors duration-200"
        >
          View All
        </Link>
      </div>

      {/* Menu Grid */}
      {loading ? (
        <div className="py-12 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-[#EC1C24] border-t-transparent mb-2"></div>
          <p className="text-gray-500 text-xs font-medium">Loading menu...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="py-12 text-center bg-gray-50 rounded-2xl border border-gray-100">
          <p className="text-[#494949] font-semibold text-sm">No products available at the moment.</p>
        </div>
      ) : (
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 md:pb-0 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-6 scrollbar-none">
          {products.map((item, index) => {
            const bgVariant = index % 2 === 0 ? "yellow" : "red";
            const badgeBg = index % 2 === 0 ? "red" : "yellow";

            return (
              <div
                key={item.id}
                className="shrink-0 w-[260px] md:w-auto snap-start bg-white border border-gray-200 rounded-2xl p-3 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow duration-200 group"
              >
                {/* Food Image Wrapper */}
                <Link href={`/products/${item.slug}`} className="block">
                  <div
                    className={`relative w-full h-44 rounded-xl flex items-center justify-center overflow-hidden mb-4 transition-transform duration-300 ${bgVariant === "yellow" ? "bg-[#FFEF43]" : "bg-[#ED1C24]"
                      }`}
                  >
                    {/* Discount Badge */}
                    <div
                      className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-semibold z-10 ${badgeBg === "yellow"
                        ? "bg-[#FFEF43] text-black"
                        : "bg-[#ED1C24] text-white"
                        }`}
                    >
                      {item.discountBadge || "20%"}
                    </div>

                    <div className="relative w-36 h-28 flex items-center justify-center transform group-hover:scale-105 transition-transform duration-300">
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

                {/* Card Content */}
                <div className="px-1 flex-1 flex flex-col justify-between">
                  <div>
                    <Link href={`/products/${item.slug}`}>
                      <h3 className="text-2xl font-bold text-gray-900 leading-tight mb-1 group-hover:text-[#ED1C24] transition-colors">
                        {item.name}
                      </h3>
                    </Link>
                    <p className="text-xs text-gray-500 font-medium mb-4 line-clamp-2">
                      {item.shortDescription || item.description || "Authentic Egyptian meal kit."}
                    </p>
                  </div>

                  {/* Price & Add to Cart Row */}
                  <div className="flex items-center justify-between pt-2">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-sm font-medium text-black text-xl sm:text-2xl lg:text-[24px]  ">
                        {item.discountedPrice} EGP
                      </span>
                      <span className="text-xs font-bold text-[#EC1C24] line-through">
                        {item.basePrice}
                      </span>
                    </div>

                    {/* Add Button */}
                    <button
                      onClick={(e) => handleAddToCart(e, item)}
                      aria-label={`Add ${item.name} to cart`}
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
      )}
    </section>
  );
}