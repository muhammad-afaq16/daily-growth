/*
 * Retires the offline service worker that earlier versions of the app
 * installed. Browsers that still have it check this URL for updates; this
 * version deletes its cache, unregisters itself and reloads open tabs, so
 * they load the current app from the network.
 *
 * Nothing registers this file. Safe to delete once no browser could still
 * have the old worker.
 */
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith("mdg-")).map((key) => caches.delete(key)));
      await self.registration.unregister();
      const tabs = await self.clients.matchAll({ type: "window" });
      for (const tab of tabs) tab.navigate(tab.url);
    })()
  );
});
