// Al publicar cambios, subir este número para que los teléfonos reciban la versión nueva.
const VERSION = 'ganancia-real-1.2';
const ARCHIVOS = ['./', 'index.html', 'estilo.css', 'calculo.js', 'pdf.js', 'app.js', 'manifest.webmanifest', 'icono-180.png', 'icono-192.png', 'icono-512.png'];
// La versión nueva se descarga al abrir y se ve la próxima vez que se abra la app
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('ganancia-real-') && k !== VERSION).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
