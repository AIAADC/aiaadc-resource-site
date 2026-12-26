const CACHE_NAME = "aiaadc-portal-v31";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles/tokens.css?v=31",
  "./styles/base.css?v=31",
  "./styles/motion.css?v=31",
  "./styles/layout.css?v=31",
  "./styles/components.css?v=31",
  "./styles/wrongbook.css?v=31",
  "./config.js",
  "./auth.js?v=31",
  "./settings.js?v=31",
  "./study-hub.js",
  "./wrongbook.js",
  "./wrongbook-ui.js",
  "./fx.js",
  "./annotations.js?v=31",
  "./reader.js?v=31",
  "./app.js?v=31",
  "./manifest.webmanifest",
  "./assets/brand/aiaadc-medal.png",
  "./assets/brand/aiaadc-seal-gold.png",
  "./assets/brand/favicon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        APP_SHELL.map((u) =>
          fetch(new Request(u, { cache: "no-cache" }))
            .then((res) => (res.ok ? cache.put(u, res) : null))
            .catch(() => null)
        )
      )
    )
  );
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
  if (event.request.headers.has("authorization")) return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/")) return;
  const skipCache =
    /\.(pdf|zip|rar|7z|pptx?|docx?|xlsx?|mp4|webm)$/i.test(url.pathname) ||
    event.request.cache === "no-store";
  if (skipCache) return;

  const isFreshAppAsset =
    event.request.mode === "navigate" ||
    url.pathname.endsWith("/") ||
    /\.(html?|js|mjs|css|json|webmanifest)$/i.test(url.pathname);

  const networkPromise = isFreshAppAsset
    ? fetch(event.request.url, { cache: "no-cache", credentials: "same-origin" })
    : fetch(event.request);

  event.respondWith(
    networkPromise
      .then((res) => {
        if (res.status === 200 && res.type === "basic") {
          const cc = res.headers.get("cache-control") || "";
          const contentLen = Number(res.headers.get("content-length") || 0);
          if (!/no-store|private/i.test(cc) && !(contentLen > 2 * 1024 * 1024)) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request).then((hit) => {
          if (hit) return hit;
          return caches.match(event.request, { ignoreSearch: true }).then((looseHit) => {
            if (looseHit) return looseHit;
            if (event.request.mode === "navigate") return caches.match("./index.html");
            return new Response("Offline", { status: 503, statusText: "Service Unavailable" });
          });
        })
      )
  );
});
