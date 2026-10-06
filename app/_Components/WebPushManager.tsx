"use client";

import React, { useEffect, useState } from "react";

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

export default function WebPushManager() {
  const [isSupported, setIsSupported] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [toast, setToast] = useState<ToastNotification | null>(null);

  const syncSubscriptionToServer = async (subscription: PushSubscription) => {
    try {
      await fetch("/api/v1/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription }),
      });
    } catch (err) {
      console.warn("Failed to sync push subscription to server:", err);
    }
  };

  const registerAndSubscribe = async () => {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;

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
  };

  useEffect(() => {
    const userAgent = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(userAgent);
    const standaloneMode =
      (window.navigator as any).standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches;

    setIsIOS(iosDevice);
    setIsStandalone(standaloneMode);

    if ("serviceWorker" in navigator && "PushManager" in window) {
      setIsSupported(true);

      // Auto-trigger native browser permission request on load if permission is default
      if (Notification.permission === "default") {
        Notification.requestPermission().then((permission) => {
          if (permission === "granted") {
            registerAndSubscribe();
          }
        });
      } else if (Notification.permission === "granted") {
        registerAndSubscribe();
      }

      // Listen for message events from service worker when notifications arrive while tab is open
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

          // Play custom sound if available
          try {
            const audio = new Audio("/sounds/notification.ogg");
            audio.play().catch(() => {
              const audioFallback = new Audio("/sounds/notification.mp3");
              audioFallback.play().catch(() => {});
            });
          } catch (e) {
            // Audio autoplay policy ignored if not interacted
          }

          // Auto-hide foreground toast after 7 seconds
          setTimeout(() => {
            setToast(null);
          }, 7000);
        }
      };

      navigator.serviceWorker.addEventListener("message", handleServiceWorkerMessage);
      return () => {
        navigator.serviceWorker.removeEventListener("message", handleServiceWorkerMessage);
      };
    }
  }, []);

  return (
    <>
      {/* Foreground Instant Floating Toast Alert (when tab is active) */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 max-w-sm w-full bg-white border-2 border-[#ED1C24] rounded-2xl p-4 shadow-2xl animate-bounce flex items-start space-x-3 text-xs">
          <div className="w-10 h-10 rounded-full bg-red-50 text-[#ED1C24] flex items-center justify-center font-bold text-lg shrink-0">
            🍲
          </div>
          <div className="flex-1">
            <h4 className="font-extrabold text-gray-900 text-sm mb-1">{toast.title}</h4>
            <p className="text-gray-600 font-medium">{toast.body}</p>
          </div>
          <button
            onClick={() => setToast(null)}
            className="text-gray-400 hover:text-gray-700 font-black text-sm px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* iOS PWA Helper Prompt if on iOS and not standalone */}
      {isIOS && !isStandalone && Notification.permission === "default" && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 bg-white border-2 border-[#ED1C24] rounded-2xl p-4 shadow-xl z-50 text-xs">
          <div className="flex items-start space-x-3">
            <div className="text-xl">📲</div>
            <div className="flex-1">
              <h4 className="font-bold text-gray-900 text-sm mb-1">Enable Push Notifications</h4>
              <p className="text-gray-600 mb-2">
                Add Sufra to your home screen to enable live order status notifications on iOS.
              </p>
              <div className="flex items-center space-x-2 font-semibold text-gray-800 bg-gray-50 p-2 rounded-lg border border-gray-200 text-[11px]">
                <span>Tap Share ⎋</span>
                <span>→</span>
                <span>Add to Home Screen ➕</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
