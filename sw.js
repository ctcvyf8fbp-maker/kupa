const CACHE = "kupa-v4-1";
const SHELL = ["./", "index.html", "firebase-config.js", "warranty.js", "extras.js", "logo.svg", "manifest.webmanifest", "icon-180.png", "icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isFont = url.host.endsWith("googleapis.com") || url.host.endsWith("gstatic.com");
  if (url.origin !== location.origin && !isFont) return;
  // network first for the page itself so updates arrive; cache first for everything else
  if (req.mode === "navigate" || url.origin === location.origin) {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(req.mode === "navigate" ? "index.html" : req, c)); return r; }).catch(() => caches.match(req.mode === "navigate" ? "index.html" : req)));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === "opaque") { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(req, c)); } return r; })));
});
