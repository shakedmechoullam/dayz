/* Dayz service worker: keeps the app working offline once it has been opened.
   Bump VERSION whenever app files change so phones pick up the update. */
const VERSION = 'dayz-v0.2.0';
const SHELL = [
  './', './index.html', './css/styles.css',
  './js/data.js', './js/store.js', './js/ai.js', './js/config.js', './js/cloud.js', './js/app.js',
  './manifest.json', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png',
];
const LIB_CACHE = 'dayz-libs'; // fonts + the Supabase library from the CDN

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== LIB_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fonts and the Supabase library: network first, cached copy when offline.
  if (['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'].includes(url.hostname)) {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(LIB_CACHE).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req))
    );
    return;
  }
  // Never cache Supabase API / login traffic.
  if (url.origin !== location.origin) return;

  // App files: network first so updates arrive, cache when offline.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && !url.search) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
