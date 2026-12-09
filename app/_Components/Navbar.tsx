"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import logo from "@/public/sufraLogoRed.svg";
import { localizePathname, type Locale } from "@/lib/i18n.shared";
import { trackEvent } from "@/lib/analytics/trackEvent";

interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

interface NavbarProps {
  locale?: Locale;
}

export default function Navbar({ locale = "en" }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isRtl = locale === "ar";

  const [user, setUser] = useState<UserProfile | null>(null);
  const [cartCount, setCartCount] = useState<number>(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // ─── Nav copy ─────────────────────────────────────────────────────────────
  const t = {
    viewMenu: isRtl ? "المنيو" : "View Menu",
    howItWorks: isRtl ? "إزاي بتشتغل" : "How it works",
    login: isRtl ? "تسجيل الدخول" : "Login",
    logout: isRtl ? "تسجيل الخروج" : "Log out",
    adminDashboard: isRtl ? "لوحة التحكم" : "Admin",
    cart: isRtl ? "السلة" : "Cart",
    chooseMealKit: isRtl ? "اختار بوكسك" : "Choose meal kit",
    langLabel: isRtl ? "EN" : "AR",
    langAriaLabel: isRtl ? "Switch to English" : "التبديل للعربية",
  };

  // ─── Language-aware hrefs ─────────────────────────────────────────────────
  const menuHref  = isRtl ? "/ar/menu"         : "/en/menu";
  const howHref   = isRtl ? "/ar/how-it-works" : "/en/how-it-works";
  const cartHref  = isRtl ? "/ar/cart"          : "/en/cart";
  const loginHref = isRtl ? "/ar/login"         : "/en/login";

  // ─── Auth & cart ─────────────────────────────────────────────────────────
  const checkAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/auth/me");
      if (res.ok) {
        const json = await res.json();
        setUser(json.success && json.data ? json.data : null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    }
  }, []);

  const fetchCartCount = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/cart");
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) setCartCount(json.data.itemCount || 0);
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      checkAuth();
      fetchCartCount();
    });

    const handleAuthChange = (event: Event) => {
      const customEvt = event as CustomEvent;
      if (customEvt.detail) setUser(customEvt.detail);
      else checkAuth();
    };

    const handleCartChange = (event: Event) => {
      const customEvt = event as CustomEvent;
      if (customEvt.detail && typeof customEvt.detail.count === "number") {
        setCartCount(customEvt.detail.count);
      } else {
        fetchCartCount();
      }
    };

    window.addEventListener("sufra_auth_change", handleAuthChange);
    window.addEventListener("sufra_cart_change", handleCartChange);
    return () => {
      active = false;
      window.removeEventListener("sufra_auth_change", handleAuthChange);
      window.removeEventListener("sufra_cart_change", handleCartChange);
    };
  }, [checkAuth, fetchCartCount]);

  // Close dropdown on outside click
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
    setCartCount(0);
    setDropdownOpen(false);
    window.dispatchEvent(new CustomEvent("sufra_auth_change", { detail: null }));
    window.dispatchEvent(new CustomEvent("sufra_cart_change", { detail: { count: 0 } }));
    router.push(isRtl ? "/ar" : "/en");
    router.refresh();
  };

  const getInitials = (name: string) => {
    if (!name) return "U";
    const parts = name.trim().split(" ");
    return parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : parts[0][0].toUpperCase();
  };

  // ─── Language toggle ───────────────────────────────────────────────────────
  const handleLanguageToggle = useCallback(() => {
    const targetLocale: Locale = locale === "ar" ? "en" : "ar";
    const newPath = localizePathname(pathname, targetLocale);

    // Persist locale cookie (1 year)
    document.cookie = `NEXT_LOCALE=${targetLocale};path=/;max-age=31536000;SameSite=Lax`;
    trackEvent({
      name: "language_switched",
      params: { from: locale, to: targetLocale, path: pathname },
    });

    // Persist to user profile if logged in
    if (user) {
      fetch("/api/v1/preferences/locale", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: targetLocale }),
      }).catch(() => {/* non-blocking */ });
    }

    router.push(newPath);
  }, [locale, pathname, router, user]);

  return (
    <header className="w-full bg-white/95 backdrop-blur-md fixed top-0 inset-x-0 z-50 border-b border-gray-100 transition-all pt-[env(safe-area-inset-top)]">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 ps-[max(1rem,env(safe-area-inset-left))] pe-[max(1rem,env(safe-area-inset-right))] h-20 flex items-center justify-between">

        {/* ── Logo + Nav Links ─────────────────────────────────────────── */}
        <div className="flex items-center gap-x-10">
          {/* Logo — never mirrored */}
          <Link href={isRtl ? "/ar" : "/en"} className="flex items-center">
            <Image height={60} src={logo} alt="Sufra Logo" />
          </Link>

          {/* Desktop Nav Links */}
          <div className="hidden md:flex items-center gap-x-8">
            <Link
              href={menuHref}
              className="text-[#333333] hover:text-black text-[15px] font-medium transition-colors"
            >
              {t.viewMenu}
            </Link>
            <Link
              href={howHref}
              className="text-[#333333] hover:text-black text-[15px] font-medium transition-colors"
            >
              {t.howItWorks}
            </Link>
          </div>
        </div>

        {/* ── Right Side: Lang Toggle + Cart + Avatar + CTA + Hamburger ── */}
        <div className="flex items-center gap-x-4 sm:gap-x-5">

          {/* Language Toggle — always visible, outside hamburger */}
          <button
            id="lang-toggle-btn"
            onClick={handleLanguageToggle}
            aria-label={t.langAriaLabel}
            title={t.langAriaLabel}
            className="flex items-center gap-1 text-[#333333] hover:text-[#E52829] text-[14px] font-semibold transition-colors p-1 focus:outline-none"
          >
            {/* Globe icon */}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <span>{t.langLabel}</span>
          </button>

          {/* Cart Icon */}
          <Link
            href={cartHref}
            aria-label={t.cart}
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
              <span
                className={`absolute -top-1 bg-[#EC1C24] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full min-w-[18px] h-[18px] flex items-center justify-center border-2 border-white leading-none shadow-xs ${isRtl ? "-left-2" : "-right-2"
                  }`}
              >
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>

          {/* User Avatar Dropdown / Login Link */}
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
                <div
                  className={`absolute mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150 ${isRtl ? "left-0" : "right-0"
                    }`}
                >
                  <div className="px-4 py-2 border-b border-gray-100">
                    <p className="text-sm font-bold text-gray-900 truncate">{user.fullName}</p>
                    <p className="text-xs text-gray-500 truncate">{user.email}</p>
                  </div>
                  {user.role === "ADMIN" && (
                    <Link
                      href="/admin"
                      onClick={() => setDropdownOpen(false)}
                      className="w-full px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50 hover:text-[#E52829] transition-colors flex items-center gap-2 text-start border-b border-gray-100"
                    >
                      <span>{t.adminDashboard}</span>
                    </Link>
                  )}
                  <button
                    onClick={handleLogout}
                    className={`w-full px-4 py-2 text-sm font-medium text-[#E52829] hover:bg-red-50 transition-colors flex items-center gap-2 cursor-pointer text-start`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1m0-10V5" />
                    </svg>
                    <span>{t.logout}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link href={loginHref} className="text-[#333333] hover:text-black text-[15px] font-medium transition-colors">
              {t.login}
            </Link>
          )}

          {/* CTA Button — desktop only */}
          <Link
            href={menuHref}
            className="hidden md:inline-flex items-center justify-center border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white transition-all rounded-full px-6 py-2.5 text-[15px] font-medium"
          >
            {t.chooseMealKit}
          </Link>

          {/* Hamburger toggle — mobile only */}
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

      {/* ── Mobile Drawer ──────────────────────────────────────────────────── */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-gray-100 px-6 py-4 flex flex-col space-y-3 shadow-md z-40 animate-in fade-in slide-in-from-top-2 duration-150">
          <Link
            href={menuHref}
            onClick={() => setMobileMenuOpen(false)}
            className="text-[#333333] hover:text-[#E52829] text-base font-semibold py-1 transition-colors"
          >
            {t.viewMenu}
          </Link>
          <Link
            href={howHref}
            onClick={() => setMobileMenuOpen(false)}
            className="text-[#333333] hover:text-[#E52829] text-base font-semibold py-1 transition-colors"
          >
            {t.howItWorks}
          </Link>
          <Link
            href={cartHref}
            onClick={() => setMobileMenuOpen(false)}
            className="text-[#333333] hover:text-[#E52829] text-base font-semibold py-1 flex items-center justify-between transition-colors"
          >
            <span>{t.cart}</span>
            {cartCount > 0 && (
              <span className="text-xs bg-[#E52829] text-white px-2 py-0.5 rounded-full font-bold">
                {cartCount}
              </span>
            )}
          </Link>
          <div className="pt-2">
            <Link
              href={menuHref}
              onClick={() => setMobileMenuOpen(false)}
              className="w-full inline-flex items-center justify-center border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white transition-all rounded-full px-6 py-2.5 text-sm font-medium text-center"
            >
              {t.chooseMealKit}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}