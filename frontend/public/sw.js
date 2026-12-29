// Clean-up service worker. It stores nothing and intercepts no requests.
//
// Earlier versions of this file kept copies of pages, code and images in the
// browser and served those copies before the live site. The cache name never
// changed, so returning visitors could see an outdated design, especially on a
// weak connection. Browsers that still run that version pick up this file on
// their next visit: it deletes every stored copy and reloads open tabs once, so
// they show the current site. First-time visitors have nothing to delete, so
// their page is not reloaded.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.clients.claim();
      if (keys.length === 0) return;
      const windows = await self.clients.matchAll({ type: "window" });
      // Do not wait for the reloads: a page load waits for activation to finish,
      // so awaiting them here would leave the tab hanging.
      for (const client of windows) client.navigate(client.url).catch(() => undefined);
    })(),
  );
});
