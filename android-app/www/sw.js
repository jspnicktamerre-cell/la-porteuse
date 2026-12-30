// Service Worker minimal pour rendre La Porteuse installable en vraie application (PWA / Capacitor APK)
const CACHE = "laporteuse-v2-colyseus";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        c.addAll([
          "./LaPorteuse.html",
          "./client/colyseus-client.bundle.js",
          "./manifest.json",
          "./icon-192.png",
          "./icon-512.png"
        ])
      )
      .catch(() => {})
  );
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = e.request.url;
  // Ne met jamais en cache le trafic temps réel Colyseus / API / matchmaking / WebSocket
  if (
    url.includes("/api/") ||
    url.includes("/matchmake/") ||
    url.includes("/ws") ||
    e.request.method !== "GET"
  ) {
    return;
  }
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
