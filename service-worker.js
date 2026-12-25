const CACHE_NAME = "aiaadc-portal-v15";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles/tokens.css",
  "./styles/base.css",
  "./styles/motion.css",
  "./styles/layout.css",
  "./styles/components.css",
  "./config.js",
  "./fx.js",
  "./annotations.js",
  "./reader.js",
  "./app.js",
  "./manifest.webmanifest",
  "./assets/brand/aiaadc-medal.png",
  "./assets/brand/aiaadc-seal-gold.png",
  "./assets/brand/aiaadc-seal-antique.png",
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
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match("./index.html")))
  );
});
