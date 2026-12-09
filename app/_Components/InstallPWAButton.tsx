"use client";

import React, { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n.shared";

interface InstallPWAButtonProps {
  locale?: Locale;
}

export default function InstallPWAButton({ locale = "en" }: InstallPWAButtonProps) {
  const isRtl = locale === "ar";
  const [deferredPrompt, setDeferredPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  } | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [showFallbackNotice, setShowFallbackNotice] = useState(false);

  useEffect(() => {
    const userAgent = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(userAgent);
    const standalone =
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches;

    Promise.resolve().then(() => {
      setIsIOS(iosDevice);
      if (standalone) {
        setIsInstalled(true);
      }
    });

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: string }>;
        }
      );
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else if (isIOS) {
      setShowIosGuide((prev) => !prev);
    } else {
      setShowFallbackNotice((prev) => !prev);
    }
  };

  if (isInstalled) {
    return (
      <div className="inline-flex items-center gap-2 text-xs font-semibold bg-white/20 text-white px-3.5 py-2 rounded-xl border border-white/30">
        <span>{isRtl ? "التطبيق متثبت" : "App Installed"}</span>
      </div>
    );
  }

  return (
    <div className="relative inline-block">
      <button
        onClick={handleInstallClick}
        type="button"
        className="inline-flex items-center gap-2 bg-white text-[#ED1C24] hover:bg-gray-100 font-extrabold text-sm px-4 py-2.5 rounded-xl transition-all active:scale-95 cursor-pointer"
      >
        <span>{isRtl ? "حمّل التطبيق" : "Download the app"}</span>
      </button>

      {showIosGuide && (
        <div className="absolute start-0 bottom-full mb-3 w-64 bg-white text-gray-900 text-xs rounded-xl p-3 shadow-2xl border border-gray-200 z-50">
          <p className="font-bold mb-1">
            {isRtl ? "للتثبيت على آيفون وآيباد:" : "To Install on iPhone/iPad:"}
          </p>
          <p className="text-gray-600 mb-1">
            {isRtl ? "١. اضغط زر المشاركة في سفاري ⎋" : "1. Tap Safari Share button ⎋"}
          </p>
          <p className="text-gray-600">
            {isRtl ? (
              <>
                ٢. اختار <span className="font-bold text-[#ED1C24]">إضافة إلى الشاشة الرئيسية ➕</span>
              </>
            ) : (
              <>
                2. Select <span className="font-bold text-[#ED1C24]">Add to Home Screen ➕</span>
              </>
            )}
          </p>
        </div>
      )}

      {showFallbackNotice && (
        <div className="absolute start-0 bottom-full mb-3 w-64 bg-white text-gray-900 text-xs rounded-xl p-3 shadow-2xl border border-gray-200 z-50">
          <p className="text-gray-700 font-medium">
            {isRtl
              ? "لتثبيت تطبيق سفرة: افتح قائمة المتصفح (⋮) واختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»."
              : "To install Sufra App: Tap your browser's menu (⋮) and select 'Install App' or 'Add to Home Screen'."}
          </p>
        </div>
      )}
    </div>
  );
}
