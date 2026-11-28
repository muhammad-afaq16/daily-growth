/*
 * My Daily Growth — service worker (generated at build time; do not edit out/sw.js).
 *
 * Strategy: the whole static app is precached on install, so every page opens
 * offline. Requests are served cache-first (the files are versioned per build);
 * anything not precached goes to the network. A new deploy produces a new
 * VERSION → new cache; the page offers "Reload" to switch over.
 *
 * Your data is never here: it lives in IndexedDB, untouched by this cache.
 */
const VERSION = "__VERSION__";
const PRECACHE = __PRECACHE__;
const CACHE = `mdg-${VERSION}`;
const FALLBACK_PAGE = "/dashboard";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Fetch individually so one odd file (e.g. a host quirk) can't block the rest.
      const results = await Promise.allSettled(
        PRECACHE.map(async (url) => {
          const response = await fetch(url, { cache: "reload" });
          if (!response.ok) throw new Error(`${url}: ${response.status}`);
          await cache.put(url, response);
        })
      );
      const failed = results.filter((r) => r.status === "rejected");
      if (failed.length) console.warn(`[sw] ${failed.length} files not precached`, failed);
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith("mdg-") && key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

// The page asks the waiting worker to take over when the user taps "Reload".
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : "/";
        const cached = (await cache.match(path)) || (await cache.match(`${path}.html`));
        if (cached) return cached;
        try {
          return await fetch(request);
        } catch {
          return (await cache.match(FALLBACK_PAGE)) || Response.error();
        }
      })()
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // Next.js adds ?_rsc=… to navigation payload requests; the file is the same.
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      return fetch(request);
    })()
  );
});
