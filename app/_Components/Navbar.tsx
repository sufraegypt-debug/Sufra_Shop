"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import logo from "@/public/sufraLogoRed.svg";

interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

export default function Navbar() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [cartCount, setCartCount] = useState<number>(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const checkAuth = async () => {
    try {
      const res = await fetch("/api/v1/auth/me");
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setUser(json.data);
        } else {
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } catch (e) {
      setUser(null);
    }
  };

  const fetchCartCount = async () => {
    try {
      const res = await fetch("/api/v1/cart");
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setCartCount(json.data.itemCount || 0);
        }
      }
    } catch (e) {
      // Ignore
    }
  };

  useEffect(() => {
    checkAuth();
    fetchCartCount();

    // Listen for Auth changes (e.g., Google login, email login, logout)
    const handleAuthChange = (event: Event) => {
      const customEvt = event as CustomEvent;
      if (customEvt.detail) {
        setUser(customEvt.detail);
      } else {
        checkAuth();
      }
    };

    // Listen for Cart count changes (optimistic updates)
    const handleCartChange = (event: Event) => {
      const customEvt = event as CustomEvent;
      if (customEvt.detail && typeof customEvt.detail.count === "number") {
        setCartCount(customEvt.detail.count);
      } else if (customEvt.detail && typeof customEvt.detail.delta === "number") {
        setCartCount((prev) => Math.max(0, prev + customEvt.detail.delta));
      } else {
        fetchCartCount();
      }
    };

    window.addEventListener("sufra_auth_change", handleAuthChange);
    window.addEventListener("sufra_cart_change", handleCartChange);

    return () => {
      window.removeEventListener("sufra_auth_change", handleAuthChange);
      window.removeEventListener("sufra_cart_change", handleCartChange);
    };
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    } catch (e) {
      console.error("Logout failed", e);
    }
    setUser(null);
    setDropdownOpen(false);
    window.dispatchEvent(new CustomEvent("sufra_auth_change", { detail: null }));
    router.push("/");
    router.refresh();
  };

  const getInitials = (name: string) => {
    if (!name) return "U";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0][0].toUpperCase();
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="w-full bg-white/95 backdrop-blur-md fixed top-0 left-0 right-0 z-50 border-b border-gray-100 transition-all">
      <nav className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        {/* Left Side: Logo & Navigation Links */}
        <div className="flex items-center space-x-12">
          {/* Logo Placeholder */}
          <Link href="/" className="flex items-center">
            <Image height={60} src={logo} alt="Sufra Logo" />
          </Link>

          {/* Nav Links */}
          <div className="hidden md:flex items-center space-x-8">
            <Link
              href="/menu"
              className="text-[#333333] hover:text-black text-[15px] font-medium transition-colors"
            >
              View Menu
            </Link>
            <Link
              href="/how-it-works"
              className="text-[#333333] hover:text-black text-[15px] font-medium transition-colors"
            >
              How it works
            </Link>
          </div>
        </div>

        {/* Right Side: Cart, Login/Avatar, CTA Button, and Mobile Hamburger */}
        <div className="flex items-center space-x-4 sm:space-x-6">
          {/* Cart Icon Button with Red Badge Counter */}
          <Link
            href="/cart"
            aria-label="Shopping Cart"
            className="relative text-[#333333] hover:text-black transition-colors p-1 flex items-center justify-center"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="8" cy="21" r="1" />
              <circle cx="19" cy="21" r="1" />
              <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
            </svg>

            {cartCount > 0 && (
              <span className="absolute -top-1 -right-2 bg-[#EC1C24] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full min-w-[18px] h-[18px] flex items-center justify-center border-2 border-white leading-none shadow-xs">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>

          {/* Conditional Login Link / User Avatar Dropdown (Stays OUTSIDE hamburger menu) */}
          {user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="w-9 h-9 rounded-full bg-[#E52829] text-white font-bold text-sm flex items-center justify-center cursor-pointer shadow-xs hover:opacity-90 transition-all border-2 border-white focus:outline-none"
                aria-label="User account menu"
                title={user.fullName}
              >
                {getInitials(user.fullName)}
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-2 border-b border-gray-100">
                    <p className="text-sm font-bold text-gray-900 truncate">{user.fullName}</p>
                    <p className="text-xs text-gray-500 truncate">{user.email}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-sm font-medium text-[#E52829] hover:bg-red-50 transition-colors flex items-center space-x-2 cursor-pointer"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1m0-10V5"
                      />
                    </svg>
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="text-[#333333] hover:text-black text-[15px] font-medium transition-colors"
            >
              Login
            </Link>
          )}

          {/* CTA Button */}
          <Link
            href="/menu"
            className="hidden md:inline-flex items-center justify-center border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white transition-all rounded-full px-6 py-2.5 text-[15px] font-medium"
          >
            Choose meal kit
          </Link>

          {/* Mobile Hamburger Toggle Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle mobile menu"
            className="md:hidden text-[#333333] hover:text-black p-1 cursor-pointer focus:outline-none"
          >
            {mobileMenuOpen ? (
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {/* Collapsed Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-gray-100 px-6 py-4 flex flex-col space-y-3 shadow-md z-40 animate-in fade-in slide-in-from-top-2 duration-150">
          <Link
            href="/menu"
            onClick={() => setMobileMenuOpen(false)}
            className="text-[#333333] hover:text-[#E52829] text-base font-semibold py-1 transition-colors"
          >
            View Menu
          </Link>
          <Link
            href="/how-it-works"
            onClick={() => setMobileMenuOpen(false)}
            className="text-[#333333] hover:text-[#E52829] text-base font-semibold py-1 transition-colors"
          >
            How it works
          </Link>
          <Link
            href="/cart"
            onClick={() => setMobileMenuOpen(false)}
            className="text-[#333333] hover:text-[#E52829] text-base font-semibold py-1 flex items-center justify-between transition-colors"
          >
            <span>Cart</span>
            <span className="text-xs bg-[#E52829] text-white px-2 py-0.5 rounded-full font-bold">Cart</span>
          </Link>
          <div className="pt-2">
            <Link
              href="/menu"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full inline-flex items-center justify-center border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white transition-all rounded-full px-6 py-2.5 text-sm font-medium text-center"
            >
              Choose meal kit
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}