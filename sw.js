// Copie locale de l'app, pour l'ouvrir hors connexion. La ligne suivante est écrite par outils/version.mjs.
const V = 'atm-e2fa197551', FICHIERS = ["./","style.css","manifest.webmanifest","js/app.js","js/calculs.js","js/dessins.js","js/donnees.js","js/importer.js","js/synchro.js","js/taux.js","donnees/figtree-latin-300-normal.woff2","donnees/figtree-latin-400-normal.woff2","donnees/figtree-latin-500-normal.woff2","donnees/figtree-latin-600-normal.woff2","donnees/modele.xlsx","donnees/titre.woff2","icones/bocal-180.png","icones/bocal-192.png","icones/bocal-512.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FICHIERS.map(u => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
// All Things Food partage la même adresse : on ne touche qu'aux copies « atm- »
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('atm-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => await c.match(e.request.mode === 'navigate' ? './' : e.request) || fetch(e.request)));
});
