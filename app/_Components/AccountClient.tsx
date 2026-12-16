"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  Camera,
  Calendar,
  Lock,
  Wallet,
  Receipt,
  MapPin,
  Pencil,
  LogOut,
  Loader2,
  Trash2,
} from "lucide-react";
import ComingSoonModal from "@/app/_Components/ComingSoonModal";
import {
  STATIC_PLAN_PRESETS,
  PLAN_PRICING_CONFIRMED,
  getPlanPricing,
} from "@/lib/config/plans";
import type { Locale } from "@/lib/i18n.shared";

interface AccountWalletState {
  hasWallet: boolean;
  wallet: {
    status: "ACTIVE" | "SUSPENDED" | "CLOSED";
    currency: string;
    balance: number;
  } | null;
  application: {
    status: "PENDING" | "APPROVED" | "REJECTED";
  } | null;
}

interface AccountUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: "CUSTOMER" | "ADMIN" | "OWNER" | "MANAGER" | "SUPPORT" | "ANALYST";
  createdAt: string;
}

interface AccountOrderItem {
  quantity: number;
}

interface AccountOrder {
  id: string;
  orderNumber: string;
  status:
    | "PENDING"
    | "CONFIRMED"
    | "PREPARING"
    | "READY"
    | "OUT_FOR_DELIVERY"
    | "DELIVERED"
    | "CANCELLED";
  total: string | number;
  createdAt: string;
  items: AccountOrderItem[];
}

interface AccountAddress {
  id: string;
  governorate: string;
  city: string;
  area: string;
  street: string;
  building: string;
  floor: string | null;
  apartment: string | null;
  isDefault: boolean;
}

interface AccountClientProps {
  locale: Locale;
  dict: Record<string, string>;
}

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

function getInitials(name: string): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : parts[0][0].toUpperCase();
}

