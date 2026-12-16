"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import logo from "@/public/sufraLogoRed.svg";
import {
  LayoutDashboard,
  Package,
  Wheat,
  FolderTree,
  ShoppingCart,
  Wallet,
  IdCard,
  Users,
  Mail,
  Bell,
  Handshake,
  History,
  Settings,
  Search,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  LogOut,
  Languages,
  X,
} from "lucide-react";
import { isAdminRole } from "@/lib/admin/roles";
import { AdminProvider, useAdmin, type AdminUserInfo } from "./_components/AdminProvider";
import { BottomSheet } from "./_components/AdminPrimitives";
import { formatEgp } from "@/lib/admin/format";

function getAdminLoginUrl(reason?: string): string {
  let locale = "en";
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/(?:^|;\s*)NEXT_LOCALE=(en|ar)/);
    if (match) locale = match[1];
  }
  const base = `/${locale}/login?next=${encodeURIComponent("/admin")}`;
  return reason ? `${base}&reason=${encodeURIComponent(reason)}` : base;
}

interface SearchResults {
  products: Array<{ id: string; title: string; subtitle: string; meta: number; isActive: boolean }>;
  orders: Array<{ id: string; title: string; subtitle: string; meta: number; status: string }>;
  ingredients: Array<{ id: string; title: string; subtitle: string }>;
  users: Array<{ id: string; title: string; subtitle: string; role: string }>;
}

