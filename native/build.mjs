// Puts the site into the iPhone app: copies the same files Cloudflare serves into www/, then
// "cap sync" copies them into the Xcode project (ios/App/App/public) together with the plugin list.
// Run from this folder:  npm ci && node build.mjs   (Node 20 or later)
// Left out: sw.js (no service worker inside the app) and the server code.
import { cpSync, rmSync, mkdirSync, readdirSync, existsSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const site = join(here, "..");
const www = join(here, "www");
const SKIP = new Set(["sw.js"]);

rmSync(www, { recursive: true, force: true });
mkdirSync(www);
for (const f of readdirSync(site)) {
  if (/\.(html|js|css|png|svg|webmanifest)$/.test(f) && !SKIP.has(f)) cpSync(join(site, f), join(www, f));
}
cpSync(join(site, "vendor"), join(www, "vendor"), { recursive: true });

execSync("npx cap sync ios", { cwd: here, stdio: "inherit" });

// a quick check that the app has what it needs
const pub = join(here, "ios/App/App/public");
for (const f of ["index.html", "native.js", "push.js", "app.js", "legal.html"]) {
  if (!existsSync(join(pub, f))) throw new Error("missing in the app: " + f);
}
const conf = JSON.parse(readFileSync(join(here, "ios/App/App/capacitor.config.json"), "utf8"));
for (const p of ["LocalNotificationsPlugin", "AppPlugin"]) {
  if (!(conf.packageClassList || []).includes(p)) throw new Error("plugin not in the app: " + p);
}
console.log("ready:", readdirSync(pub).length, "files in ios/App/App/public");
