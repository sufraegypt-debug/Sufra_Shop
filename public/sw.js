// Sufra Web Push Service Worker
// Push-only worker: intentionally does NOT intercept fetch events or cache HTML/API pages
// so Safari/iOS never serves stale pages or cached 404 responses.

self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", function (event) {
  if (!event.data) return;

  try {
    const data = event.data.json();
    const title = data.title || "Sufra";
    const origin = self.location.origin;

    const iconUrl = data.icon ? new URL(data.icon, origin).href : origin + "/icon.png";
    const badgeUrl = data.badge ? new URL(data.badge, origin).href : origin + "/icon.png";
    const targetUrl = data.url ? new URL(data.url, origin).href : origin + "/";

    const options = {
      body: data.body || "",
      icon: iconUrl,
      badge: badgeUrl,
      vibrate: [200, 100, 200],
      sound: data.sound || origin + "/sounds/notification.ogg",
      tag: "sufra-push-" + Date.now(),
      renotify: true,
      data: {
        url: targetUrl,
      },
    };

    // 1. Show OS/Browser native push notification banner
    event.waitUntil(self.registration.showNotification(title, options));

    // 2. Broadcast message to all active window clients for immediate foreground toast
    event.waitUntil(
      clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
        for (let i = 0; i < clientList.length; i++) {
          clientList[i].postMessage({
            type: "SUFRA_PUSH_NOTIFICATION",
            payload: {
              title: title,
              body: data.body || "",
              icon: iconUrl,
              url: targetUrl,
            },
          });
        }
      })
    );
  } catch (err) {
    console.error("Error displaying push notification in service worker:", err);
  }
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const targetUrl = event.notification.data?.url || self.location.origin + "/";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url === targetUrl && "focus" in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
