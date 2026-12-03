const CACHE = "kupa-v9";
const SHELL = ["./", "index.html", "app.js", "firebase-config.js", "warranty.js", "extras.js", "charges.js", "scan.js", "report.js", "fonts.css",
  "vendor/fonts/rubik-hebrew.woff2", "vendor/fonts/rubik-latin.woff2", "vendor/fonts/heebo-hebrew.woff2", "vendor/fonts/heebo-latin.woff2",
  "legal.html", "logo.svg", "manifest.webmanifest", "icon-180.png", "icon-192.png"];
// Some hosts redirect (for example /index.html to /). A saved copy of a redirected answer can't be
// served for a page, so save a plain copy of it instead.
const plain = r => r.redirected
  ? r.blob().then(b => new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers }))
  : Promise.resolve(r);
self.addEventListener("install", e => {
  // "reload" skips the browser's HTTP cache, so a new version never installs old files
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u =>
    fetch(new Request(u, { cache: "reload" })).then(r => { if (!r.ok) throw new Error("missing " + u); return plain(r).then(p => c.put(u, p)); })
  ))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  // "Share" from a text message on Android (see share_target in the manifest). The message is handed
  // to the app after "#", inside the phone, so it never reaches the web server.
  if (req.method === "POST" && url.origin === location.origin && url.pathname.endsWith("/share-in")) {
    e.respondWith(req.formData().catch(() => null).then(f => {
      const get = k => (f && f.get(k) ? String(f.get(k)) : "");
      const text = [get("text"), get("url")].filter(Boolean).join("\n").slice(0, 6000);
      const to = new URL("./", self.registration.scope);
      to.hash = "sms=" + encodeURIComponent(text) + (get("title") ? "&from=" + encodeURIComponent(get("title").slice(0, 80)) : "");
      return Response.redirect(to.href, 303);
    }));
    return;
  }
  if (req.method !== "GET") return;
  // Firebase SDK files (only used by the shared household) have the version in their address, so they never change
  const isSdk = url.host === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/");
  if (url.origin !== location.origin && !isSdk) return;
  // The receipt scanner's engine and language files (several MB, downloaded on the first scan) never
  // change, so the saved copy is used first and scanning works offline too.
  if (url.origin === location.origin && url.pathname.includes("/vendor/ocr/")) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(req, c)); } return r; })));
    return;
  }
  if (url.origin === location.origin) {
    // App files: always ask the server first ("no-cache" revalidates instead of trusting
    // the host's short cache), and fall back to the saved copy only when offline.
    // Pages are saved under their own address (without ?query), so the app and legal.html never mix.
    const key = req.mode === "navigate" ? (url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname) : req;
    e.respondWith(
      fetch(req, { cache: "no-cache" })
        .then(r => { if (r.ok) { const c = r.clone(); plain(c).then(p => caches.open(CACHE).then(ca => ca.put(key, p))); } return r; })
        .catch(() => caches.match(key, { ignoreSearch: true }).then(hit => hit || (req.mode === "navigate" ? caches.match("index.html") : undefined)))
    );
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(req, c)); } return r; })));
});
