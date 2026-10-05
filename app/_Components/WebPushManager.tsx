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

export default function WebPushManager() {
  const [isSupported, setIsSupported] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [loading, setLoading] = useState(false);

  const syncSubscriptionToServer = async (subscription: PushSubscription) => {
    try {
      const res = await fetch("/api/v1/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription }),
      });
      const json = await res.json();
      if (json.success) {
        setIsSubscribed(true);
      }
    } catch (err) {
      console.warn("Failed to sync push subscription to server:", err);
    }
  };

  useEffect(() => {
    // Detect iOS & Standalone (PWA) state
    const userAgent = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(userAgent);
    const standaloneMode =
      (window.navigator as any).standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches;

    setIsIOS(iosDevice);
    setIsStandalone(standaloneMode);

    if ("serviceWorker" in navigator && "PushManager" in window) {
      setIsSupported(true);

      // Register service worker
      navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          registration.pushManager.getSubscription().then((sub) => {
            if (sub) {
              setIsSubscribed(true);
              // Always sync subscription to backend database on load/open
              syncSubscriptionToServer(sub);
            } else {
              if (
                Notification.permission === "default" &&
                !localStorage.getItem("sufra_push_prompt_dismissed")
              ) {
                setShowPrompt(true);
              }
            }
          });
        })
        .catch((err) => {
          console.warn("Service worker registration error:", err);
        });
    }
  }, []);

  const handleSubscribe = async () => {
    try {
      setLoading(true);
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setShowPrompt(false);
        return;
      }

      // Fetch public VAPID key
      const keyRes = await fetch("/api/v1/push/vapid-key");
      const keyJson = await keyRes.json();
      if (!keyJson.success || !keyJson.publicKey) {
        console.error("Failed to retrieve public VAPID key.");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
        });
      }

      await syncSubscriptionToServer(subscription);
      setShowPrompt(false);
    } catch (err) {
      console.error("Error subscribing to push notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    localStorage.setItem("sufra_push_prompt_dismissed", "true");
  };

  // If on iOS and not added to Home Screen (not PWA), render informative banner if prompt is visible
  if (isIOS && !isStandalone && showPrompt) {
    return (
      <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 bg-white border-2 border-[#ED1C24] rounded-2xl p-4 shadow-xl z-50 text-xs">
        <div className="flex items-start space-x-3">
          <div className="text-xl">📲</div>
          <div className="flex-1">
            <h4 className="font-bold text-gray-900 text-sm mb-1">
              Enable Push Notifications
            </h4>
            <p className="text-gray-600 mb-2">
              Add Sufra to your home screen to enable live order status & delivery notifications on iOS.
            </p>
            <div className="flex items-center space-x-2 font-semibold text-gray-800 bg-gray-50 p-2 rounded-lg border border-gray-200 text-[11px]">
              <span>Tap Share ⎋</span>
              <span>→</span>
              <span>Add to Home Screen ➕</span>
            </div>
          </div>
          <button onClick={handleDismiss} className="text-gray-400 hover:text-gray-600 font-bold text-sm">
            ✕
          </button>
        </div>
      </div>
    );
  }

  if (!isSupported || !showPrompt || isSubscribed) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 bg-white border border-gray-200 rounded-2xl p-4 shadow-xl z-50 text-xs">
      <div className="flex items-start space-x-3">
        <div className="w-9 h-9 rounded-full bg-red-50 text-[#ED1C24] flex items-center justify-center text-lg font-bold shrink-0">
          🔔
        </div>
        <div className="flex-1">
          <h4 className="font-bold text-gray-900 text-sm mb-1">
            Stay Updated with Sufra
          </h4>
          <p className="text-gray-600 mb-3">
            Get instant updates when your meal kit order is confirmed, prepared, or out for delivery.
          </p>
          <div className="flex items-center space-x-2">
            <button
              onClick={handleSubscribe}
              disabled={loading}
              className="bg-[#ED1C24] hover:bg-[#d0161d] text-white font-extrabold px-4 py-2 rounded-xl text-xs transition-colors shadow-2xs"
            >
              {loading ? "Enabling..." : "Allow Notifications"}
            </button>
            <button
              onClick={handleDismiss}
              className="text-gray-500 hover:text-gray-800 font-bold px-3 py-2 text-xs"
            >
              Not Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
