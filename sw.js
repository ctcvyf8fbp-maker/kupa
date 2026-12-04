const CACHE = "kupa-v11";
const SHELL = ["./", "index.html", "app.js", "firebase-config.js", "warranty.js", "extras.js", "charges.js", "scan.js", "report.js", "push.js", "native.js", "fonts.css",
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
  // the reminders server (notifications): never from the saved copy
  if (url.origin === location.origin && url.pathname.includes("/api/")) return;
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

/* Reminder notifications (see push.js). The server sends what the app encrypted on this device;
   the key is only here (in IndexedDB), so the server can't read the reminders. */
const unb64 = s => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(s + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0)); };
const pushKey = () => new Promise(res => {
  let r; try { r = indexedDB.open("kupa-push", 1); } catch (e) { res(null); return; }
  r.onupgradeneeded = () => r.result.createObjectStore("kv");
  r.onerror = () => res(null);
  r.onsuccess = () => {
    const db = r.result;
    try { const g = db.transaction("kv").objectStore("kv").get("k"); g.onsuccess = () => { db.close(); res(g.result || null); }; g.onerror = () => { db.close(); res(null); }; }
    catch (e) { db.close(); res(null); }
  };
});
async function openReminder(d) {
  const raw = await pushKey(); if (!raw || !d) return null;
  const bytes = unb64(d); if (bytes.length < 29) return null;
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  return JSON.parse(new TextDecoder().decode(plain));
}
self.addEventListener("push", e => {
  e.waitUntil((async () => {
    let m = null;
    try { m = await openReminder(e.data ? e.data.text() : ""); } catch (err) { m = null; }
    const str = (v, n) => typeof v === "string" ? v.slice(0, n) : "";
    // a notification is always shown (phones stop the messages of an app that shows none)
    await self.registration.showNotification(str(m && m.t, 120) || "קופה קטנה", {
      body: str(m && m.b, 300) || "יש לכם תזכורת חדשה",
      tag: str(m && m.g, 60) || undefined,
      data: { go: str(m && m.go, 40) },
      icon: "icon-192.png", lang: "he", dir: "rtl"
    });
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const go = (e.notification.data && e.notification.data.go) || "";
  const app = new URL("./", self.registration.scope);
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    const win = list.find(c => { const u = new URL(c.url); return u.origin === app.origin && (u.pathname === app.pathname || u.pathname === app.pathname + "index.html"); });
    if (win) { if (go) win.postMessage({ kupa: "go", go }); return win.focus().catch(() => self.clients.openWindow(app.href)); }
    return self.clients.openWindow(app.href + (go ? "#go=" + encodeURIComponent(go) : ""));
  }));
});
