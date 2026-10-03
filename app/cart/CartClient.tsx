"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import defaultMealImg from "@/public/Meal.svg";

interface CustomizationData {
  id?: string;
  name?: string;
  active?: boolean;
  priceModifier?: number;
}

interface CartItem {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
  customizationData: CustomizationData[];
  subtotal: number;
}

interface CartData {
  cartId: string;
  userId: string | null;
  sessionId: string | null;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
}

export default function CartClient() {
  const [cart, setCart] = useState<CartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fetch real cart data from API
  const fetchCart = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await fetch("/api/v1/cart", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data) {
        setCart(json.data);
      } else {
        setCart(null);
      }
    } catch (err: any) {
      console.error("Failed to load cart:", err);
      setErrorMsg("Network error loading cart. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, []);

  // Update item quantity via API
  const handleUpdateQuantity = async (itemId: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    try {
      setActionLoadingId(itemId);
      const res = await fetch(`/api/v1/cart/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: newQuantity }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setCart(json.data);
        window.dispatchEvent(new CustomEvent("sufra_cart_change", { detail: { count: json.data.itemCount } }));
      } else {
        setErrorMsg(json.message || "Failed to update item quantity.");
      }
    } catch (err) {
      setErrorMsg("Error updating cart item.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Remove item from cart via API
  const handleRemoveItem = async (itemId: string) => {
    try {
      setActionLoadingId(itemId);
      const res = await fetch(`/api/v1/cart/items/${itemId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success && json.data) {
        setCart(json.data);
        window.dispatchEvent(new CustomEvent("sufra_cart_change", { detail: { count: json.data.itemCount } }));
      } else {
        setErrorMsg(json.message || "Failed to remove item.");
      }
    } catch (err) {
      setErrorMsg("Error removing item from cart.");
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16">
      {/* Banner Section */}
      <section className="w-full bg-[#FFEF43] rounded-b-[36px] sm:rounded-b-[48px] relative overflow-hidden flex flex-col items-center justify-center min-h-[160px] sm:min-h-[200px] shadow-xs mb-8 p-6 text-center">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[#ED1C24] tracking-tight mb-2">
          Your Sufra Basket
        </h1>
        <p className="text-xs sm:text-sm text-gray-800 font-semibold max-w-md">
          Fresh, authentic Egyptian meal kits prepared for your kitchen.
        </p>
      </section>

      {/* Global Error Banner */}
      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-[#ED1C24] text-[#ED1C24] text-sm font-bold text-center">
          {errorMsg}
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-[#ED1C24] border-t-transparent mb-4"></div>
          <p className="text-gray-500 font-medium text-sm">Loading your basket...</p>
        </div>
      ) : !cart || !cart.items || cart.items.length === 0 ? (
        /* Empty Cart View */
        <div className="py-16 px-4 text-center bg-gray-50 rounded-3xl border border-gray-100 my-4 max-w-2xl mx-auto">
          <div className="w-20 h-20 bg-yellow-100 text-[#ED1C24] rounded-full flex items-center justify-center mx-auto mb-5 shadow-xs">
            <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </div>
          <h2 className="text-2xl font-extrabold text-gray-900 mb-2">Your Basket is Empty</h2>
          <p className="text-gray-500 text-sm font-medium mb-8 max-w-sm mx-auto">
            Looks like you haven't added any delicious meal kits to your basket yet.
          </p>
          <Link
            href="/menu"
            className="inline-block bg-[#ED1C24] hover:bg-[#d0161d] text-white font-extrabold text-sm px-8 py-3.5 rounded-full shadow-md transition-transform active:scale-95"
          >
            Explore Menu
          </Link>
        </div>
      ) : (
        /* Cart Content Layout */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Cart Items List */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <h2 className="text-xl font-extrabold text-gray-900">
                Cart Items ({cart.itemCount})
              </h2>
              <Link
                href="/menu"
                className="text-xs font-bold text-[#ED1C24] hover:underline"
              >
                + Add More Items
              </Link>
            </div>

            {cart.items.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-gray-200/90 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs hover:shadow-sm transition-shadow"
              >
                {/* Left Product Image & Title */}
                <div className="flex items-center space-x-4">
                  <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-[#FFEF43] flex items-center justify-center shrink-0 overflow-hidden">
                    <Image
                      src={item.imageUrl || defaultMealImg}
                      alt={item.productName}
                      width={80}
                      height={80}
                      className="object-contain max-h-full p-1"
                    />
                  </div>

                  <div className="space-y-1">
                    <Link
                      href={`/products/${item.productSlug}`}
                      className="text-base sm:text-lg font-extrabold text-gray-900 hover:text-[#ED1C24] transition-colors block leading-tight"
                    >
                      {item.productName}
                    </Link>
                    <p className="text-xs font-bold text-gray-500">
                      {item.unitPrice} EGP <span className="font-normal text-gray-400">each</span>
                    </p>

                    {/* Customization Badges */}
                    {Array.isArray(item.customizationData) && item.customizationData.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.customizationData.map((c, idx) => (
                          <span
                            key={idx}
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                              c.active === false
                                ? "bg-red-100 text-red-700 line-through"
                                : "bg-gray-100 text-gray-700"
                            }`}
                          >
                            {c.name || "Option"}
                            {c.priceModifier ? ` (+${c.priceModifier} EGP)` : ""}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Actions: Quantity Controls & Subtotal */}
                <div className="flex items-center justify-between sm:justify-end gap-6 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                  {/* Quantity Selector */}
                  <div className="flex items-center space-x-2 bg-gray-100 rounded-full px-3 py-1">
                    <button
                      onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                      disabled={actionLoadingId === item.id || item.quantity <= 1}
                      aria-label="Decrease quantity"
                      className="w-6 h-6 rounded-full bg-white text-gray-800 font-bold text-xs flex items-center justify-center hover:bg-gray-200 disabled:opacity-40 transition-colors shadow-2xs"
                    >
                      -
                    </button>
                    <span className="text-xs font-black text-gray-900 min-w-[20px] text-center">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                      disabled={actionLoadingId === item.id}
                      aria-label="Increase quantity"
                      className="w-6 h-6 rounded-full bg-white text-gray-800 font-bold text-xs flex items-center justify-center hover:bg-gray-200 disabled:opacity-40 transition-colors shadow-2xs"
                    >
                      +
                    </button>
                  </div>

                  {/* Subtotal & Delete */}
                  <div className="text-right flex items-center space-x-3">
                    <span className="text-base font-extrabold text-gray-900">
                      {item.subtotal} EGP
                    </span>
                    <button
                      onClick={() => handleRemoveItem(item.id)}
                      disabled={actionLoadingId === item.id}
                      aria-label="Remove item"
                      className="text-gray-400 hover:text-[#ED1C24] p-1 transition-colors disabled:opacity-40"
                      title="Remove item"
                    >
                      <svg className="w-5 h-5 fill-current" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Right Column: Order Summary Card */}
          <div className="lg:col-span-4 bg-gray-50 border border-gray-200/90 rounded-3xl p-6 shadow-sm sticky top-24">
            <h2 className="text-xl font-extrabold text-gray-900 mb-6 border-b border-gray-200 pb-3">
              Order Summary
            </h2>

            <div className="space-y-3.5 mb-6 text-sm">
              <div className="flex items-center justify-between text-gray-600">
                <span>Subtotal</span>
                <span className="font-bold text-gray-900">{cart.subtotal} EGP</span>
              </div>
              <div className="flex items-center justify-between text-gray-600">
                <span>Delivery Fee</span>
                <span className="font-bold text-gray-900">{cart.deliveryFee} EGP</span>
              </div>
              <div className="border-t border-gray-200 pt-3 flex items-center justify-between text-base">
                <span className="font-black text-gray-900">Total</span>
                <span className="font-black text-[#ED1C24] text-xl">{cart.total} EGP</span>
              </div>
            </div>

            <button
              onClick={() => alert("Checkout flow is connected to real cart data!")}
              className="w-full bg-[#ED1C24] hover:bg-[#d0161d] active:scale-[0.99] text-white text-base font-extrabold py-3.5 px-6 rounded-full shadow-md transition-all cursor-pointer text-center"
            >
              Proceed to Checkout
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
