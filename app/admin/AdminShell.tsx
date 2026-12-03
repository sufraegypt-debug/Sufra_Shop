"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import logo from "@/public/sufraLogoRed.svg";

interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

function getAdminLoginUrl(reason?: string): string {
  let locale = "en";
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/(?:^|;\s*)NEXT_LOCALE=(en|ar)/);
    if (match) locale = match[1];
  }
  const base = `/${locale}/login?next=${encodeURIComponent("/admin")}`;
  return reason ? `${base}&reason=${encodeURIComponent(reason)}` : base;
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkAdminAuth() {
      try {
        const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
        const json = await res.json();

        if (json.success && json.data && json.data.role === "ADMIN") {
          setUser(json.data);
        } else {
          setUser(null);
          router.replace(getAdminLoginUrl());
        }
      } catch {
        setUser(null);
        router.replace(getAdminLoginUrl());
      } finally {
        setLoading(false);
      }
    }

    checkAdminAuth();
  }, [pathname, router]);

  // Frontend Inactivity Timeout (30 Minutes)
  useEffect(() => {
    if (!user) return;

    const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
    let timer: ReturnType<typeof setTimeout>;

    const handleLogoutDueToInactivity = async () => {
      try {
        await fetch("/api/v1/auth/logout", { method: "POST" });
      } catch {
        // ignore network error on logout call
      }
      setUser(null);
      router.replace(getAdminLoginUrl("inactivity"));
    };

    const resetInactivityTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(handleLogoutDueToInactivity, INACTIVITY_LIMIT_MS);
    };

    resetInactivityTimer();

    const activityEvents = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];
    activityEvents.forEach((event) => {
      window.addEventListener(event, resetInactivityTimer);
    });

    return () => {
      clearTimeout(timer);
      activityEvents.forEach((event) => {
        window.removeEventListener(event, resetInactivityTimer);
      });
    };
  }, [user, router]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-gray-50 flex items-center justify-center font-sans">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-[#E52829] border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-600 font-medium">Verifying Admin Privileges...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const navLinks = [
    { label: "Overview", href: "/admin", icon: "📊" },
    { label: "Products", href: "/admin/products", icon: "📦" },
    { label: "Ingredients", href: "/admin/ingredients", icon: "🥗" },
    { label: "Orders", href: "/admin/orders", icon: "🛒" },
    { label: "E-Wallet Queue", href: "/admin/payments", icon: "💳" },
    { label: "Partnerships", href: "/admin/partnerships", icon: "🤝" },
    { label: "Emails", href: "/admin/emails", icon: "✉️" },
    { label: "Push Alerts", href: "/admin/notifications", icon: "🔔" },
  ];

  return (
    <div className="min-h-dvh bg-gray-50 flex flex-col font-sans">
      {/* Top Admin Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <Link href="/admin" className="flex items-center space-x-2">
              <Image height={40} src={logo} alt="Sufra Admin" className="h-9 w-auto" />
              <span className="bg-[#E52829] text-white text-xs font-bold px-2 py-0.5 rounded tracking-wide uppercase">
                Admin Portal
              </span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex space-x-1">
              {navLinks.map((link) => {
                const isActive =
                  pathname === link.href ||
                  (link.href !== "/admin" && pathname.startsWith(link.href));
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center space-x-1.5 ${
                      isActive
                        ? "bg-red-50 text-[#E52829]"
                        : "text-gray-700 hover:bg-gray-100 hover:text-black"
                    }`}
                  >
                    <span>{link.icon}</span>
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center space-x-4">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-semibold text-gray-900">{user.fullName}</p>
              <p className="text-xs text-gray-500">{user.email}</p>
            </div>
            <Link
              href="/en/menu"
              target="_blank"
              className="text-xs text-gray-500 hover:text-gray-900 border border-gray-300 rounded px-2.5 py-1.5 transition-colors hidden sm:inline-block"
            >
              View Shop ↗
            </Link>
          </div>
        </div>

        {/* Mobile Navigation bar */}
        <div className="md:hidden border-t border-gray-100 px-4 py-2 flex overflow-x-auto space-x-2">
          {navLinks.map((link) => {
            const isActive =
              pathname === link.href ||
              (link.href !== "/admin" && pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors flex items-center space-x-1 ${
                  isActive ? "bg-[#E52829] text-white" : "bg-gray-100 text-gray-700"
                }`}
              >
                <span>{link.icon}</span>
                <span>{link.label}</span>
              </Link>
            );
          })}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        {children}
      </main>
    </div>
  );
}
