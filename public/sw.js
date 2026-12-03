const CACHE_NAME = "savora-canteen-pwa-v5";
const STATIC_ASSETS = [
  "/icons/apple-touch-icon.png",
  "/icons/savora-192.png",
  "/icons/savora-512.png",
  "/icons/icon.svg",
  "/logos/savora-logo.svg",
  "/logos/bajaj-logo.png",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const isLocalDev =
    self.location.hostname === "localhost" ||
    self.location.hostname === "127.0.0.1";

  // Never intercept or cache API calls, auth endpoints, Next.js HMR, or local dev bundles
  if (
    isLocalDev ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/webpack-hmr")
  ) {
    return;
  }

  // Cache-first only for static icons/images/fonts
  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/_next/static/")
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request)
            .then((response) => {
              if (response && response.status === 200) {
                const clone = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
              }
              return response;
            })
            .catch(() => cached)
      )
    );
  }
});

// =============================================================================
// REAL-TIME NATIVE OS PUSH + FOREGROUND DYNAMIC BANNER BRIDGE
// =============================================================================
self.addEventListener("push", (event) => {
  let payload = {
    title: "Savora Canteen Alert",
    body: "New operational update on Bajaj Auto Plant II.",
    icon: "/icons/savora-192.png",
    badge: "/icons/savora-192.png",
    url: "/",
    tag: "savora-canteen-alert",
    priority: "NORMAL",
    requireInteraction: false,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const richOptions = {
    body: payload.body,
    icon: payload.icon || "/icons/savora-192.png",
    badge: payload.badge || "/icons/savora-192.png",
    tag: payload.tag || "savora-canteen-alert",
    renotify: true,
    requireInteraction:
      Boolean(payload.requireInteraction) ||
      payload.priority === "HIGH" ||
      payload.priority === "CRITICAL",
    vibrate: [180, 70, 180],
    timestamp: payload.timestamp || Date.now(),
    actions: [
      { action: "open", title: "Open Terminal" },
      { action: "dismiss", title: "Dismiss" },
    ],
    data: {
      url: payload.url || "/",
      metadata: payload.metadata || {},
    },
  };

  event.waitUntil(
    (async () => {
      // 1. Broadcast to any open app window for instant Zomato/Swiggy-style live floating banner
      try {
        const windowClients = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        windowClients.forEach((client) => {
          client.postMessage({
            type: "SAVORA_PUSH_RECEIVED",
            payload,
          });
        });
      } catch {
        // Non-blocking client postMessage
      }

      // 2. Display native OS lock-screen / Notification Center banner
      try {
        await self.registration.showNotification(payload.title, richOptions);
      } catch {
        // Fallback for Safari/iOS WebKit if any extended NotificationOptions key is rejected
        await self.registration.showNotification(payload.title, {
          body: payload.body,
          icon: payload.icon || "/icons/savora-192.png",
          data: richOptions.data,
        });
      }
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "dismiss") {
    return;
  }

  const targetPath = event.notification?.data?.url || "/";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && "focus" in client) {
            if ("navigate" in client && client.url !== targetUrl) {
              return client.navigate(targetUrl).then((navigated) => (navigated || client).focus());
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
