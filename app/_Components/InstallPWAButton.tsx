"use client";

import React, { useEffect, useState } from "react";

export default function InstallPWAButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(iosDevice);

    // Detect if app is already running in standalone mode (installed)
    const isStandalone =
      (window.navigator as any).standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches;

    if (isStandalone) {
      setIsInstalled(true);
    }

    // Capture Chrome/Android/Edge beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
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
      // Trigger Chrome native 1-click app install prompt
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else if (isIOS) {
      setShowIosGuide(!showIosGuide);
    } else {
      // General install fallback: trigger browser prompt or inform user
      alert("To install Sufra App: Tap your browser's menu (⋮) and select 'Install App' or 'Add to Home Screen'.");
    }
  };

  if (isInstalled) {
    return (
      <div className="inline-flex items-center space-x-2 text-xs font-semibold bg-white/20 text-white px-3.5 py-2 rounded-xl border border-white/30">
        <span>App Installed</span>
      </div>
    );
  }

  return (
    <div className="relative inline-block">
      <button
        onClick={handleInstallClick}
        type="button"
        className="inline-flex items-center space-x-2 bg-white text-[#ED1C24] hover:bg-gray-100 font-extrabold text-sm px-4 py-2.5 rounded-xl  transition-all active:scale-95 cursor-pointer"
      >
        <span className="text-base"></span>
        <span>Download the app</span>
      </button>

      {/* iOS Instructions Tooltip */}
      {showIosGuide && (
        <div className="absolute start-0 bottom-full mb-3 w-64 bg-white text-gray-900 text-xs rounded-xl p-3 shadow-2xl border border-gray-200 z-50">
          <p className="font-bold mb-1">To Install on iPhone/iPad:</p>
          <p className="text-gray-600 mb-1">1. Tap Safari Share button ⎋</p>
          <p className="text-gray-600">2. Select <span className="font-bold text-[#ED1C24]">Add to Home Screen ➕</span></p>
        </div>
      )}
    </div>
  );
}
