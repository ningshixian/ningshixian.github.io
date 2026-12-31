const CACHE = "rehab-v9";
const ASSETS = ["./", "./index.html", "./assets/main.js", "./assets/main.css", "./manifest.webmanifest", "./assets/a0.js", "./assets/a1.js", "./assets/a2.js", "./assets/a3.js", "./assets/a4.js", "./assets/a5.js", "./assets/a6.js", "./assets/a7.js", "./assets/a8.js", "./assets/a9.js", "./assets/a10.js"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match("./index.html")))
  );
});
