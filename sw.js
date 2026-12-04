// MY VENDOR service worker: keeps the app shell available offline.
// Data always comes live from Firestore (other origins are never cached here).
const CACHE = "myvendor-v10";
const SHELL = [
  "/", "/index.html", "/css/style.css", "/manifest.webmanifest",
  "/js/app.js", "/js/ui.js", "/js/data.js", "/js/firebase.js",
  "/js/views/landing.js", "/js/views/auth.js", "/js/views/dashboard.js", "/js/views/vendors.js", "/js/views/products.js",
  "/js/views/stock.js", "/js/views/payments.js", "/js/views/reports.js", "/js/views/pos.js", "/js/views/settings.js", "/js/views/admin.js",
  "/icons/icon-192.png", "/icons/icon-512.png", "/img/duitnow-qr.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Network first so a new deploy shows up straight away; fall back to cache offline.
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("/index.html")))
  );
});
