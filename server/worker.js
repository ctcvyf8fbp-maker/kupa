// Kupa: reminder notifications (Web Push). A small Worker next to the static site.
//
// Notifications are optional. For each device that turns them on, the server keeps only:
//   - the push address that the phone's browser got from its push service (Apple, Google, Mozilla
//     or Microsoft), with the keys to encrypt messages to it,
//   - a hash of a random code that the device made, so that only that device can change its list,
//   - the coming reminders, each with its time. The device encrypts every reminder before sending it,
//     with a key that never leaves the device, so this server can't read them. It only passes each
//     one on, at its time, to the push address.
// A reminder is deleted once sent. "Off" deletes everything right away, and a device that doesn't
// connect for 90 days is forgotten.
//
// Files that exist are served directly by Cloudflare; this Worker gets the /api/ addresses (and
// hands anything else back to the static files).

const DAY = 864e5;
const KEEP = 90 * DAY;            // forget a device that hasn't connected for this long
const LATE = 6 * 3600e3;          // a reminder this late (a long outage) is dropped instead of sent
const TTL = 12 * 3600;            // how long the push service may hold a message for a phone that's off
const MAX_ITEMS = 150, MAX_D = 1500, MAX_BODY = 300000;
// push services that browsers use; anything else is refused, so the server never posts elsewhere
const HOSTS = /^(?:[a-z0-9-]+\.)*(?:push\.apple\.com|fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

const enc = new TextEncoder();
export const b64u = buf => {
  const a = new Uint8Array(buf); let s = "";
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const unb64u = s => {
  s = String(s).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
};
const cat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
});
const sha = async s => b64u(await crypto.subtle.digest("SHA-256", enc.encode(s)));

/* ---------- Web Push message encryption (RFC 8291, aes128gcm) ---------- */
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}
// fixed: { as: key pair, salt } only for checking against the RFC's example
export async function encryptPush(plain, uaPub, auth, fixed) {
  const as = fixed ? fixed.as : await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const ua = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: ua }, as.privateKey, 256));
  const salt = fixed ? fixed.salt : crypto.getRandomValues(new Uint8Array(16));
  const ikm = await hkdf(auth, secret, cat(enc.encode("WebPush: info\0"), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  // one record: the message, then 0x02 (= last record)
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(plain, new Uint8Array([2]))));
  const head = new Uint8Array(21 + asPub.length);
  head.set(salt); new DataView(head.buffer).setUint32(16, 4096); head[20] = asPub.length; head.set(asPub, 21);
  return cat(head, ct);
}

/* ---------- the server's own key pair (VAPID, RFC 8292) ---------- */
let VAPID = null;
async function vapid(env) {
  if (VAPID) return VAPID;
  const r = await env.KEYS.get(env.KEYS.idFromName("vapid")).fetch("https://keys/");
  const k = await r.json();
  const priv = await crypto.subtle.importKey("jwk", k.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  VAPID = { pub: k.pub, priv };
  return VAPID;
}
export async function vapidJwt(aud, sub, priv, now = Date.now()) {
  const part = o => b64u(enc.encode(JSON.stringify(o)));
  const data = part({ typ: "JWT", alg: "ES256" }) + "." + part({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub });
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, priv, enc.encode(data));
  return data + "." + b64u(sig);
}
// site: this site's address, which push services may use to contact whoever runs the server
export async function sendPush(env, sub, site, payload) {
  const keys = await vapid(env);
  const body = await encryptPush(enc.encode(payload), unb64u(sub.p256dh), unb64u(sub.auth));
  const jwt = await vapidJwt(new URL(sub.endpoint).origin, site, keys.priv);
  let r;
  try {
    r = await fetch(sub.endpoint, {
      method: "POST", body,
      headers: { TTL: String(TTL), Urgency: "normal", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", Authorization: `vapid t=${jwt}, k=${keys.pub}` }
    });
  } catch (e) { return { ok: false, status: 0, reason: "network" }; }
  const reason = r.ok ? "" : (await r.text().catch(() => "")).slice(0, 200);
  return { ok: r.ok, status: r.status, reason, gone: r.status === 404 || r.status === 410 };
}

/* ---------- checking what a device sends ---------- */
export function cleanSub(s, env) {
  if (!s || typeof s !== "object" || typeof s.endpoint !== "string" || s.endpoint.length > 1200) return null;
  let u; try { u = new URL(s.endpoint); } catch { return null; }
  const real = u.protocol === "https:" && !u.port && !u.username && !u.password && HOSTS.test(u.hostname);
  // TEST_PUSH_HOST is set only when testing on a computer, never on the live site
  const test = !!(env && env.TEST_PUSH_HOST) && u.host === env.TEST_PUSH_HOST && u.protocol === "http:";
  if (!real && !test) return null;
  const k = s.keys || {};
  let p, a; try { p = unb64u(k.p256dh); a = unb64u(k.auth); } catch { return null; }
  if (p.length !== 65 || p[0] !== 4 || a.length !== 16) return null;
  return { endpoint: s.endpoint, p256dh: k.p256dh, auth: k.auth };
}
const okD = d => typeof d === "string" && d.length > 0 && d.length <= MAX_D && /^[A-Za-z0-9_-]+$/.test(d);
export function cleanItems(a, now = Date.now()) {
  if (!Array.isArray(a) || a.length > MAX_ITEMS) return null;
  const out = [];
  for (const x of a) {
    if (!x || typeof x.at !== "number" || !Number.isFinite(x.at) || !okD(x.d)) return null;
    if (x.at < now - DAY || x.at > now + 400 * DAY) continue;
    out.push({ at: Math.round(x.at), d: x.d });
  }
  return out.sort((p, q) => p.at - q.at);
}

/* ---------- the Worker ---------- */
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try { return await api(req, env, url); }
    catch (e) { return json({ error: "server" }, 500); }
  }
};
async function api(req, env, url) {
  if (url.pathname === "/api/push/key") {
    if (req.method !== "GET") return json({ error: "method" }, 405);
    return json({ key: (await vapid(env)).pub });
  }
  const op = { "/api/push/sync": "sync", "/api/push/test": "test", "/api/push/off": "off" }[url.pathname];
  if (!op) return json({ error: "not found" }, 404);
  if (req.method !== "POST") return json({ error: "method" }, 405);
  // only the app itself calls these
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return json({ error: "origin" }, 403);
  if (+(req.headers.get("content-length") || 0) > MAX_BODY) return json({ error: "size" }, 413);
  const text = await req.text();
  if (text.length > MAX_BODY) return json({ error: "size" }, 413);
  let b; try { b = JSON.parse(text); } catch { return json({ error: "json" }, 400); }
  if (!b || typeof b.id !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(b.id) || typeof b.tok !== "string" || !/^[A-Za-z0-9_-]{32,128}$/.test(b.tok))
    return json({ error: "id" }, 400);
  const box = env.BOX.get(env.BOX.idFromName(b.id));
  return box.fetch("https://box/" + op, { method: "POST", body: JSON.stringify({ ...b, site: url.origin }) });
}

