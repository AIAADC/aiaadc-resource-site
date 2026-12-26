const CACHE_NAME = "aiaadc-portal-v25";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles/tokens.css",
  "./styles/base.css",
  "./styles/motion.css",
  "./styles/layout.css",
  "./styles/components.css",
  "./styles/wrongbook.css",
  "./config.js",
  "./auth.js",
  "./study-hub.js",
  "./wrongbook.js",
  "./wrongbook-ui.js",
  "./fx.js",
  "./annotations.js",
  "./reader.js",
  "./app.js",
  "./manifest.webmanifest",
  "./assets/brand/aiaadc-medal.png",
  "./assets/brand/aiaadc-seal-gold.png",
  "./assets/brand/favicon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/")) return;
  const skipCache =
    /\.(pdf|zip|rar|7z|pptx?|docx?|xlsx?|mp4|webm)$/i.test(url.pathname) ||
    event.request.cache === "no-store";
  if (skipCache) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.status === 200 && res.type === "basic") {
          const cc = res.headers.get("cache-control") || "";
          if (!/no-store|private/i.test(cc)) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request).then((hit) => {
          if (hit) return hit;
          if (event.request.mode === "navigate") return caches.match("./index.html");
          return new Response("Offline", { status: 503, statusText: "Service Unavailable" });
        })
      )
  );
});
