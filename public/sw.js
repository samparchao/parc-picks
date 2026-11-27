const cacheName = 'parc-tv-shell-v6';
const shell = [
  '/',
  '/app.js',
  '/onboarding.js',
  '/style.css',
  '/decision-photos.jpg',
  '/icon.svg?v=parc-picks-1',
  '/icon-192.png?v=parc-picks-1',
  '/icon-512.png?v=parc-picks-1',
  '/manifest.webmanifest',
];
const shellUrls = new Set(shell.map((path) => new URL(path, self.location.origin).href));
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(shell))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key.startsWith('parc-tv-shell-') && key !== cacheName)
              .map((key) => caches.delete(key)),
          ),
        ),
      self.clients.claim(),
    ]),
  );
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !shellUrls.has(event.request.url)) return;
  event.respondWith(
    fetch(event.request)
      .then(async (response) => {
        if (response.ok) {
          await caches
            .open(cacheName)
            .then((cache) => cache.put(event.request, response.clone()))
            .catch(() => {});
        }
        return response;
      })
      .catch(async () => (await caches.match(event.request)) ?? Response.error()),
  );
});
