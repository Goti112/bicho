// Sin conexión: la página se pide siempre a la red y, si no hay, sale la guardada. Los archivos llevan huella en el nombre y no cambian.
// Se conserva también la versión anterior: puede seguir abierta en otra pestaña y pedir los suyos.
const BOX = 'bicho-' + '__ID__', LIST = ['__LIST__'];
self.addEventListener('install', e => e.waitUntil(caches.open(BOX).then(b => b.addAll(LIST)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('bicho-') && k !== BOX).slice(0, -1).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('./', { ignoreVary: true })));
  else e.respondWith(caches.match(e.request, { ignoreVary: true }).then(hit => hit || fetch(e.request)));
});
