const CACHE = "kupa-v5";
const SHELL = ["./", "index.html", "firebase-config.js", "warranty.js", "extras.js", "logo.svg", "manifest.webmanifest", "icon-180.png", "icon-192.png"];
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
  const isFont = url.host.endsWith("googleapis.com") || url.host.endsWith("gstatic.com");
  if (url.origin !== location.origin && !isFont) return;
  if (req.mode === "navigate" || url.origin === location.origin) {
    // App files: always ask the server first ("no-cache" revalidates instead of trusting
    // GitHub's 10-minute cache), and fall back to the saved copy only when offline.
    const key = req.mode === "navigate" ? "index.html" : req;
    e.respondWith(
      fetch(req, { cache: "no-cache" })
        .then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(key, c)); } return r; })
        .catch(() => caches.match(key, { ignoreSearch: true }))
    );
    return;
  }
  // Fonts: cache first, they never change.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === "opaque") { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(req, c)); } return r; })));
});