/* ---------- one device: its push address and its coming reminders ---------- */
export class PushBox {
  constructor(state, env) { this.state = state; this.s = state.storage; this.env = env; }
  async fetch(req) {
    const op = new URL(req.url).pathname.slice(1);
    const b = await req.json();
    const tok = await sha(b.tok);
    const known = await this.s.get("tok");
    if (known && known !== tok) return json({ error: "auth" }, 403);
    if (op === "off") { await this.forget(); return json({ ok: true }); }
    if (op === "sync") {
      const sub = cleanSub(b.sub, this.env); if (!sub) return json({ error: "sub" }, 400);
      const items = cleanItems(b.items); if (!items) return json({ error: "items" }, 400);
      const v = ((await this.s.get("v")) || 0) + 1;
      await this.s.put({ tok, sub, items, site: b.site, seen: Date.now(), v });
      await this.arm();
      const err = await this.s.get("err");
      return json({ ok: true, n: items.length, err: err || null });
    }
    if (op === "test") {
      if (!known) return json({ error: "none" }, 404);
      if (!okD(b.d)) return json({ error: "d" }, 400);
      if (Date.now() - ((await this.s.get("tested")) || 0) < 8000) return json({ error: "wait" }, 429);
      await this.s.put("tested", Date.now());
      const m = await this.s.get(["sub", "site"]);
      const r = await sendPush(this.env, m.get("sub"), m.get("site"), b.d);
      if (r.gone) { await this.forget(); return json({ ok: false, status: r.status, gone: true }); }
      if (r.ok) await this.s.delete("err"); else await this.s.put("err", { at: Date.now(), status: r.status, reason: r.reason });
      return json({ ok: r.ok, status: r.status, reason: r.reason });
    }
    return json({ error: "op" }, 404);
  }
  async forget() { await this.s.deleteAlarm(); await this.s.deleteAll(); }
  async arm() {
    const m = await this.s.get(["items", "seen"]);
    if (!m.get("seen")) return;
    let next = m.get("seen") + KEEP;
    for (const it of m.get("items") || []) if (it.at < next) next = it.at;
    await this.s.setAlarm(Math.max(next, Date.now() + 1000));
  }
  async alarm() {
    const m = await this.s.get(["sub", "site", "items", "seen", "v"]);
    const sub = m.get("sub"), now = Date.now();
    if (!sub || now - (m.get("seen") || 0) > KEEP) { await this.forget(); return; }
    const keep = []; let sent = 0;
    for (const it of m.get("items") || []) {
      if (it.at > now + 5000) { keep.push(it); continue; }
      if (now - it.at > LATE) continue;
      if (sent >= 20) { keep.push(it); continue; }   // the rest go out a second later
      sent++;
      let r;
      try { r = await sendPush(this.env, sub, m.get("site"), it.d); } catch (e) { r = { ok: false, status: 0, reason: "error" }; }
      if (r.gone) { await this.forget(); return; }   // notifications were turned off on the phone
      if (r.ok) { await this.s.delete("err"); continue; }
      await this.s.put("err", { at: now, status: r.status, reason: r.reason });
      // busy or unreachable push service: try again in 15 minutes, up to 3 times
      if ((r.status === 0 || r.status === 429 || r.status >= 500) && (it.n || 0) < 3) keep.push({ ...it, at: now + 15 * 60e3, n: (it.n || 0) + 1 });
    }
    // the device may have sent a new list while the messages were going out: then that one stays
    if ((await this.s.get("v")) === m.get("v")) await this.s.put("items", keep.sort((p, q) => p.at - q.at));
    await this.arm();
  }
}

/* ---------- the server's key pair, made once and kept ---------- */
export class PushKeys {
  constructor(state) { this.state = state; }
  async fetch() {
    let k = await this.state.storage.get("vapid");
    if (!k) await this.state.blockConcurrencyWhile(async () => {
      k = await this.state.storage.get("vapid");
      if (k) return;
      const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      const j = await crypto.subtle.exportKey("jwk", pair.privateKey);
      k = { pub: b64u(await crypto.subtle.exportKey("raw", pair.publicKey)), jwk: { kty: j.kty, crv: j.crv, x: j.x, y: j.y, d: j.d } };
      await this.state.storage.put("vapid", k);
    });
    return json(k);
  }
}
