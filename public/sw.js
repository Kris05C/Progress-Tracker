const CACHE_NAME = "careerpilot-shell-v1";
const SHELL_URLS = ["/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/offline"))
    );
  }
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "CareerPilot Reminder",
    body: "Time to review your engineering learning commitments.",
    url: "/dashboard",
    deliveryId: undefined,
    tag: "careerpilot-reminder",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: payload.tag || "careerpilot-reminder",
    renotify: true,
    requireInteraction: true,
    data: {
      url: payload.url || "/dashboard",
      deliveryId: payload.deliveryId,
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetPath = data.url || "/dashboard";
  const deliveryId = data.deliveryId;

  const trackClick = deliveryId
    ? fetch("/api/notifications/deliveries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deliveryId, action: "click" }),
      }).catch(() => undefined)
    : Promise.resolve();

  const openOrFocus = self.clients
    .matchAll({ type: "window", includeUncontrolled: true })
    .then((clientList) => {
      const destinationUrl = new URL(targetPath, self.location.origin).href;
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate(destinationUrl).catch(() => undefined);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(destinationUrl);
      }
    });

  event.waitUntil(Promise.all([trackClick, openOrFocus]));
});
