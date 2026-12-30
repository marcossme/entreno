// Guarda la app entera en el móvil para que funcione sin conexión.
// VERSION y ARCHIVOS los escribe herramientas/version.mjs: no se editan a mano.
const VERSION = 'a7a98a14f3';
const ARCHIVOS = ["./","css/app.css","fuentes/archivo.woff2","iconos/icono-180.png","iconos/icono-192.png","iconos/icono-512.png","index.html","js/almacen.js","js/app.js","js/copia.js","js/datos.js","js/entreno.js","js/estado.js","js/fuerza.js","js/graficas.js","js/planificador.js","js/progresion.js","js/vistas.js","manifest.webmanifest"];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(`entreno-${VERSION}`)
    .then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))));
});
self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('entreno-') && k !== `entreno-${VERSION}`).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', (ev) => { if (ev.data === 'activar') self.skipWaiting(); });
self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.origin !== location.origin) return;
  ev.respondWith((async () => {
    const c = await caches.open(`entreno-${VERSION}`);
    const guardado = await c.match(ev.request.mode === 'navigate' ? './' : ev.request, { ignoreSearch: true });
    return guardado || fetch(ev.request);
  })());
});
