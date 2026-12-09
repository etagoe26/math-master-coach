// Offline support: cache the whole app on first visit. Network first (so updates show up right away),
// falling back to the cache when the tablet is offline.
const VERSION = "math-master-v6";
const FILES = [
  "./", "index.html", "manifest.webmanifest", "css/styles.css",
  "js/app.js", "js/check5.js", "js/checker.js", "js/coach.js", "js/conference.js", "js/format.js", "js/install.js", "js/quiz.js", "js/search.js", "js/testme.js", "js/ink.js", "js/ladder.js", "js/lock.js",
  "js/numpad.js", "js/question.js", "js/report.js", "js/session.js", "js/skills.js", "js/store.js", "js/visuals.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    // "no-cache" = always ask the server whether a file changed, so old and new app files never get mixed.
    fetch(e.request, { cache: "no-cache" })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html"))),
  );
});
