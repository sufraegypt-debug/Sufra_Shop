// Sufra Web Push Service Worker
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
      data: {
        url: targetUrl,
      },
    };

    event.waitUntil(self.registration.showNotification(title, options));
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
