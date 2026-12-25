// Network-first service worker: always try for fresh data/code, fall back to
// the last cached copy when offline. Bump VERSION to drop old caches.
const VERSION = "v2";
const CACHE = `weather-${VERSION}`;
const DATA = `weather-data-${VERSION}`;
// Every city and day has its own addresses, so the data cache is kept to the
// most recent answers: enough for the last few places.
const MAX_DATA = 40;
const SHELL = ["/", "/index.html", "/dautel.css", "/fonts.css", "/style.css", "/theme.js", "/app.js",
  "/manifest.webmanifest", "/fonts/manrope-latin-wght-normal.woff2", "/fonts/jetbrains-mono-latin-wght-normal.woff2",
  "/icons/icon.svg", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== DATA).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function store(request, res) {
  const url = new URL(request.url);
  if (url.origin === self.location.origin) return (await caches.open(CACHE)).put(request, res);
  if (url.pathname.endsWith("/stations.json")) return; // the page keeps its own trimmed copy
  const cache = await caches.open(DATA);
  await cache.delete(request); // re-added at the end, so the oldest are first
  await cache.put(request, res);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_DATA)).map((k) => cache.delete(k)));
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || !request.url.startsWith("http")) return;
  e.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) e.waitUntil(store(request, res.clone()).catch(() => {}));
        return res;
      })
      .catch(() => caches.match(request, { ignoreVary: true })
        .then((hit) => hit || (request.mode === "navigate" ? caches.match("/index.html") : Response.error())))
  );
});
