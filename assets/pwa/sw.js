const CACHE_NAME = "convrtr-v1";
const STATIC_ASSETS = [
  "/",
  "/convert",
  "/compress",
  "/assets/favicon.svg",
  "/assets/pwa/logo-512.png",
  "/assets/pwa/manifest.json"
];

// Install Event: cache static shell assets resiliently
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[Service Worker] Precaching app shell");
      // Use Promise.allSettled so that if a single resource (like favicon) fails to load,
      // the Service Worker still installs successfully and allows the app to work offline.
      return Promise.allSettled(
        STATIC_ASSETS.map((asset) => {
          return cache.add(asset).catch((err) => {
            console.warn(`[Service Worker] Failed to precache: ${asset}`, err);
          });
        })
      );
    }).then(() => self.skipWaiting())
  );
});

// Activate Event: clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log("[Service Worker] Removing old cache", key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event: handle offline assets and cache-first/stale-while-revalidate strategy
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Skip non-GET requests and external resources (e.g. extension scripts)
  if (event.request.method !== "GET" || !event.request.url.startsWith(self.location.origin)) {
    return;
  }

  // Check if it is a request for a static asset, chunk, font, or WASM file
  const isCacheableAsset = 
    url.pathname.startsWith("/assets/") || 
    url.pathname.includes("main-") || 
    url.pathname.startsWith("/chunks/");

  if (isCacheableAsset) {
    // Cache-First strategy: serve from cache, fallback to network and dynamic cache
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(event.request).then((networkResponse) => {
          if (!networkResponse || networkResponse.status !== 200) {
            return networkResponse;
          }

          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });

          return networkResponse;
        });
      })
    );
  } else {
    // Network-First / Stale-While-Revalidate for document pages (like /, /convert, /compress)
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          // Update cache with the fresh page
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // If offline, serve from cache
          return caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
              return cachedResponse;
            }
            // If the route is not cached directly, fallback to home/root page
            if (event.request.headers.get("accept").includes("text/html")) {
              return caches.match("/");
            }
          });
        })
    );
  }
});
