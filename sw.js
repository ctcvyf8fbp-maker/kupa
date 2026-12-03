const CACHE = "kupa-v6";
const SHELL = ["./", "index.html", "app.js", "firebase-config.js", "warranty.js", "extras.js", "fonts.css",
  "vendor/fonts/rubik-hebrew.woff2", "vendor/fonts/rubik-latin.woff2", "vendor/fonts/heebo-hebrew.woff2", "vendor/fonts/heebo-latin.woff2",
  "legal.html", "logo.svg", "manifest.webmanifest", "icon-180.png", "icon-192.png"];
self.addEventListener("install", e => {
  // "reload" skips the browser's HTTP cache, so a new version never installs old files
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Firebase SDK files (only used by the shared household) have the version in their address, so they never change
  const isSdk = url.host === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/");
  if (url.origin !== location.origin && !isSdk) return;
  if (url.origin === location.origin) {
    // App files: always ask the server first ("no-cache" revalidates instead of trusting
    // GitHub's 10-minute cache), and fall back to the saved copy only when offline.
    // Pages are saved under their own address (without ?query), so the app and legal.html never mix.
    const key = req.mode === "navigate" ? (url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname) : req;
    e.respondWith(
      fetch(req, { cache: "no-cache" })
        .then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(key, c)); } return r; })
        .catch(() => caches.match(key, { ignoreSearch: true }))
    );
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(req, c)); } return r; })));
});
