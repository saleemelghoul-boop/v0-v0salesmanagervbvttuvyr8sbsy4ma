const CACHE_NAME = "sales-manager-v2"
const STATIC_ASSETS = ["/manifest.json"]

// Install event - cache only static assets
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)))
  self.skipWaiting()
})

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName)
          }
        }),
      )
    }),
  )
  self.clients.claim()
})

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return
  }

  const url = new URL(event.request.url)

  // Skip caching for Supabase API calls and other dynamic content
  if (
    url.hostname.includes("supabase") ||
    url.pathname.includes("/api/") ||
    url.pathname.includes("/rest/") ||
    url.search.includes("select=") ||
    url.hostname !== self.location.hostname
  ) {
    // Network only for API calls - no caching
    return
  }

  // For static assets only, use cache-first strategy
  if (STATIC_ASSETS.some((asset) => url.pathname.endsWith(asset))) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        return cached || fetch(event.request)
      }),
    )
  }
})
