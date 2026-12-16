"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

// Icons from public/pay as provided
import cashIcon from "@/public/pay/mdi_cash-marker.svg";
import cardIcon from "@/public/pay/bi_credit-card.svg";
import walletIcon from "@/public/pay/boxicons_wallet-note.svg";
import banksLogo from "@/public/pay/banks.svg";
import ComingSoonModal, { type ComingSoonDictionary } from "@/app/_Components/ComingSoonModal";
import { ORDERS_ENABLED } from "@/lib/config/features";
import { trackEvent } from "@/lib/analytics/trackEvent";

interface CartData {
  subtotal: number;
  deliveryFee: number;
  total: number;
  itemsCount?: number;
}

interface PaymentClientProps {
  locale?: import("@/lib/i18n.shared").Locale;
  dict?: Record<string, string>;
  comingSoonDict?: ComingSoonDictionary;
}

export default function PaymentClient({ locale = "en", dict, comingSoonDict }: PaymentClientProps) {
  const router = useRouter();
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";
  const [comingSoonOpen, setComingSoonOpen] = useState(!ORDERS_ENABLED);

  const t = {
    title: dict?.title ?? (isRtl ? "كمّل طلبك" : "Payment"),
    chooseMethod: isRtl ? "اختار طريقة الدفع" : "Choose Method",
    location: isRtl ? "العنوان" : "Location",
    phone: isRtl ? "رقم التليفون" : "Phone",
    street: isRtl ? "اسم الشارع" : "Street name",
    cod: dict?.cod ?? (isRtl ? "الدفع عند الاستلام" : "Cash On Delivery"),
    card: dict?.card ?? (isRtl ? "بطاقة بنكية" : "Card"),
    wallet: dict?.wallet ?? (isRtl ? "محفظة سفرة" : "Sufra Wallet"),
    eWallet: dict?.eWallet ?? (isRtl ? "محفظة" : "e wallets"),
    summary: dict?.orderSummary ?? (isRtl ? "ملخص الطلب" : "Order Summary"),
    boxPrice: dict?.subtotal ?? (isRtl ? "سعر البوكس" : "Box price"),
    shipping: dict?.shipping ?? (isRtl ? "التوصيل" : "Shipping"),
    total: dict?.total ?? (isRtl ? "الإجمالي" : "Total"),
    confirm: dict?.confirmOrder ?? (isRtl ? "تأكيد" : "Confirm"),
    processing: dict?.loading ?? (isRtl ? "بنكمّل طلبك..." : "Processing..."),
    loadingSummary: dict?.loadingSummary ?? (isRtl ? "بنحمّل ملخص الطلب..." : "Loading your order summary..."),
    loginRequiredTitle: dict?.loginRequiredTitle ?? (isRtl ? "سجّل دخولك عشان تكمل الطلب" : "Log in to complete your order"),
    loginRequiredBody: dict?.loginRequiredBody ?? (isRtl ? "سلّتك محفوظة. سجّل دخولك أو اعمل حساب عشان تختار عنوان التوصيل وتكمّل الدفع." : "Your basket is saved. Sign in or create an account to choose your delivery address and finish checkout."),
    loginRequiredCta: dict?.loginRequiredCta ?? (isRtl ? "سجّل دخولك للمتابعة" : "Sign in to continue"),
    signupCta: dict?.signupCta ?? (isRtl ? "اعمل حساب جديد" : "Create an account"),
    cardNumber: isRtl ? "رقم البطاقة" : "Card Number",
    cvc: isRtl ? "كود الأمان" : "CVC",
    expiry: isRtl ? "تاريخ الانتهاء" : "Expiry",
    codNote: isRtl ? "تم اختيار الدفع عند الاستلام." : "Cash on Delivery selected.",
    codDesc: isRtl ? "ستدفع نقداً للسائق عند استلام بوكسك." : "You will pay in cash to the delivery driver when your meal kit arrives.",
    walletNote: isRtl ? "تم اختيار محفظة سفرة." : "Sufra Wallet selected.",
    walletDesc: isRtl ? "سيُخصم المبلغ من رصيد محفظتك." : "Payment will be deducted directly from your Sufra Wallet balance.",
    uploadLabel: isRtl ? "ارفع السكرينشوت" : "Upload or drag and drop screenshot",
    egp: dict?.egp ?? (isRtl ? "جنيه" : "EGP"),
    addrErr: isRtl ? "من فضلك ادخل رقم التليفون واسم الشارع." : "Please enter your Phone number and Street name under Location.",
    cardErr: isRtl ? "من فضلك ادخل بيانات البطاقة." : "Please enter your Card Number, CVC, and Expiry date.",
    screenshotErr: isRtl ? "من فضلك ارفع سكرينشوت التحويل." : "Please upload a screenshot of your transfer proof.",
    cardUnavail: isRtl ? "الدفع بالبطاقة غير متاح حالياً. من فضلك اختار طريقة أخرى." : "Card payment is temporarily unavailable. Please choose Cash on Delivery or E-Wallet.",
    ewalletInstr: isRtl ? "اسكن الكود أو حوّل المبلغ للرقم 01556176733 وبعدين  ارفع سكرينشوت التحويل." : "Scan the QR code or transfer the amount to the number 01556176733, then upload a screenshot of the transfer.",
  };

  const [selectedMethod, setSelectedMethod] = useState<"COD" | "CARD" | "WALLET" | "E_WALLET">("CARD");

  // Form states
  const [phone, setPhone] = useState("");
  const [street, setStreet] = useState("");
  const [addressId, setAddressId] = useState<string | null>(null);

  // Card payment states
  const [cardNumber, setCardNumber] = useState("");
  const [cvc, setCvc] = useState("");
  const [expiry, setExpiry] = useState("");

  // e-wallet states
  const [screenshot, setScreenshot] = useState<File | null>(null);

  // UI state
  const [cart, setCart] = useState<CartData | null>(null);
  const [walletEligible, setWalletEligible] = useState<{
    active: boolean;
    balance: number;
  } | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [cartLoading, setCartLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Verify session, fetch cart data & user default address
  useEffect(() => {
    if (!ORDERS_ENABLED) return;

    async function loadInitialData() {
      try {
        setCartLoading(true);

        const authRes = await fetch("/api/v1/auth/me", { cache: "no-store" });
        const authJson = await authRes.json();
        if (!authRes.ok || !authJson.success) {
          setIsAuthenticated(false);
          return;
        }
        setIsAuthenticated(true);

        // Fetch Cart
        const cartRes = await fetch("/api/v1/cart", { cache: "no-store" });
        const cartJson = await cartRes.json();
        const items = cartJson?.data?.items;
        if (!cartRes.ok || !cartJson.success || !Array.isArray(items) || items.length === 0) {
          router.replace(`${prefix}/cart?empty=1`);
          return;
        }

        setCart({
          subtotal: Number(cartJson.data.subtotal),
          deliveryFee: Number(cartJson.data.deliveryFee),
          total: Number(cartJson.data.total),
          itemsCount: Number(cartJson.data.itemCount || items.length),
        });

        // Fetch Wallet Eligibility
        const walletRes = await fetch("/api/v1/wallet", { cache: "no-store" });
        if (walletRes.ok) {
          const walletJson = await walletRes.json().catch(() => null);
          if (walletJson?.success && walletJson.data?.hasWallet && walletJson.data.wallet) {
            setWalletEligible({
              active: walletJson.data.wallet.status === "ACTIVE",
              balance: Number(walletJson.data.wallet.balance),
            });
          } else {
            setWalletEligible({ active: false, balance: 0 });
          }
        } else {
          setWalletEligible({ active: false, balance: 0 });
        }

        // Fetch User Addresses to prefill Location fields
        const addrRes = await fetch("/api/v1/addresses", { cache: "no-store" });
        const addrJson = await addrRes.json();
        if (addrJson.success && Array.isArray(addrJson.data) && addrJson.data.length > 0) {
          const defaultAddr = addrJson.data.find((a: { isDefault?: boolean }) => a.isDefault) || addrJson.data[0];
          setAddressId(defaultAddr.id);
          setPhone(defaultAddr.phone || "");
          setStreet(defaultAddr.street || "");
        }
      } catch (err) {
        console.error("Failed loading payment initial data:", err);
      } finally {
        setCartLoading(false);
      }
    }

    loadInitialData();
  }, [prefix, router]);

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setScreenshot(e.target.files[0]);
    }
  };

  const handleDropScreenshot = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setScreenshot(e.dataTransfer.files[0]);
    }
  };

  // Helper to ensure address is created or retrieved
  const getOrCreateAddressId = async (): Promise<string> => {
    if (addressId) return addressId;

    if (!phone || !street) {
      throw new Error(t.addrErr);
    }

    // Save address via API
    const res = await fetch("/api/v1/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Sufra Customer",
        phone: phone.trim(),
        street: street.trim(),
        governorate: "Cairo",
        city: "Cairo",
        area: "Default Area",
        building: "1",
      }),
    });

    const json = await res.json();
    if (!json.success || !json.data?.id) {
      throw new Error(json.message || "Failed to save shipping location.");
    }

    setAddressId(json.data.id);
    return json.data.id;
  };

  const handleConfirmOrder = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      // Validate location
      const validAddressId = await getOrCreateAddressId();

      if (selectedMethod === "COD") {
        // Cash on Delivery flow
        const res = await fetch("/api/v1/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            addressId: validAddressId,
            paymentMethod: "COD",
          }),
        });

        const json = await res.json();
        if (!json.success) {
          throw new Error(json.message || "Failed to place COD order.");
        }

        setSuccessMsg(`Order #${json.data.orderNumber} placed successfully! Confirmed for delivery.`);
        trackEvent({
          name: "order_completed",
          params: { orderNumber: json.data?.orderNumber, paymentMethod: "COD" },
        });
        setTimeout(() => {
          router.push(`/orders`);
        }, 2000);
      } else if (selectedMethod === "CARD") {
        // Card Payment via Paymob Intention API
        if (!cardNumber || !cvc || !expiry) {
          throw new Error(t.cardErr);
        }

        // 1. Create pending order
        const orderRes = await fetch("/api/v1/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            addressId: validAddressId,
            paymentMethod: "CARD",
          }),
        });
        const orderJson = await orderRes.json();
        if (!orderJson.success) {
          throw new Error(orderJson.message || "Failed to initialize order for card payment.");
        }

        const createdOrderId = orderJson.data.id;

        // 2. Initiate Paymob Payment Intent
        const paymobRes = await fetch("/api/v1/payments/initiate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: createdOrderId }),
        });
        const paymobJson = await paymobRes.json();

        if (!paymobJson.success) {
          // Graceful fallback display
          setErrorMsg(paymobJson.message || t.cardUnavail);
          return;
        }

        if (paymobJson.data?.checkoutUrl) {
          window.location.href = paymobJson.data.checkoutUrl;
        } else {
          setSuccessMsg("Card payment initiated! Order status set to pending.");
        }
      } else if (selectedMethod === "E_WALLET") {
        // Manual E-Wallet Proof Upload
        if (!screenshot) {
          throw new Error(t.screenshotErr);
        }

        const formData = new FormData();
        formData.append("addressId", validAddressId);
        formData.append("screenshot", screenshot);

        const res = await fetch("/api/v1/payments/e-wallet-proof", {
          method: "POST",
          body: formData,
        });

        const json = await res.json();
        if (!json.success) {
          throw new Error(json.message || "Failed to submit e-wallet proof.");
        }

        setSuccessMsg("E-wallet transfer screenshot submitted! Your order is pending admin verification.");
        trackEvent({
          name: "order_completed",
          params: { orderNumber: json.data?.orderNumber, paymentMethod: "E_WALLET" },
        });
        setTimeout(() => {
          router.push("/orders");
        }, 2500);
      } else if (selectedMethod === "WALLET") {
        // Sufra Wallet payment
        const res = await fetch("/api/v1/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            addressId: validAddressId,
            paymentMethod: "WALLET",
          }),
        });

        const json = await res.json();
        if (!json.success) {
          throw new Error(json.message || "Failed to complete Sufra Wallet payment.");
        }

        setSuccessMsg(`Order #${json.data.orderNumber} paid with Sufra Wallet! Confirmed.`);
        trackEvent({
          name: "order_completed",
          params: { orderNumber: json.data?.orderNumber, paymentMethod: "WALLET" },
        });
        setTimeout(() => {
          router.push("/orders");
        }, 2000);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "An error occurred during payment processing.";
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  if (!ORDERS_ENABLED) {
    return (
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 min-h-[60vh]">
        <ComingSoonModal
          isOpen={comingSoonOpen}
          onClose={() => setComingSoonOpen(false)}
          locale={locale}
          dict={comingSoonDict}
          redirectHomeOnClose
        />
      </main>
    );
  }

  if (cartLoading) {
    return (
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center min-h-[60vh]">
        <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-[#ED1C24] border-t-transparent mb-4" />
        <p className="text-gray-500 font-medium text-sm">{t.loadingSummary}</p>
      </main>
    );
  }

  if (isAuthenticated === false) {
    const loginNext = encodeURIComponent(`${prefix}/payment`);
    return (
      <main className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 min-h-[60vh]">
        <div className="bg-[#FEF9C3] border border-[#FFEB3B] rounded-3xl p-8 sm:p-10 text-center shadow-sm">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#EC1C24] mb-3">
            {t.loginRequiredTitle}
          </h1>
          <p className="text-sm sm:text-base text-black/80 font-medium mb-7 max-w-md mx-auto">
            {t.loginRequiredBody}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href={`${prefix}/login?next=${loginNext}`}
              className="w-full sm:w-auto bg-[#EC1C24] hover:bg-[#d0161d] text-white font-bold text-base py-3.5 px-8 rounded-full transition-all"
            >
              {t.loginRequiredCta}
            </Link>
            <Link
              href={`${prefix}/signup?next=${loginNext}`}
              className="w-full sm:w-auto bg-white border border-[#EC1C24] text-[#EC1C24] hover:bg-red-50 font-bold text-base py-3.5 px-8 rounded-full transition-all"
            >
              {t.signupCta}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!cart) {
    return null;
  }

  return (
    <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Title */}
      <h1 className="text-3xl sm:text-4xl font-extrabold text-[#ED1C24] tracking-tight mb-8">
        {t.title}
      </h1>

      {/* Global Alert Messages */}
      {errorMsg && (
        <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-[#ED1C24] text-[#ED1C24] text-sm font-bold flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="text-[#ED1C24] font-black text-lg px-2">×</button>
        </div>
      )}

      {successMsg && (
        <div className="mb-6 p-4 rounded-2xl bg-green-50 border border-green-500 text-green-700 text-sm font-bold flex items-center justify-between">
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Column: Choose Method + Location */}
        <div className="lg:col-span-6 space-y-8">
          {/* Choose Method Section */}
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-4">
              {t.chooseMethod}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {/* Cash On Delivery */}
              <button
                type="button"
                onClick={() => setSelectedMethod("COD")}
                className={`p-4 rounded-2xl flex flex-col items-center justify-center text-center transition-all cursor-pointer min-h-[96px] ${selectedMethod === "COD"
                    ? "bg-[#FFF5F5] border-2 border-[#ED1C24] text-[#ED1C24] font-bold shadow-2xs"
                    : "bg-[#F9FAFB] border border-gray-200 text-gray-700 hover:border-gray-300 font-semibold"
                  }`}
              >
                <Image src={cashIcon} alt={t.cod} width={28} height={28} className="mb-2" />
                <span className="text-xs">{t.cod}</span>
              </button>

              {/* Card */}
              <button
                type="button"
                onClick={() => setSelectedMethod("CARD")}
                className={`p-4 rounded-2xl flex flex-col items-center justify-center text-center transition-all cursor-pointer min-h-[96px] ${selectedMethod === "CARD"
                    ? "bg-[#FFF5F5] border-2 border-[#ED1C24] text-[#ED1C24] font-bold shadow-2xs"
                    : "bg-[#F9FAFB] border border-gray-200 text-gray-700 hover:border-gray-300 font-semibold"
                  }`}
              >
                <Image src={cardIcon} alt={t.card} width={28} height={28} className="mb-2" />
                <span className="text-xs">{t.card}</span>
              </button>

              {/* Wallet (only shown when customer has an ACTIVE wallet covering total) */}
              {walletEligible?.active && walletEligible.balance >= cart.total && (
                <button
                  type="button"
                  onClick={() => setSelectedMethod("WALLET")}
                  className={`p-4 rounded-2xl flex flex-col items-center justify-center text-center transition-all cursor-pointer min-h-[96px] ${selectedMethod === "WALLET"
                      ? "bg-[#FFF5F5] border-2 border-[#ED1C24] text-[#ED1C24] font-bold shadow-2xs"
                      : "bg-[#F9FAFB] border border-gray-200 text-gray-700 hover:border-gray-300 font-semibold"
                    }`}
                >
                  <Image src={walletIcon} alt={t.wallet} width={28} height={28} className="mb-2" />
                  <span className="text-xs">{t.wallet}</span>
                </button>
              )}

              {/* e wallets */}
              <button
                type="button"
                onClick={() => setSelectedMethod("E_WALLET")}
                className={`p-4 rounded-2xl flex flex-col items-center justify-center text-center transition-all cursor-pointer min-h-[96px] ${selectedMethod === "E_WALLET"
                    ? "bg-[#FFF5F5] border-2 border-[#ED1C24] text-[#ED1C24] font-bold shadow-2xs"
                    : "bg-[#F9FAFB] border border-gray-200 text-gray-700 hover:border-gray-300 font-semibold"
                  }`}
              >
                <Image src={walletIcon} alt={t.eWallet} width={28} height={28} className="mb-2" />
                <span className="text-xs">{t.eWallet}</span>
              </button>
            </div>
          </div>

          {/* Location Section */}
          <div className="space-y-4 pt-2">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-4">
              {t.location}
            </h2>

            <div className="space-y-3">
              <div>
                <input
                  type="tel"
                  placeholder={t.phone}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  dir="ltr"
                  className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors shadow-2xs input-ltr"
                />
              </div>

              <div>
                <input
                  type="text"
                  placeholder={t.street}
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  dir="auto"
                  className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors shadow-2xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Summary + Method-Specific Form */}
        <div className="lg:col-span-6 bg-white border border-gray-200/90 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          {/* Order Summary */}
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between text-gray-600">
              <span>{t.boxPrice}</span>
              <span className="font-bold text-gray-900" dir="ltr">{cart.subtotal} {t.egp}</span>
            </div>
            <div className="flex items-center justify-between text-gray-600">
              <span>{t.shipping}</span>
              <span className="font-bold text-gray-900" dir="ltr">{cart.deliveryFee} {t.egp}</span>
            </div>
            <div className="flex items-center justify-between text-base pt-1">
              <span className="font-bold text-gray-900">{t.total}</span>
              <span className="font-extrabold text-[#ED1C24] text-lg" dir="ltr">{cart.total} {t.egp}</span>
            </div>
          </div>

          <div className="border-b border-gray-100 my-4" />

          {/* Form Changes based on Selected Method */}
          {selectedMethod === "CARD" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  {t.cardNumber}
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    placeholder="1234 1234 1234 1234"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    dir="ltr"
                    className="w-full bg-white border border-gray-200 rounded-2xl pl-5 pr-24 py-3.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors shadow-2xs input-ltr"
                  />
                  <div className="absolute right-4 pointer-events-none flex items-center">
                    <Image src={banksLogo} alt="Accepted Cards" width={64} height={20} className="object-contain" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">{t.cvc}</label>
                  <input
                    type="text"
                    placeholder="CVC"
                    maxLength={4}
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value)}
                    dir="ltr"
                    className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors shadow-2xs input-ltr"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">{t.expiry}</label>
                  <input
                    type="text"
                    placeholder="MM/YY"
                    maxLength={5}
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    dir="ltr"
                    className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors shadow-2xs input-ltr"
                  />
                </div>
              </div>
            </div>
          )}

          {selectedMethod === "E_WALLET" && (
            <div className="space-y-5">
              <div className="flex items-start gap-4">
                {/* Red QR Code graphic */}
                <div className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 bg-white p-2 border-2 border-red-100 rounded-2xl flex items-center justify-center shadow-2xs">
                  <svg className="w-full h-full text-[#ED1C24]" viewBox="0 0 100 100" fill="currentColor">
                    <rect x="0" y="0" width="30" height="30" rx="4" />
                    <rect x="5" y="5" width="20" height="20" fill="white" />
                    <rect x="10" y="10" width="10" height="10" />

                    <rect x="70" y="0" width="30" height="30" rx="4" />
                    <rect x="75" y="5" width="20" height="20" fill="white" />
                    <rect x="80" y="10" width="10" height="10" />

                    <rect x="0" y="70" width="30" height="30" rx="4" />
                    <rect x="5" y="75" width="20" height="20" fill="white" />
                    <rect x="10" y="80" width="10" height="10" />

                    <rect x="40" y="10" width="15" height="15" />
                    <rect x="40" y="40" width="20" height="20" />
                    <rect x="70" y="40" width="15" height="15" />
                    <rect x="10" y="45" width="15" height="15" />
                    <rect x="40" y="70" width="20" height="20" />
                    <rect x="70" y="70" width="20" height="20" />
                  </svg>
                </div>

                <div className="space-y-3 text-xs sm:text-sm text-gray-700 leading-snug">
                  <p>{t.ewalletInstr}</p>
                  <div className="border-2 border-dashed border-[#ED1C24]/60 rounded-2xl px-4 py-2.5 text-center font-bold text-base text-gray-900 bg-red-50/30">
                    01556176733
                  </div>
                </div>
              </div>

              {/* Upload Screenshot Dropzone */}
              <div>
                <label
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDropScreenshot}
                  className="border-2 border-dashed border-gray-200 hover:border-[#ED1C24] rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors text-center bg-gray-50/50 group"
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleScreenshotChange}
                    className="hidden"
                  />
                  <div className="w-10 h-10 rounded-full bg-red-50 text-[#ED1C24] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                    </svg>
                  </div>
                  {screenshot ? (
                    <span className="text-xs font-bold text-[#ED1C24] truncate max-w-xs">
                      {screenshot.name}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-gray-500">
                      {t.uploadLabel}
                    </span>
                  )}
                </label>
              </div>
            </div>
          )}

          {selectedMethod === "COD" && (
            <div className="py-2 text-xs sm:text-sm text-gray-600 bg-gray-50 p-4 rounded-2xl border border-gray-100">
              <p className="font-bold text-gray-800 mb-1">{t.codNote}</p>
              <p>{isRtl ? `ستدفع ${cart.total} ${t.egp} نقداً للسائق عند استلام بوكسك.` : `You will pay ${cart.total} ${t.egp} in cash to the delivery driver when your meal kit arrives.`}</p>
            </div>
          )}

          {selectedMethod === "WALLET" && walletEligible?.active && walletEligible.balance >= cart.total && (
            <div className="py-2 text-xs sm:text-sm text-gray-600 bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-1">
              <p className="font-bold text-gray-800">{t.walletNote}</p>
              <p>{t.walletDesc}</p>
              <p className="text-xs font-semibold text-gray-800 pt-1">
                {isRtl ? "الرصيد المتبقي بعد الطلب:" : "Balance after order:"}{" "}
                <span dir="ltr" className="font-bold">
                  {(walletEligible.balance - cart.total).toFixed(2)} {t.egp}
                </span>
              </p>
            </div>
          )}

          {/* Confirm Button */}
          <button
            type="button"
            onClick={handleConfirmOrder}
            disabled={loading}
            className="w-full bg-[#ED1C24] hover:bg-[#d0161d] active:scale-[0.99] text-white font-extrabold py-4 px-6 rounded-full shadow-md transition-all text-base cursor-pointer disabled:opacity-50 text-center"
          >
            {loading ? t.processing : t.confirm}
          </button>
        </div>
      </div>
    </main>
  );
}
