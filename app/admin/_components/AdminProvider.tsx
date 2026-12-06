"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { AdminLocale } from "@/lib/admin/format";
import { getAdminDictionary, type AdminDictionary } from "@/lib/admin/i18n";
import { X, AlertCircle, Check } from "lucide-react";

export interface AdminUserInfo {
  id: string;
  fullName: string;
  email: string;
  role: string;
  locale?: AdminLocale;
  twoFactorEnabled?: boolean;
}

export interface ToastItem {
  id: string;
  variant: "success" | "error" | "info";
  title: string;
  description?: string;
}

interface AdminContextValue {
  user: AdminUserInfo;
  locale: AdminLocale;
  dir: "ltr" | "rtl";
  t: AdminDictionary;
  setLocale: (loc: AdminLocale) => void;
  toggleLocale: () => void;
  pushToast: (toast: Omit<ToastItem, "id">) => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

const LOCALE_STORAGE_KEY = "sufra_admin_locale";

export function AdminProvider({
  user,
  children,
}: {
  user: AdminUserInfo;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<AdminLocale>("en");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Restore saved locale preference cleanly in async microtask
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
        if (saved === "ar" || saved === "en") {
          setLocaleState(saved);
        } else if (user.locale === "ar" || user.locale === "en") {
          setLocaleState(user.locale);
        }
      } catch {
        // ignore storage access issues
      }
    });
    return () => {
      active = false;
    };
  }, [user.locale]);

  // Reflect dir and lang on root html element for admin portal
  useEffect(() => {
    const dir = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    document.documentElement.setAttribute("data-admin-root", "true");
  }, [locale]);

  const setLocale = useCallback((next: AdminLocale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      document.cookie = `sufra_admin_locale=${next}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // ignore
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === "ar" ? "en" : "ar");
  }, [locale, setLocale]);

  const pushToast = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const t = getAdminDictionary(locale);
  const dir: "ltr" | "rtl" = locale === "ar" ? "rtl" : "ltr";

  return (
    <AdminContext.Provider
      value={{
        user,
        locale,
        dir,
        t,
        setLocale,
        toggleLocale,
        pushToast,
      }}
    >
      <div dir={dir} data-admin-root="true" className="min-h-dvh bg-[#FAFAFA] text-[#111111]">
        {children}

        {/* Top-end Toast stack — kept clear of bottom Save Bar */}
        {toasts.length > 0 && (
          <div
            aria-live="polite"
            className="fixed top-20 end-4 z-[60] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
          >
            {toasts.map((item) => {
              const isError = item.variant === "error";
              return (
                <div
                  key={item.id}
                  role="status"
                  className={`pointer-events-auto rounded-xl border p-3.5 flex items-start gap-3 bg-white ${
                    isError ? "border-[#ED1C24]" : "border-[#E8E8E8]"
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0 ${
                      isError
                        ? "bg-[#ED1C24] text-white"
                        : item.variant === "success"
                        ? "bg-[#ED1C24]/10 text-[#ED1C24]"
                        : "bg-[#F4F4F4] text-[#111111]"
                    }`}
                  >
                    {isError ? (
                      <AlertCircle size={16} strokeWidth={1.75} />
                    ) : (
                      <Check size={16} strokeWidth={1.75} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#111111] leading-snug">{item.title}</p>
                    {item.description && (
                      <p className="text-xs text-[#6B6B6B] mt-0.5 leading-snug">{item.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(item.id)}
                    aria-label={t.common.close}
                    className="text-[#6B6B6B] hover:text-[#111111] p-1 rounded-[8px]"
                  >
                    <X size={16} strokeWidth={1.75} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("useAdmin must be used inside AdminProvider");
  }
  return ctx;
}