export default function AccountClient({ locale, dict }: AccountClientProps) {
  const router = useRouter();
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";
  const shouldReduceMotion = useReducedMotion();

  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<AccountUser | null>(null);

  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState(false);
  const [orders, setOrders] = useState<AccountOrder[]>([]);

  const [addressesLoading, setAddressesLoading] = useState(false);
  const [addressesError, setAddressesError] = useState(false);

  const [walletState, setWalletState] = useState<AccountWalletState | null>(null);
  const [defaultAddress, setDefaultAddress] = useState<AccountAddress | null>(
    null
  );

  // Avatar upload / remove state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Details inline edit state (UI preview only — coming soon save)
  const [editingDetails, setEditingDetails] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftPhone, setDraftPhone] = useState("");
  const [comingSoonOpen, setComingSoonOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const t = {
    pageTitle: dict?.pageTitle ?? "My account",
    signedOutTitle: dict?.signedOutTitle ?? "Sign in to view your account",
    signedOutBody: dict?.signedOutBody ?? "",
    signedOutCta: dict?.signedOutCta ?? "Sign in",
    changePhoto: dict?.changePhoto ?? "Change photo",
    removePhoto: dict?.removePhoto ?? "Remove photo",
    photoHint: dict?.photoHint ?? "JPEG, PNG or WebP · up to 5 MB",
    photoUploading: dict?.photoUploading ?? "Uploading...",
    photoBadType: dict?.photoBadType ?? "Please choose a JPEG, PNG, or WebP image.",
    photoTooLarge: dict?.photoTooLarge ?? "Image exceeds the 5 MB limit.",
    photoDimensionsSmall:
      dict?.photoDimensionsSmall ?? "Image must be at least 200x200 pixels.",
    photoError: dict?.photoError ?? "Could not update photo. Please try again.",
    memberSince: dict?.memberSince ?? "Member since",
    myPlanTitle: dict?.myPlanTitle ?? "My weekly plan",
    myPlanEmpty: dict?.myPlanEmpty ?? "",
    myPlanCta: dict?.myPlanCta ?? "Explore weekly plans",
    presetsTitle: dict?.presetsTitle ?? "Available box presets",
    presetSolo: dict?.presetSolo ?? "Solo box",
    presetDuo: dict?.presetDuo ?? "Duo box",
    presetFamily: dict?.presetFamily ?? "Family box",
    presetPeopleSuffix: dict?.presetPeopleSuffix ?? "people",
    presetMealsSuffix: dict?.presetMealsSuffix ?? "meals / week",
    ordersTitle: dict?.ordersTitle ?? "Past orders",
    ordersEmpty: dict?.ordersEmpty ?? "You haven't placed any orders yet.",
    ordersEmptyCta: dict?.ordersEmptyCta ?? "Browse menu",
    ordersError: dict?.ordersError ?? "Could not load your orders right now.",
    orderNumber: dict?.orderNumber ?? "Order",
    orderItemsCount: dict?.orderItemsCount ?? "items",
    orderDate: dict?.orderDate ?? "Date",
    orderTotal: dict?.orderTotal ?? "Total",
    statusPending: dict?.statusPending ?? "Pending",
    statusConfirmed: dict?.statusConfirmed ?? "Confirmed",
    statusPreparing: dict?.statusPreparing ?? "Preparing",
    statusReady: dict?.statusReady ?? "Ready",
    statusOutForDelivery: dict?.statusOutForDelivery ?? "Out for delivery",
    statusDelivered: dict?.statusDelivered ?? "Delivered",
    statusCancelled: dict?.statusCancelled ?? "Cancelled",
    walletTitle: dict?.walletTitle ?? "Sufra Wallet",
    walletBalanceLabel: dict?.walletBalanceLabel ?? "Available balance",
    walletNotOpen: dict?.walletNotOpen ?? "Your wallet is not open yet",
    walletPending: dict?.walletPending ?? "Your request is under review",
    walletRejected: dict?.walletRejected ?? "We need to look at your request again",
    walletStatusActive: dict?.walletStatusActive ?? "Active",
    walletStatusSuspended: dict?.walletStatusSuspended ?? "Suspended",
    walletOpenCta: dict?.walletOpenCta ?? "Open wallet",
    detailsTitle: dict?.detailsTitle ?? "My details",
    detailsName: dict?.detailsName ?? "Full name",
    detailsEmail: dict?.detailsEmail ?? "Email",
    detailsEmailNote: dict?.detailsEmailNote ?? "",
    detailsPhone: dict?.detailsPhone ?? "Phone",
    detailsPhoneEmpty: dict?.detailsPhoneEmpty ?? "Not set",
    detailsMemberSince: dict?.detailsMemberSince ?? "Member since",
    detailsAddress: dict?.detailsAddress ?? "Default delivery address",
    detailsAddressNone: dict?.detailsAddressNone ?? "No saved delivery address yet.",
    detailsAddressNote: dict?.detailsAddressNote ?? "",
    detailsFloorLabel: dict?.detailsFloorLabel ?? "Floor",
    detailsApartmentLabel: dict?.detailsApartmentLabel ?? "Apt",
    editDetails: dict?.editDetails ?? "Edit my details",
    saveCta: dict?.saveCta ?? "Save changes",
    cancelCta: dict?.cancelCta ?? "Cancel",
    comingSoonBadge: dict?.comingSoonBadge ?? "Coming soon",
    detailsSaveNote: dict?.detailsSaveNote ?? "",
    adminDashboard: dict?.adminDashboard ?? "Admin dashboard",
    signOutTitle: dict?.signOutTitle ?? "Sign out",
    signOutBody: dict?.signOutBody ?? "",
    signOutCta: dict?.signOutCta ?? "Sign out",
    currencyLabel: dict?.currencyLabel ?? "EGP",
    retry: dict?.retry ?? "Try again",
    comingSoonTitle: dict?.comingSoonTitle ?? "Profile editing opens soon",
    comingSoonBody: dict?.comingSoonBody ?? "",
    comingSoonButton: dict?.comingSoonButton ?? "Got it",
  };

  const numFmt = useMemo(
    () => new Intl.NumberFormat("en-EG", { maximumFractionDigits: 2 }),
    []
  );
  const monthYearFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(isRtl ? "ar-EG-u-nu-latn" : "en-EG", {
        month: "long",
        year: "numeric",
      }),
    [isRtl]
  );
  const fullDateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(isRtl ? "ar-EG-u-nu-latn" : "en-EG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    [isRtl]
  );

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(false);
    try {
      const res = await fetch("/api/v1/orders", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed orders fetch");
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        setOrders(json.data);
      } else {
        throw new Error("Invalid orders response");
      }
    } catch {
      setOrdersError(true);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const loadAddresses = useCallback(async () => {
    setAddressesLoading(true);
    setAddressesError(false);
    try {
      const res = await fetch("/api/v1/addresses", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed addresses fetch");
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        const list = json.data as AccountAddress[];
        const picked = list.find((a) => a.isDefault) || list[0] || null;
        setDefaultAddress(picked);
      } else {
        throw new Error("Invalid addresses response");
      }
    } catch {
      setAddressesError(true);
    } finally {
      setAddressesLoading(false);
    }
  }, []);

  const loadWallet = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/wallet", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.success && json?.data) {
        setWalletState(json.data as AccountWalletState);
      }
    } catch {
      // Keep quiet strip fallback cleanly
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function checkAuth() {
      try {
        const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
        if (!active) return;
        if (res.ok) {
          const json = await res.json();
          if (json?.success && json.data) {
            const u = json.data as AccountUser;
            setUser(u);
            setDraftName(u.fullName || "");
            setDraftPhone(u.phone || "");
            void loadOrders();
            void loadAddresses();
            void loadWallet();
          } else {
            setUser(null);
          }
        } else {
          setUser(null);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    checkAuth();
    return () => {
      active = false;
    };
  }, [loadAddresses, loadOrders, loadWallet]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;

    setAvatarError(null);

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setAvatarError(t.photoBadType);
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError(t.photoTooLarge);
      return;
    }

    setAvatarBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/v1/account/avatar", {
        method: "POST",
        body: formData,
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json?.success || !json?.data?.avatarUrl) {
        const errCode = json?.error;
        if (errCode === "FILE_TOO_LARGE") setAvatarError(t.photoTooLarge);
        else if (errCode === "INVALID_FILE_TYPE") setAvatarError(t.photoBadType);
        else if (errCode === "IMAGE_DIMENSIONS_TOO_SMALL") {
          setAvatarError(t.photoDimensionsSmall);
        } else if (errCode === "UNAUTHORIZED") setAvatarError(t.signedOutTitle);
        else setAvatarError(t.photoError);
        return;
      }

      const nextUser: AccountUser = {
        ...user,
        avatarUrl: json.data.avatarUrl,
      };
      setUser(nextUser);
      window.dispatchEvent(
        new CustomEvent("sufra_auth_change", { detail: nextUser })
      );
    } catch {
      setAvatarError(t.photoError);
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!user || !user.avatarUrl || avatarBusy) return;
    setAvatarError(null);
    setAvatarBusy(true);
    try {
      const res = await fetch("/api/v1/account/avatar", {
        method: "DELETE",
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        setAvatarError(t.photoError);
        return;
      }
      const nextUser: AccountUser = {
        ...user,
        avatarUrl: null,
      };
      setUser(nextUser);
      window.dispatchEvent(
        new CustomEvent("sufra_auth_change", { detail: nextUser })
      );
    } catch {
      setAvatarError(t.photoError);
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        cache: "no-store",
      });
    } catch {
      // Ignore network hiccup on logout
    }
    setUser(null);
    window.dispatchEvent(new CustomEvent("sufra_auth_change", { detail: null }));
    window.dispatchEvent(
      new CustomEvent("sufra_cart_change", { detail: { count: 0 } })
    );
    router.push(prefix);
    router.refresh();
  };

  const getOrderStatusChip = (status: AccountOrder["status"]) => {
    switch (status) {
      case "PENDING":
        return {
          label: t.statusPending,
          className: "text-black",
          style: { backgroundColor: "var(--sufra-yellow)" },
        };
      case "CONFIRMED":
        return {
          label: t.statusConfirmed,
          className: "text-black",
          style: { backgroundColor: "var(--sufra-yellow)" },
        };
      case "PREPARING":
        return {
          label: t.statusPreparing,
          className: "",
          style: {
            backgroundColor: "color-mix(in srgb, var(--sufra-red) 12%, white)",
            color: "var(--sufra-red)",
          },
        };
      case "READY":
        return {
          label: t.statusReady,
          className: "",
          style: {
            backgroundColor: "color-mix(in srgb, var(--sufra-red) 12%, white)",
            color: "var(--sufra-red)",
          },
        };
      case "OUT_FOR_DELIVERY":
        return {
          label: t.statusOutForDelivery,
          className: "text-white",
          style: { backgroundColor: "var(--sufra-red)" },
        };
      case "DELIVERED":
        return {
          label: t.statusDelivered,
          className: "bg-black text-white",
          style: undefined,
        };
      case "CANCELLED":
        return {
          label: t.statusCancelled,
          className: "bg-neutral-200 text-neutral-700",
          style: undefined,
        };
    }
  };

  const getPresetLabel = (badgeKey: "solo" | "duo" | "family") => {
    switch (badgeKey) {
      case "solo":
        return t.presetSolo;
      case "duo":
        return t.presetDuo;
      case "family":
        return t.presetFamily;
    }
  };

  // Loading state: red profile skeleton so layout never jumps
  if (authLoading) {
    return (
      <main className="flex-1 w-full bg-white pb-16 pt-8">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 space-y-12 sm:space-y-16">
          <h1 className="sr-only">{t.pageTitle}</h1>
          <section
            style={{ backgroundColor: "var(--sufra-red)" }}
            className="relative rounded-3xl p-6 sm:p-10 text-white"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-8">
              <div
                aria-hidden="true"
                className="w-[120px] h-[120px] sm:w-[240px] sm:h-[240px] lg:w-[280px] lg:h-[280px] rounded-full bg-white/25 animate-pulse shrink-0"
              />
              <div className="space-y-4 w-full max-w-sm">
                <div className="h-8 w-52 rounded-lg bg-white/25 animate-pulse" />
                <div className="h-4 w-64 rounded-md bg-white/20 animate-pulse" />
                <div className="h-4 w-40 rounded-md bg-white/20 animate-pulse" />
              </div>
            </div>
          </section>
        </div>
      </main>
    );
  }

  // Signed-out gate
  if (!user) {
    const loginUrl = `${prefix}/login?next=${encodeURIComponent(
      `${prefix}/account`
    )}`;
    return (
      <main className="flex-1 w-full bg-white pb-16 pt-8 sm:pt-12">
        <div className="w-full max-w-xl mx-auto px-4 sm:px-6">
          <div className="bg-neutral-50 rounded-2xl p-8 sm:p-10 text-center">
            <div
              style={{ color: "var(--sufra-red)" }}
              className="w-12 h-12 rounded-full bg-white flex items-center justify-center mx-auto mb-6"
            >
              <Lock className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-black tracking-tight mb-2">
              {t.signedOutTitle}
            </h1>
            <p className="text-sm text-neutral-600 leading-relaxed mb-8">
              {t.signedOutBody}
            </p>
            <Link
              href={loginUrl}
              style={{ backgroundColor: "var(--sufra-red)" }}
              className="min-h-[44px] inline-flex items-center justify-center rounded-full px-8 py-3 text-sm font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sufra-red)] focus-visible:ring-offset-2"
            >
              {t.signedOutCta}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const memberSinceText = monthYearFmt.format(new Date(user.createdAt));

  return (
    <main className="flex-1 w-full bg-white pb-16 pt-8">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 space-y-12 sm:space-y-16">
        {/* 1. PROFILE HEADER (Red panel, plain circular avatar, no logo/wordmark) */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          style={{ backgroundColor: "var(--sufra-red)" }}
          className="relative rounded-3xl p-6 sm:p-10 text-white"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-8">
            {/* Plain circle avatar + controls below */}
            <div className="flex flex-col items-start shrink-0">
              <div className="w-[120px] h-[120px] sm:w-[240px] sm:h-[240px] lg:w-[280px] lg:h-[280px] rounded-full overflow-hidden flex items-center justify-center">
                {user.avatarUrl ? (
                  <Image
                    src={user.avatarUrl}
                    alt={user.fullName}
                    width={512}
                    height={512}
                    className="w-full h-full object-cover rounded-full"
                  />
                ) : (
                  <div
                    style={{ color: "var(--sufra-red)" }}
                    className="w-full h-full rounded-full bg-white flex items-center justify-center text-3xl sm:text-6xl font-extrabold"
                  >
                    {getInitials(user.fullName)}
                  </div>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />

              <div className="mt-4 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] bg-white text-black font-bold text-sm px-6 py-2 rounded-full inline-flex items-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sufra-red)]"
                >
                  {avatarBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Camera className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{avatarBusy ? t.photoUploading : t.changePhoto}</span>
                </button>

                {user.avatarUrl && (
                  <button
                    type="button"
                    disabled={avatarBusy}
                    onClick={handleRemovePhoto}
                    className="min-h-[44px] text-white/90 hover:text-white underline font-semibold text-sm px-2 py-2 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>{t.removePhoto}</span>
                  </button>
                )}
              </div>

              <p className="mt-2 text-xs text-white/75">{t.photoHint}</p>

              {avatarError && (
                <p
                  role="alert"
                  style={{ color: "var(--sufra-red)" }}
                  className="mt-2 bg-white text-xs font-bold px-4 py-2 rounded-xl"
                >
                  {avatarError}
                </p>
              )}
            </div>

            {/* Customer identity info */}
            <div className="min-w-0 flex-1 text-start">
              <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight break-words">
                {user.fullName}
              </h1>
              <p className="text-sm sm:text-base text-white/85 mt-2 break-all text-start">
                <span dir="ltr" className="inline-block">
                  {user.email}
                </span>
              </p>
              {user.phone && (
                <p className="text-sm text-white/85 mt-2 text-start">
                  <span dir="ltr" className="inline-block">
                    {user.phone}
                  </span>
                </p>
              )}
              <p className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-white/90">
                <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {t.memberSince}{" "}
                  <span dir="ltr" className="font-bold">
                    {memberSinceText}
                  </span>
                </span>
              </p>
            </div>
          </div>
        </motion.section>

        {/* 2. MY WEEKLY PLAN (Borderless section + plain borderless preset columns) */}
        <section
          aria-labelledby="account-plan-heading"
          className="bg-neutral-50 rounded-2xl p-6 sm:p-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6">
            <div className="text-start">
              <h2
                id="account-plan-heading"
                className="text-xl sm:text-2xl font-extrabold text-black tracking-tight"
              >
                {t.myPlanTitle}
              </h2>
              <p className="text-sm text-neutral-600 mt-2">{t.myPlanEmpty}</p>
            </div>

            <Link
              href={`${prefix}/plans`}
              style={{ backgroundColor: "var(--sufra-red)" }}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center rounded-full px-6 py-2 text-sm font-bold text-white shrink-0 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sufra-red)] focus-visible:ring-offset-2"
            >
              {t.myPlanCta}
            </Link>
          </div>

          <div className="pt-4">
            <p className="text-xs font-bold uppercase tracking-wide text-neutral-500 mb-4 text-start">
              {t.presetsTitle}
            </p>
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-6 sm:gap-8 pb-2 scrollbar-none carousel-scroll md:grid md:grid-cols-3 md:overflow-visible">
              {STATIC_PLAN_PRESETS.map((preset) => {
                const pricing = PLAN_PRICING_CONFIRMED
                  ? getPlanPricing(preset.people, preset.mealsPerWeek)
                  : null;
                void pricing;

                return (
                  <div
                    key={preset.id}
                    className="shrink-0 w-[68%] sm:w-[44%] md:w-auto snap-start text-start py-2"
                  >
                    <p className="text-base font-bold text-black">
                      {getPresetLabel(preset.badgeKey)}
                    </p>
                    <p className="text-sm text-neutral-600 mt-2 tabular-nums">
                      <span dir="ltr" className="font-bold text-black">
                        {numFmt.format(preset.people)}
                      </span>{" "}
                      {t.presetPeopleSuffix} ·{" "}
                      <span dir="ltr" className="font-bold text-black">
                        {numFmt.format(preset.mealsPerWeek)}
                      </span>{" "}
                      {t.presetMealsSuffix}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. PAST ORDERS (Borderless section + whitespace separation) */}
        <section
          aria-labelledby="account-orders-heading"
          className="py-2 sm:py-4"
        >
          <div className="flex items-center gap-2 mb-6">
            <Receipt
              className="w-5 h-5 shrink-0"
              style={{ color: "var(--sufra-red)" }}
              aria-hidden="true"
            />
            <h2
              id="account-orders-heading"
              className="text-xl sm:text-2xl font-extrabold text-black tracking-tight"
            >
              {t.ordersTitle}
            </h2>
          </div>

          {ordersLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  aria-hidden="true"
                  className="bg-neutral-50 rounded-xl p-4 flex items-center justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="h-4 w-32 rounded bg-neutral-200 animate-pulse" />
                    <div className="h-4 w-40 rounded bg-neutral-200 animate-pulse" />
                  </div>
                  <div className="h-6 w-20 rounded-full bg-neutral-200 animate-pulse" />
                </div>
              ))}
            </div>
          ) : ordersError ? (
            <div className="bg-neutral-50 rounded-2xl p-6 sm:p-8 text-center">
              <p className="text-sm text-neutral-700 mb-4">{t.ordersError}</p>
              <button
                type="button"
                onClick={loadOrders}
                style={{ backgroundColor: "var(--sufra-red)" }}
                className="min-h-[44px] inline-flex items-center justify-center rounded-full px-6 py-2 text-sm font-bold text-white cursor-pointer hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sufra-red)]"
              >
                {t.retry}
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-neutral-50 rounded-2xl p-6 sm:p-8 text-center">
              <p className="text-sm text-neutral-600 mb-6">{t.ordersEmpty}</p>
              <Link
                href={`${prefix}/menu`}
                style={{ backgroundColor: "var(--sufra-red)" }}
                className="min-h-[44px] inline-flex items-center justify-center rounded-full px-8 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sufra-red)] focus-visible:ring-offset-2"
              >
                {t.ordersEmptyCta}
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {orders.map((order, idx) => {
                const itemsCount = (order.items || []).reduce(
                  (acc, item) => acc + Number(item.quantity || 0),
                  0
                );
                const chip = getOrderStatusChip(order.status);

                return (
                  <motion.li
                    key={order.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                    whileInView={
                      shouldReduceMotion ? undefined : { opacity: 1, y: 0 }
                    }
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{
                      duration: 0.25,
                      delay: Math.min(idx * 0.04, 0.24),
                    }}
                    className="bg-neutral-50 rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                  >
                    <div className="text-start">
                      <p className="text-base font-bold text-black">
                        {t.orderNumber}{" "}
                        <span dir="ltr">#{order.orderNumber}</span>
                      </p>
                      <p className="text-sm text-neutral-600 mt-2 tabular-nums">
                        <span dir="ltr">
                          {fullDateFmt.format(new Date(order.createdAt))}
                        </span>{" "}
                        ·{" "}
                        <span dir="ltr" className="font-bold text-black">
                          {numFmt.format(itemsCount)}
                        </span>{" "}
                        {t.orderItemsCount}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <span
                        style={chip.style}
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${chip.className}`}
                      >
                        {chip.label}
                      </span>
                      <span className="text-base font-bold text-black tabular-nums">
                        <span dir="ltr">
                          {numFmt.format(Number(order.total))}
                        </span>{" "}
                        {t.currencyLabel}
                      </span>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 4. WALLET STRIP (Borderless tinted surface) */}
        <section
          aria-labelledby="account-wallet-heading"
          className="bg-neutral-50 rounded-2xl p-6 sm:p-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <div
                style={{ backgroundColor: "var(--sufra-red)" }}
                className="w-12 h-12 rounded-xl flex items-center justify-center text-white shrink-0"
              >
                <Wallet className="w-6 h-6" aria-hidden="true" />
              </div>

              <div className="text-start">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="account-wallet-heading"
                    className="text-xl sm:text-2xl font-extrabold text-black tracking-tight"
                  >
                    {t.walletTitle}
                  </h2>
                  {walletState?.hasWallet && walletState.wallet && (
                    <span
                      style={{
                        backgroundColor: "var(--sufra-yellow)",
                      }}
                      className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold text-black"
                    >
                      {walletState.wallet.status === "ACTIVE"
                        ? t.walletStatusActive
                        : t.walletStatusSuspended}
                    </span>
                  )}
                </div>

                {walletState?.hasWallet && walletState.wallet ? (
                  <p className="text-base font-bold text-black tabular-nums mt-2">
                    <span className="font-medium text-neutral-600 me-2">
                      {t.walletBalanceLabel}:
                    </span>
                    <span dir="ltr">
                      {numFmt.format(walletState.wallet.balance)}
                    </span>{" "}
                    {t.currencyLabel}
                  </p>
                ) : (
                  <p className="text-sm font-medium text-neutral-600 mt-2">
                    {walletState?.application?.status === "PENDING"
                      ? t.walletPending
                      : walletState?.application?.status === "REJECTED"
                      ? t.walletRejected
                      : t.walletNotOpen}
                  </p>
                )}
              </div>
            </div>

            <Link
              href={`${prefix}/wallet`}
              style={{ backgroundColor: "var(--sufra-red)" }}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center rounded-full px-6 py-2 text-sm font-bold text-white shrink-0 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sufra-red)] focus-visible:ring-offset-2"
            >
              {t.walletOpenCta}
            </Link>
          </div>
        </section>

        {/* 5. MY DETAILS (Borderless section + coming-soon inline edit) */}
        <section
          aria-labelledby="account-details-heading"
          className="py-2 sm:py-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
            <h2
              id="account-details-heading"
              className="text-xl sm:text-2xl font-extrabold text-black tracking-tight"
            >
              {t.detailsTitle}
            </h2>

            {!editingDetails && (
              <button
                type="button"
                onClick={() => {
                  setDraftName(user.fullName);
                  setDraftPhone(user.phone || "");
                  setEditingDetails(true);
                }}
                style={{ color: "var(--sufra-red)" }}
                className="min-h-[44px] inline-flex items-center gap-2 bg-neutral-50 hover:bg-neutral-100 rounded-full px-6 py-2 text-sm font-bold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sufra-red)]"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
                <span>{t.editDetails}</span>
              </button>
            )}
          </div>

          <div className="space-y-2">
            {/* Full name */}
            <div className="bg-neutral-50 rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-start">
              <label
                htmlFor="account-fullname-input"
                className="text-sm font-bold text-neutral-600"
              >
                {t.detailsName}
              </label>
              {editingDetails ? (
                <input
                  id="account-fullname-input"
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full sm:w-80 bg-white rounded-lg px-4 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-[var(--sufra-red)]"
                />
              ) : (
                <span className="text-base font-bold text-black">
                  {user.fullName}
                </span>
              )}
            </div>

            {/* Email (always read-only) */}
            <div className="bg-neutral-50 rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 text-start">
              <span className="text-sm font-bold text-neutral-600">
                {t.detailsEmail}
              </span>
              <div className="sm:text-end">
                <p className="text-base font-bold text-black break-all">
                  <span dir="ltr" className="inline-block">
                    {user.email}
                  </span>
                </p>
                <p className="text-xs text-neutral-500 mt-2">
                  {t.detailsEmailNote}
                </p>
              </div>
            </div>

            {/* Phone */}
            <div className="bg-neutral-50 rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-start">
              <label
                htmlFor="account-phone-input"
                className="text-sm font-bold text-neutral-600"
              >
                {t.detailsPhone}
              </label>
              {editingDetails ? (
                <input
                  id="account-phone-input"
                  type="tel"
                  dir="ltr"
                  value={draftPhone}
                  onChange={(e) => setDraftPhone(e.target.value)}
                  placeholder={t.detailsPhoneEmpty}
                  className="w-full sm:w-80 bg-white rounded-lg px-4 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-[var(--sufra-red)]"
                />
              ) : user.phone ? (
                <span className="text-base font-bold text-black">
                  <span dir="ltr" className="inline-block">
                    {user.phone}
                  </span>
                </span>
              ) : (
                <span className="text-sm text-neutral-500">
                  {t.detailsPhoneEmpty}
                </span>
              )}
            </div>

            {/* Member since */}
            <div className="bg-neutral-50 rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-start">
              <span className="text-sm font-bold text-neutral-600">
                {t.detailsMemberSince}
              </span>
              <span className="text-base font-bold text-black">
                <span dir="ltr" className="inline-block">
                  {memberSinceText}
                </span>
              </span>
            </div>

            {/* Default Address (real GET /api/v1/addresses) */}
            <div className="bg-neutral-50 rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 text-start">
              <span className="text-sm font-bold text-neutral-600 inline-flex items-center gap-2">
                <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.detailsAddress}</span>
              </span>
              <div className="sm:text-end max-w-md">
                {addressesLoading ? (
                  <div className="h-4 w-56 rounded bg-neutral-200 animate-pulse sm:ms-auto" />
                ) : addressesError ? (
                  <button
                    type="button"
                    onClick={loadAddresses}
                    style={{ color: "var(--sufra-red)" }}
                    className="min-h-[44px] text-sm font-bold underline cursor-pointer"
                  >
                    {t.retry}
                  </button>
                ) : defaultAddress ? (
                  <div className="text-base font-bold text-black">
                    <p>
                      {defaultAddress.governorate}, {defaultAddress.city},{" "}
                      {defaultAddress.area}, {defaultAddress.street},{" "}
                      {defaultAddress.building}
                    </p>
                    {(defaultAddress.floor || defaultAddress.apartment) && (
                      <p className="text-xs font-medium text-neutral-700 mt-2">
                        {defaultAddress.floor
                          ? `${t.detailsFloorLabel}: ${defaultAddress.floor}`
                          : ""}
                        {defaultAddress.floor && defaultAddress.apartment
                          ? " · "
                          : ""}
                        {defaultAddress.apartment
                          ? `${t.detailsApartmentLabel}: ${defaultAddress.apartment}`
                          : ""}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-neutral-500">
                    {t.detailsAddressNone}
                  </p>
                )}
                <p className="text-xs text-neutral-500 mt-2">
                  {t.detailsAddressNote}
                </p>
              </div>
            </div>

            {/* Plain admin link */}
            {user.role === "ADMIN" && (
              <div className="bg-neutral-50 rounded-xl px-6 py-4 flex items-center justify-between gap-2 text-start">
                <span className="text-sm font-bold text-neutral-600">
                  {t.adminDashboard}
                </span>
                <Link
                  href="/admin"
                  style={{ color: "var(--sufra-red)" }}
                  className="min-h-[44px] inline-flex items-center text-sm font-bold underline hover:opacity-80"
                >
                  {t.adminDashboard}
                </Link>
              </div>
            )}
          </div>

          {editingDetails && (
            <div className="pt-6">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  aria-disabled="true"
                  onClick={() => setComingSoonOpen(true)}
                  style={{ backgroundColor: "var(--sufra-yellow)" }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full px-6 py-2 text-sm font-bold text-black cursor-pointer hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
                >
                  <span>{t.saveCta}</span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-black text-white">
                    {t.comingSoonBadge}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingDetails(false);
                    setDraftName(user.fullName);
                    setDraftPhone(user.phone || "");
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center bg-neutral-100 hover:bg-neutral-200 text-black rounded-full px-6 py-2 text-sm font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                >
                  {t.cancelCta}
                </button>
              </div>

              <p className="text-xs text-neutral-500 mt-4 text-start">
                {t.detailsSaveNote}
              </p>
            </div>
          )}
        </section>

        {/* 6. SIGN OUT (Borderless quiet closing block) */}
        <section
          aria-labelledby="account-signout-heading"
          className="bg-neutral-50 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="text-start">
            <h2
              id="account-signout-heading"
              className="text-xl sm:text-2xl font-extrabold text-black tracking-tight"
            >
              {t.signOutTitle}
            </h2>
            <p className="text-sm text-neutral-600 mt-2">{t.signOutBody}</p>
          </div>

          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            style={{ color: "var(--sufra-red)" }}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 bg-white rounded-full px-6 py-2 text-sm font-bold cursor-pointer disabled:opacity-60 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sufra-red)] focus-visible:ring-offset-2"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>{t.signOutCta}</span>
          </button>
        </section>
      </div>

      <ComingSoonModal
        isOpen={comingSoonOpen}
        onClose={() => setComingSoonOpen(false)}
        locale={locale}
        dict={{
          title: t.comingSoonTitle,
          body: t.comingSoonBody,
          button: t.comingSoonButton,
        }}
      />
    </main>
  );
}