function ShellFrame({
  children,
  onSignOut,
}: {
  children: React.ReactNode;
  onSignOut: () => Promise<void>;
}) {
  const pathname = usePathname();
  const { user, locale, t, toggleLocale } = useAdmin();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Global search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResults>({
    products: [],
    orders: [],
    ingredients: [],
    users: [],
  });
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/v1/admin/search?q=${encodeURIComponent(q)}`);
        const json = await res.json();
        if (!cancelled && json.success && json.data) {
          setResults(json.data);
        }
      } catch {
        // ignore transient search errors
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const navGroups = [
    {
      id: "catalogue",
      label: t.nav.groups.catalogue,
      items: [
        { label: t.nav.items.products, href: "/admin/products", icon: Package },
        { label: t.nav.items.ingredients, href: "/admin/ingredients", icon: Wheat },
        { label: t.nav.items.categories, href: "/admin/categories", icon: FolderTree },
      ],
    },
    {
      id: "commerce",
      label: t.nav.groups.commerce,
      items: [
        { label: t.nav.items.orders, href: "/admin/orders", icon: ShoppingCart },
        { label: t.nav.items.walletQueue, href: "/admin/payments", icon: Wallet },
        { label: t.nav.items.walletRequests, href: "/admin/wallet", icon: IdCard },
      ],
    },
    {
      id: "growth",
      label: t.nav.groups.growth,
      items: [
        { label: t.nav.items.users, href: "/admin/users", icon: Users },
        { label: t.nav.items.emails, href: "/admin/emails", icon: Mail },
        { label: t.nav.items.pushAlerts, href: "/admin/notifications", icon: Bell },
      ],
    },
    {
      id: "partners",
      label: t.nav.groups.partners,
      items: [
        { label: t.nav.items.partnerships, href: "/admin/partnerships", icon: Handshake },
      ],
    },
    {
      id: "system",
      label: t.nav.groups.system,
      items: [
        { label: t.nav.items.activity, href: "/admin/activity", icon: History },
        { label: t.nav.items.settings, href: "/admin/settings", icon: Settings },
      ],
    },
  ];

  const isRouteActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);

  const hasAnySearchResults =
    results.products.length > 0 ||
    results.orders.length > 0 ||
    results.ingredients.length > 0 ||
    results.users.length > 0;

  const isProduction = process.env.NODE_ENV === "production";
  const roleLabel =
    (t.roles as Record<string, string>)[user.role] || user.role;

  return (
    <div className="min-h-dvh bg-[#FAFAFA] text-[#111111] flex">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-white border-e border-[#E8E8E8] sticky top-0 h-dvh shrink-0 transition-[width] duration-200 ${
          collapsed ? "w-[76px]" : "w-[252px]"
        }`}
      >
        {/* Sidebar Header */}
        <div className="h-16 px-4 border-b border-[#E8E8E8] flex items-center justify-between gap-2 shrink-0">
          <Link
            href="/admin"
            className="flex items-center gap-2.5 min-w-0 overflow-hidden"
          >
            <Image src={logo} alt="Sufra" height={30} className="h-7 w-auto shrink-0" />
            {!collapsed && (
              <span className="bg-[#ED1C24] text-white text-[11px] font-bold px-2 py-0.5 rounded-[6px] uppercase tracking-wider shrink-0">
                {t.brand.title}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? t.brand.expandSidebar : t.brand.collapseSidebar}
            title={collapsed ? t.brand.expandSidebar : t.brand.collapseSidebar}
            className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[#6B6B6B] hover:bg-[#FAFAFA] hover:text-[#111111] transition-colors shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen size={18} strokeWidth={1.75} />
            ) : (
              <PanelLeftClose size={18} strokeWidth={1.75} />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div>
            <Link
              href="/admin"
              title={t.nav.overview}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-semibold transition-colors ${
                isRouteActive("/admin")
                  ? "bg-[#ED1C24]/[0.08] text-[#ED1C24] border-s-[3px] border-[#ED1C24]"
                  : "text-[#111111] hover:bg-[#FAFAFA]"
              } ${collapsed ? "justify-center px-0" : ""}`}
            >
              <LayoutDashboard size={18} strokeWidth={1.75} className="shrink-0" />
              {!collapsed && <span className="truncate">{t.nav.overview}</span>}
            </Link>
          </div>

          {navGroups.map((group) => (
            <div key={group.id} className="space-y-1">
              {!collapsed && (
                <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-[#6B6B6B]">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={item.label}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-colors ${
                        active
                          ? "bg-[#ED1C24]/[0.08] text-[#ED1C24] font-semibold border-s-[3px] border-[#ED1C24]"
                          : "text-[#111111] hover:bg-[#FAFAFA]"
                      } ${collapsed ? "justify-center px-0" : ""}`}
                    >
                      <Icon size={18} strokeWidth={1.75} className="shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer: Admin Identity + Role + Sign out */}
        <div className="p-3 border-t border-[#E8E8E8] space-y-2 shrink-0">
          {!collapsed && (
            <div className="px-2 py-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#111111] truncate">{user.fullName}</p>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#FFEB3B]/45 text-[#111111] border border-[#FFEB3B] shrink-0">
                  {roleLabel}
                </span>
              </div>
              <p className="text-[11px] text-[#6B6B6B] truncate mt-0.5">{user.email}</p>
            </div>
          )}
          <button
            type="button"
            onClick={onSignOut}
            title={t.brand.signOut}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-semibold text-[#6B6B6B] hover:text-[#ED1C24] hover:bg-[#FAFAFA] border border-[#E8E8E8] transition-colors ${
              collapsed ? "justify-center px-0" : ""
            }`}
          >
            <LogOut size={16} strokeWidth={1.75} className="shrink-0" />
            {!collapsed && <span>{t.brand.signOut}</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-[#E8E8E8] sticky top-0 z-40 px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Mobile menu trigger & compact logo */}
          <div className="flex items-center gap-2 md:hidden shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t.brand.openMenu}
              className="w-11 h-11 rounded-[10px] border border-[#E8E8E8] flex items-center justify-center text-[#111111] hover:bg-[#FAFAFA]"
            >
              <Menu size={20} strokeWidth={1.75} />
            </button>
            <Link href="/admin" className="flex items-center gap-1.5">
              <Image src={logo} alt="Sufra" height={24} className="h-6 w-auto" />
            </Link>
          </div>

          {/* Global Search Input */}
          <div ref={searchBoxRef} className="relative flex-1 max-w-xl">
            <div className="relative flex items-center">
              <Search
                size={16}
                strokeWidth={1.75}
                className="absolute start-3 text-[#6B6B6B] pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  setSearchOpen(true);
                  if (val.trim().length < 2) {
                    setResults({ products: [], orders: [], ingredients: [], users: [] });
                    setSearching(false);
                  }
                }}
                placeholder={t.brand.searchPlaceholder}
                className="w-full h-10 ps-9 pe-8 bg-[#FAFAFA] border border-[#E8E8E8] rounded-[10px] text-sm text-[#111111] placeholder:text-[#6B6B6B] focus:outline-none focus:bg-white focus:border-[#ED1C24]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={t.common.close}
                  className="absolute end-2.5 text-[#6B6B6B] hover:text-[#111111]"
                >
                  <X size={15} strokeWidth={1.75} />
                </button>
              )}
            </div>

            {searchOpen && searchQuery.trim().length >= 2 && (
              <div className="absolute top-12 inset-x-0 bg-white border border-[#E8E8E8] rounded-2xl p-3 z-50 max-h-[70dvh] overflow-y-auto space-y-3">
                {searching ? (
                  <p className="text-xs text-[#6B6B6B] px-2 py-3">{t.brand.searchSearching}</p>
                ) : !hasAnySearchResults ? (
                  <p className="text-xs text-[#6B6B6B] px-2 py-3">{t.brand.searchEmpty}</p>
                ) : (
                  <>
                    {results.products.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase text-[#6B6B6B] px-2 mb-1">
                          {t.brand.searchGroups.products}
                        </p>
                        {results.products.map((p) => (
                          <Link
                            key={p.id}
                            href={`/admin/products/${p.id}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center justify-between px-2.5 py-2 rounded-[10px] hover:bg-[#FAFAFA] text-sm"
                          >
                            <span className="font-semibold text-[#111111] truncate">{p.title}</span>
                            <span className="text-xs text-[#6B6B6B] tabular-nums shrink-0 ms-2">
                              {formatEgp(p.meta, locale)}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {results.orders.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase text-[#6B6B6B] px-2 mb-1">
                          {t.brand.searchGroups.orders}
                        </p>
                        {results.orders.map((o) => (
                          <Link
                            key={o.id}
                            href={`/admin/orders?search=${encodeURIComponent(o.title.replace(/^#/, ""))}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center justify-between px-2.5 py-2 rounded-[10px] hover:bg-[#FAFAFA] text-sm"
                          >
                            <span className="font-semibold text-[#111111] truncate">
                              {o.title} · {o.subtitle}
                            </span>
                            <span className="text-xs text-[#6B6B6B] tabular-nums shrink-0 ms-2">
                              {formatEgp(o.meta, locale)}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {results.ingredients.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase text-[#6B6B6B] px-2 mb-1">
                          {t.brand.searchGroups.ingredients}
                        </p>
                        {results.ingredients.map((i) => (
                          <Link
                            key={i.id}
                            href={`/admin/ingredients?search=${encodeURIComponent(i.title)}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center justify-between px-2.5 py-2 rounded-[10px] hover:bg-[#FAFAFA] text-sm"
                          >
                            <span className="font-semibold text-[#111111] truncate">{i.title}</span>
                            <span className="text-xs text-[#6B6B6B] tabular-nums shrink-0 ms-2">
                              {i.subtitle}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {results.users.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase text-[#6B6B6B] px-2 mb-1">
                          {t.brand.searchGroups.users}
                        </p>
                        {results.users.map((u) => (
                          <Link
                            key={u.id}
                            href={`/admin/users?search=${encodeURIComponent(u.subtitle)}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center justify-between px-2.5 py-2 rounded-[10px] hover:bg-[#FAFAFA] text-sm"
                          >
                            <span className="font-semibold text-[#111111] truncate">{u.title}</span>
                            <span className="text-xs text-[#6B6B6B] truncate ms-2">{u.subtitle}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden lg:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-[#FFEB3B]/40 text-[#111111] border border-[#FFEB3B]">
              {isProduction ? t.brand.envProduction : t.brand.envDevelopment}
            </span>

            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 px-3 h-10 rounded-[10px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold text-[#111111] transition-colors"
            >
              <Languages size={15} strokeWidth={1.75} />
              <span>{t.brand.toggleLanguage}</span>
            </button>

            <Link
              href={`/${locale}/menu`}
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 h-10 rounded-[10px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold text-[#111111] transition-colors"
            >
              <span>{t.brand.viewShop}</span>
              <ExternalLink size={14} strokeWidth={1.75} />
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-[calc(3rem+env(safe-area-inset-bottom))]">
          {children}
        </main>
      </div>

      {/* Mobile Navigation Bottom Sheet */}
      <BottomSheet
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title={`Sufra ${t.brand.title}`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#FAFAFA] border border-[#E8E8E8]">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#111111] truncate">{user.fullName}</p>
              <p className="text-xs text-[#6B6B6B] truncate">{user.email}</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-[#FFEB3B]/45 text-[#111111] border border-[#FFEB3B] shrink-0">
              {roleLabel}
            </span>
          </div>

          <Link
            href="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className={`flex items-center gap-3 px-3.5 py-3 rounded-[10px] text-sm font-semibold min-h-[44px] ${
              isRouteActive("/admin")
                ? "bg-[#ED1C24]/[0.08] text-[#ED1C24] border-s-[3px] border-[#ED1C24]"
                : "text-[#111111] hover:bg-[#FAFAFA]"
            }`}
          >
            <LayoutDashboard size={18} strokeWidth={1.75} />
            <span>{t.nav.overview}</span>
          </Link>

          {navGroups.map((group) => (
            <div key={group.id} className="space-y-1">
              <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#6B6B6B]">
                {group.label}
              </p>
              <div className="grid grid-cols-1 gap-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-3 rounded-[10px] text-sm font-medium min-h-[44px] ${
                        active
                          ? "bg-[#ED1C24]/[0.08] text-[#ED1C24] font-semibold border-s-[3px] border-[#ED1C24]"
                          : "text-[#111111] hover:bg-[#FAFAFA]"
                      }`}
                    >
                      <Icon size={18} strokeWidth={1.75} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="pt-2 border-t border-[#E8E8E8] flex items-center gap-2">
            <Link
              href={`/${locale}/menu`}
              target="_blank"
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-[10px] border border-[#E8E8E8] text-sm font-semibold text-[#111111] min-h-[44px]"
            >
              <span>{t.brand.viewShop}</span>
              <ExternalLink size={16} strokeWidth={1.75} />
            </Link>
            <button
              type="button"
              onClick={onSignOut}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-[10px] bg-[#ED1C24] text-white text-sm font-semibold min-h-[44px]"
            >
              <LogOut size={16} strokeWidth={1.75} />
              <span>{t.brand.signOut}</span>
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AdminUserInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkAdminAuth() {
      try {
        const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
        const json = await res.json();

        if (json.success && json.data && isAdminRole(json.data.role)) {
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

  const handleSignOut = async () => {
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    } catch {
      // ignore network error
    }
    setUser(null);
    router.replace(getAdminLoginUrl());
  };

  // Frontend Inactivity Timeout (30 Minutes)
  useEffect(() => {
    if (!user) return;

    const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
    let timer: ReturnType<typeof setTimeout>;

    const handleLogoutDueToInactivity = async () => {
      try {
        await fetch("/api/v1/auth/logout", { method: "POST" });
      } catch {
        // ignore network error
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
      <div className="min-h-dvh bg-[#FAFAFA] flex items-center justify-center">
        <div className="bg-white border border-[#E8E8E8] rounded-2xl px-8 py-7 flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#ED1C24] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-[#6B6B6B]">Verifying admin session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <AdminProvider user={user}>
      <ShellFrame onSignOut={handleSignOut}>{children}</ShellFrame>
    </AdminProvider>
  );
}
