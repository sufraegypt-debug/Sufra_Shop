"use client";

import React, { useEffect, useState, useCallback } from "react";
import type { Locale } from "@/lib/i18n.shared";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

interface ToastNotification {
  id: string;
  title: string;
  body: string;
  icon?: string;
  url?: string;
}

interface WebPushManagerProps {
  locale?: Locale;
  dict?: {
    enableNotifications?: string;
    close?: string;
  };
}

export default function WebPushManager({ locale = "en", dict }: WebPushManagerProps) {
  const [canPrompt, setCanPrompt] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [toast, setToast] = useState<ToastNotification | null>(null);
  const isRtl = locale === "ar";

  const syncSubscriptionToServer = useCallback(async (subscription: PushSubscription) => {
    try {
      await fetch("/api/v1/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription }),
      });
    } catch (err) {
      console.warn("Failed to sync push subscription to server:", err);
    }
  }, []);

  const registerAndSubscribe = useCallback(async () => {
    try {
      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      let sub = await registration.pushManager.getSubscription();
      if (!sub) {
        const keyRes = await fetch("/api/v1/push/vapid-key");
        const keyJson = await keyRes.json();
        if (keyJson.success && keyJson.publicKey) {
          sub = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
          });
        }
      }

      if (sub) {
        await syncSubscriptionToServer(sub);
      }
    } catch (err) {
      console.error("Error registering push subscription:", err);
    }
  }, [syncSubscriptionToServer]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const hasNotificationApi = typeof Notification !== "undefined";
    const hasSwAndPush = "serviceWorker" in navigator && "PushManager" in window;
    if (!hasNotificationApi || !hasSwAndPush) return;

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(userAgent);
    const isStandalone =
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches;

    // iOS Safari only supports Web Push inside an installed Home Screen PWA.
    if (isIOS && !isStandalone) {
      return;
    }

    const permission = Notification.permission;
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;
      if (permission === "default") {
        setCanPrompt(true);
      } else if (permission === "granted") {
        registerAndSubscribe();
      }
    });

    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === "SUFRA_PUSH_NOTIFICATION") {
        const payload = event.data.payload;
        setToast({
          id: Date.now().toString(),
          title: payload.title || "Sufra",
          body: payload.body || "",
          icon: payload.icon,
          url: payload.url,
        });

        try {
          const audio = new Audio("/sounds/notification.ogg");
          audio.play().catch(() => {
            const audioFallback = new Audio("/sounds/notification.mp3");
            audioFallback.play().catch(() => {});
          });
        } catch {
          // Ignore autoplay restriction
        }

        window.setTimeout(() => {
          setToast(null);
        }, 7000);
      }
    };

    navigator.serviceWorker.addEventListener("message", handleServiceWorkerMessage);
    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener("message", handleServiceWorkerMessage);
    };
  }, [registerAndSubscribe]);

  const handleEnableClick = async () => {
    if (typeof Notification === "undefined") return;
    setSubscribing(true);
    try {
      const result = await Notification.requestPermission();
      setCanPrompt(false);
      if (result === "granted") {
        await registerAndSubscribe();
      }
    } catch (err) {
      console.error("Notification permission failed:", err);
      setCanPrompt(false);
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <>
      {toast && (
        <div
          className="fixed top-[calc(1.25rem+env(safe-area-inset-top))] end-4 sm:end-5 z-50 max-w-sm w-[calc(100%-2rem)] bg-white border-2 border-[#EC1C24] rounded-2xl p-4 shadow-2xl flex items-start gap-3 text-xs"
          role="status"
        >
          <div className="flex-1">
            <h4 className="font-extrabold text-gray-900 text-sm mb-1">{toast.title}</h4>
            <p className="text-gray-600 font-medium">{toast.body}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label={dict?.close ?? (isRtl ? "إغلاق" : "Close")}
            className="text-gray-400 hover:text-gray-700 font-black text-sm px-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {canPrompt && (
        <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] end-4 z-40 flex items-center gap-2 bg-white border border-gray-200 rounded-full shadow-lg px-3 py-1.5">
          <button
            type="button"
            onClick={handleEnableClick}
            disabled={subscribing}
            className="text-xs font-bold text-[#EC1C24] hover:underline cursor-pointer disabled:opacity-50"
          >
            {dict?.enableNotifications ?? (isRtl ? "تفعيل الإشعارات" : "Enable notifications")}
          </button>
          <button
            type="button"
            onClick={() => setCanPrompt(false)}
            aria-label={dict?.close ?? (isRtl ? "إغلاق" : "Close")}
            className="text-gray-400 hover:text-gray-700 text-xs font-bold px-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}
