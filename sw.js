const CACHE = "konu-kalesi-v9";
const FILES = [
  "./",
  "./index.html",
  "./gizlilik.html",
  "./css/style.css",
  "./js/app.js",
  "./js/questions.js",
  "./js/generator.js",
  "./js/school.js",
  "./js/curriculum.js",
  "./js/auth.js",
  "./manifest.json",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(FILES.map((file) => cache.add(file).catch(() => undefined)))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
