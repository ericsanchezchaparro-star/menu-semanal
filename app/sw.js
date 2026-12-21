// Caché primero: la app funciona sin conexión dentro del súper.
const VERSION = "menu-semanal-v6";
const ARCHIVOS = [
  "./", "index.html", "app.css", "app.js", "planificador.js", "trabajador.js", "datos.json", "manifest.webmanifest",
  "iconos/icono.svg", "iconos/icono-180.png", "iconos/icono-192.png", "iconos/icono-512.png",
  "fuentes/barlow-condensed-600-latin.woff2", "fuentes/barlow-condensed-600-latin-ext.woff2",
  "fuentes/barlow-condensed-800-latin.woff2", "fuentes/barlow-condensed-800-latin-ext.woff2",
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
