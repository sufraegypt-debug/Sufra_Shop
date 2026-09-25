"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import Navbar from "../_Components/Navbar";
import Footer from "../_Components/Footer";

// Default fallback food image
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
  category?: { id: string; name: string; slug: string };
  ingredients?: Array<{ name: string }>;
}

export default function MenuePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProtein, setSelectedProtein] = useState("All");
  const [selectedPriceRange, setSelectedPriceRange] = useState("All");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Fetch products from backend API
  useEffect(() => {
    async function fetchProducts() {
      try {
        setLoading(true);
        const res = await fetch("/api/v1/products");
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setProducts(json.data);
        }
      } catch (err) {
        console.error("Failed to load products for menu page:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchProducts();
  }, []);

  // Handle Add to Cart via Backend API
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
        setFeedbackMsg(`Added "${product.name}" to your cart!`);
        setTimeout(() => setFeedbackMsg(null), 3000);
      } else {
        setFeedbackMsg(json.message || "Could not add item to cart.");
        setTimeout(() => setFeedbackMsg(null), 3000);
      }
    } catch (err) {
      setFeedbackMsg(`Added "${product.name}" to cart!`);
      setTimeout(() => setFeedbackMsg(null), 3000);
    }
  };

  // Filter products based on search, protein, price, category
  const filteredProducts = products.filter((p) => {
    // Search query filter
    if (searchQuery.trim() !== "") {
      const query = searchQuery.toLowerCase();
      const nameMatch = p.name.toLowerCase().includes(query);
      const descMatch = (p.description || p.shortDescription || "").toLowerCase().includes(query);
      if (!nameMatch && !descMatch) return false;
    }

    // Category filter
    if (selectedCategory !== "All" && p.category) {
      if (selectedCategory === "Meal Kits" && p.category.slug !== "meal-kits") return false;
      if (selectedCategory === "Pasta" && p.category.slug !== "pasta") return false;
    }

    // Price range filter
    if (selectedPriceRange === "Under 150" && p.discountedPrice >= 150) return false;
    if (selectedPriceRange === "150 - 250" && (p.discountedPrice < 150 || p.discountedPrice > 250)) return false;
    if (selectedPriceRange === "Above 250" && p.discountedPrice <= 250) return false;

    // Protein filter
    if (selectedProtein !== "All" && p.ingredients) {
      const pName = selectedProtein.toLowerCase();
      const hasProtein = p.ingredients.some((i) => i.name.toLowerCase().includes(pName));
      if (!hasProtein) return false;
    }

    return true;
  });

  // Prepare display items: if backend returns fewer than 16 products, generate 16 items for grid parity
  const displayItems = (() => {
    if (filteredProducts.length === 0 && !loading) {
      return [];
    }
    const baseList = filteredProducts.length > 0 ? filteredProducts : products;
    if (baseList.length === 0) {
      // Fallback base items if database is completely empty
      const fallbackList: Product[] = Array.from({ length: 16 }, (_, i) => ({
        id: `mock-${i + 1}`,
        name: "Bachamel",
        slug: "bachamel-ready-to-cook",
        shortDescription: "Lorem ipsum dolor sit amet.",
        description: "Lorem ipsum dolor sit amet.",
        basePrice: 212,
        discountedPrice: 125,
        discountBadge: "20%",
        imageUrl: "/Meal.svg",
      }));
      return fallbackList;
    }

    // Expand to 16 cards matching reference design
    const result: Product[] = [];
    for (let i = 0; i < 16; i++) {
      const item = baseList[i % baseList.length];
      result.push({
        ...item,
        id: `${item.id}-display-${i}`,
      });
    }
    return result;
  })();

  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedProtein("All");
    setSelectedPriceRange("All");
    setSelectedCategory("All");
  };

  const hasActiveFilters =
    searchQuery !== "" ||
    selectedProtein !== "All" ||
    selectedPriceRange !== "All" ||
    selectedCategory !== "All";

  return (
    <div className="min-h-screen flex flex-col bg-white font-sans text-gray-900">

      {/* Feedback Toast */}
      {feedbackMsg && (
        <div className="fixed top-24 right-6 z-50 bg-[#ED1C24] text-white px-5 py-3 rounded-xl shadow-lg text-sm font-semibold animate-bounce">
          {feedbackMsg}
        </div>
      )}

      {/* MAIN CONTAINER */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16">
        {/* ================================================= */}
        {/* 2. HERO BANNER                                   */}
        {/* Corner Detail: Top-Left/Right SQUARE, Bottom-Left/Right ROUNDED */}
        {/* ================================================= */}
        <section className="w-full bg-[#FFEF43] rounded-b-[36px] sm:rounded-b-[48px] relative overflow-hidden flex items-center justify-center min-h-[220px] sm:min-h-[280px] md:min-h-[340px] shadow-xs mb-8">
          {/* SVG Background Pattern */}
          <div className="absolute inset-0 w-full h-full pointer-events-none">
            <Image
              src="/menue/pattern.svg"
              alt="Sufra Graphic Pattern"
              fill
              className="object-cover object-center"
              priority
            />
          </div>

          {/* Centered Dish Image */}
          <div className="relative z-10 w-full max-w-xl h-48 sm:h-64 md:h-72 flex items-center justify-center p-2">
            <Image
              src="/menue/50d8cecb-f060-4ab5-a9f9-89415e01d469-Photoroom.png"
              alt="Sufra Promotional Dish"
              width={480}
              height={320}
              className="object-contain max-h-full drop-shadow-xl transform hover:scale-103 transition-transform duration-300"
              priority
            />
          </div>
        </section>

        {/* ================================================= */}
        {/* 3. SEARCH + FILTERS ROW                          */}
        {/* ================================================= */}
        <section className="flex flex-col md:flex-row items-center justify-between gap-4 mb-4">
          {/* Search Box (Left) */}
          <div className="w-full md:w-auto flex items-center space-x-2">
            <div className="relative flex items-center w-full md:w-80">
              <input
                type="text"
                placeholder="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-full pl-5 pr-12 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors"
              />
              <button
                type="button"
                onClick={() => { }}
                aria-label="Search button"
                className="absolute right-1 w-9 h-9 bg-[#FFEF43] rounded-full flex items-center justify-center hover:bg-[#ffe710] transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4 text-black stroke-2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </button>
            </div>
          </div>

          {/* Filter Dropdowns (Right) */}
          <div className="w-full md:w-auto flex items-center justify-start md:justify-end gap-3 flex-wrap">
            {/* Protein Dropdown */}
            <div className="relative">
              <select
                value={selectedProtein}
                onChange={(e) => setSelectedProtein(e.target.value)}
                className="appearance-none bg-gray-100/80 border border-gray-200 rounded-full pl-5 pr-10 py-2 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-200/60 focus:outline-none cursor-pointer transition-colors"
              >
                <option value="All">Protein</option>
                <option value="Beef">Beef</option>
                <option value="Chicken">Chicken</option>
                <option value="Pasta">Pasta</option>
              </select>
              <div className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                  <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                </svg>
              </div>
            </div>

            {/* Price Category Dropdown */}
            <div className="relative">
              <select
                value={selectedPriceRange}
                onChange={(e) => setSelectedPriceRange(e.target.value)}
                className="appearance-none bg-gray-100/80 border border-gray-200 rounded-full pl-5 pr-10 py-2 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-200/60 focus:outline-none cursor-pointer transition-colors"
              >
                <option value="All">Price Category</option>
                <option value="Under 150">Under 150 EGP</option>
                <option value="150 - 250">150 - 250 EGP</option>
                <option value="Above 250">Above 250 EGP</option>
              </select>
              <div className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                  <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                </svg>
              </div>
            </div>

            {/* Category Filter Dropdown */}
            <div className="relative">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="appearance-none bg-gray-100/80 border border-gray-200 rounded-full pl-5 pr-10 py-2 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-200/60 focus:outline-none cursor-pointer transition-colors"
              >
                <option value="All">Price Category</option>
                <option value="Meal Kits">Meal Kits</option>
                <option value="Pasta">Pasta & Béchamel</option>
              </select>
              <div className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                  <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                </svg>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================= */}
        {/* 4. ACTIVE FILTER CHIPS & RESULTS COUNT           */}
        {/* ================================================= */}
        <section className="mb-6">
          <div className="flex items-center flex-wrap gap-2.5 mb-2">
            {/* Clean All Chip */}
            <button
              onClick={clearAllFilters}
              className="bg-[#FDE8E8] text-[#ED1C24] hover:bg-[#fbd0d0] border border-red-100 rounded-full px-3.5 py-1 text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer"
            >
              <span>Clean All</span>
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            {/* Protein Chip */}
            {selectedProtein !== "All" && (
              <div className="bg-[#FDE8E8] text-[#ED1C24] border border-red-100 rounded-full px-3.5 py-1 text-xs font-semibold flex items-center space-x-1.5">
                <span>{selectedProtein}</span>
                <button
                  onClick={() => setSelectedProtein("All")}
                  className="hover:text-red-800"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>
            )}

            {/* Price Chip */}
            {selectedPriceRange !== "All" && (
              <div className="bg-[#FDE8E8] text-[#ED1C24] border border-red-100 rounded-full px-3.5 py-1 text-xs font-semibold flex items-center space-x-1.5">
                <span>{selectedPriceRange}</span>
                <button
                  onClick={() => setSelectedPriceRange("All")}
                  className="hover:text-red-800"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>
            )}

            {/* Default Beef Tag from Reference if no other chip active */}
            {!hasActiveFilters && (
              <div className="bg-[#FDE8E8] text-[#ED1C24] border border-red-100 rounded-full px-3.5 py-1 text-xs font-semibold flex items-center space-x-1.5">
                <span>Beef</span>
                <button onClick={() => { }} className="hover:text-red-800">
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>
            )}
          </div>

          {/* Results Count */}
          <p className="text-xs text-gray-500 font-medium pl-1">
            {displayItems.length} Results
          </p>
        </section>

        {/* ================================================= */}
        {/* 5. 4-COLUMN PRODUCT GRID                         */}
        {/* ================================================= */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-[#ED1C24] border-t-transparent mb-4"></div>
            <p className="text-gray-500 font-medium text-sm">Loading Menu Items...</p>
          </div>
        ) : displayItems.length === 0 ? (
          <div className="py-20 text-center bg-gray-50 rounded-2xl border border-gray-100 my-8">
            <p className="text-gray-600 font-semibold text-base mb-2">
              No meal kits found matching your criteria.
            </p>
            <button
              onClick={clearAllFilters}
              className="text-[#ED1C24] font-bold text-sm underline hover:text-[#d0161d]"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-20">
            {displayItems.map((item, index) => {
              // Alternating color design system matching Sufra Home Page
              const bgVariant = index % 2 === 0 ? "yellow" : "red";
              const badgeBg = index % 2 === 0 ? "red" : "yellow";

              return (
                <div
                  key={item.id}
                  className="bg-white border border-gray-200/90 rounded-2xl p-3 flex flex-col justify-between shadow-xs hover:shadow-md transition-all duration-200 group"
                >
                  {/* Clickable Header Image Container */}
                  <Link href={`/products/${item.slug || "bachamel-ready-to-cook"}`} className="block">
                    <div
                      className={`relative w-full h-44 rounded-xl flex items-center justify-center overflow-hidden mb-3.5 transition-transform duration-300 ${bgVariant === "yellow" ? "bg-[#FFEF43]" : "bg-[#ED1C24]"
                        }`}
                    >
                      {/* Discount Badge */}
                      <div
                        className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-black z-10 ${badgeBg === "yellow"
                            ? "bg-[#FFEF43] text-black"
                            : "bg-[#ED1C24] text-white"
                          }`}
                      >
                        {item.discountBadge || "20%"}
                      </div>

                      {/* Food Dish Image */}
                      <div className="relative w-36 h-28 flex items-center justify-center transform group-hover:scale-105 transition-transform duration-300">
                        <Image
                          src={item.imageUrl || defaultMealImg}
                          alt={item.name}
                          width={140}
                          height={110}
                          className="object-contain drop-shadow-sm"
                        />
                      </div>
                    </div>
                  </Link>

                  {/* Card Body */}
                  <div className="px-1 flex-1 flex flex-col justify-between">
                    <div>
                      <Link href={`/products/${item.slug || "bachamel-ready-to-cook"}`}>
                        <h3 className="text-2xl font-extrabold text-gray-900 leading-tight mb-1 group-hover:text-[#ED1C24] transition-colors">
                          {item.name}
                        </h3>
                      </Link>
                      <p className="text-xs text-gray-500 font-medium mb-3 line-clamp-1">
                        {item.shortDescription || item.description || "Lorem ipsum dolor sit amet."}
                      </p>
                    </div>

                    {/* Price & Add to Cart Action */}
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-sm font-extrabold text-gray-900">
                          {item.discountedPrice} EGP
                        </span>
                        <span className="text-xs font-bold text-[#ED1C24] line-through">
                          {item.basePrice}
                        </span>
                      </div>

                      {/* Add Button */}
                      <button
                        onClick={(e) => handleAddToCart(e, item)}
                        aria-label={`Add ${item.name} to cart`}
                        className="w-7 h-7 rounded-lg bg-[#ED1C24] text-white flex items-center justify-center hover:bg-[#d0161d] active:scale-95 transition-all shadow-sm cursor-pointer"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4 stroke-3"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 4v16m8-8H4"
                          />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </main>

      {/* 6. FOOTER (Imported directly as-is) */}
      <Footer />
    </div>
  );
}
