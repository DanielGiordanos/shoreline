// Kura on shoreline.pravix.app — keeps the app and its engine on this device so it opens fast and without a connection.
// Inventory data never enters CacheStorage: it lives in Firebase and in this browser's IndexedDB copy.
const VERSION = 'kura-web-d89cc3cebc';   // PVX-N818
const ENGINE = 'kura-engine-0.27.7';              // Pyodide files never change for a given version
const SCOPE = new URL('./', self.location).pathname;
const SHELL = ["./", "index.html", "py/backend/connectors.py?v=14284a91d4", "py/backend/controlled.py?v=14284a91d4", "py/backend/core.py?v=14284a91d4", "py/backend/init.py?v=14284a91d4", "py/backend/kits.py?v=14284a91d4", "py/backend/planning.py?v=14284a91d4", "py/backend/purchasing.py?v=14284a91d4", "py/backend/security.py?v=14284a91d4", "py/backend/server.py?v=14284a91d4", "py/backend/web.py?v=14284a91d4", "py/backend/workflows.py?v=14284a91d4", "src/api.js?v=70f71e72b4", "src/app.css?v=14284a91d4", "src/app.js?v=9564047f06", "src/area-icons.js?v=14284a91d4", "src/assume.js?v=0055bf67ca", "src/brief-push.js?v=d19af3bb21", "src/camera.js?v=0b632d1be7", "src/controlled-ui.js?v=03603dcea2", "src/insights.css?v=14284a91d4", "src/insights.js?v=ec7fbbeea9", "src/iso.js?v=14284a91d4", "src/kit.js?v=321b28c5ff", "src/kits-ui.js?v=af0e015e01", "src/label-reader.js?v=0f6d2b2758", "src/look.css?v=f227302370", "src/nav.js?v=4d23fa691a", "src/numbers.js?v=8dcf675b4b", "src/overview-scene.js?v=14284a91d4", "src/overview.css?v=14284a91d4", "src/overview.js?v=75a77ce923", "src/planning-ui.js?v=5fedf8ea75", "src/purchasing-ui.js?v=d21510e9e0", "src/qr.js?v=f9707c2642", "src/search.js?v=637c35ed6a", "src/find.js?v=bf6a817cbb", "src/theme/components.css?v=14284a91d4", "src/theme/product.css?v=14284a91d4", "src/theme/tokens.css?v=14284a91d4", "src/ui/components.js?v=ac5b75b7b3", "src/ui/icons.js?v=106750e42a", "src/web/engine-worker.js?v=14284a91d4", "src/web/kura-web.js?v=d347021e22", "src/words.js?v=13d29ba932", "assets/logo-logo-dark.png", "assets/logo-logo-light.png", "assets/pvx-icon-plogo-dark.png", "assets/pvx-icon-plogo-light.png", "assets/pvx-mark-plogo-dark.png", "assets/pvx-mark-plogo-light.png", "assets/theme-dark.png", "assets/theme-light.png", "icons/kura-180.png", "icons/kura-192.png", "icons/kura-512.png", "src/scene/kura-area-scene.js", "src/scene/three.module.min.js", "src/vendor/qrcode-generator-2.0.4.esm.js", "src/vendor/zxing-0.21.3.min.js", "manifest.webmanifest"].map(p => SCOPE + p);
const FIREBASE_JS = /^\/assets\/vendor\/firebase-10\.12\.5\//;   // PVX-N803: the site's own copy (it was Google's)
const ENGINE_FILES = ["pyodide/pyodide.js", "pyodide/pyodide.asm.js", "pyodide/pyodide.asm.wasm", "pyodide/python_stdlib.zip", "pyodide/pyodide-lock.json", "pyodide/sqlite3-1.0.0-cp312-cp312-pyodide_2024_0_wasm32.whl"].map(p => SCOPE + p);
async function keepEngine() { const c = await caches.open(ENGINE); for (const f of ENGINE_FILES) if (!(await c.match(f))) await c.add(f); }
self.addEventListener('install', e => e.waitUntil(Promise.all([caches.open(VERSION).then(c => c.addAll(SHELL)), keepEngine()]).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys
  .filter(k => (k.startsWith('kura-web-') && k !== VERSION) || (k.startsWith('kura-engine-') && k !== ENGINE)).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && url.pathname.startsWith(SCOPE + 'pyodide/')) {        // cache first: large and fixed
    e.respondWith(caches.open(ENGINE).then(async c => (await c.match(req, { ignoreSearch: true })) || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  const shell = url.origin === self.location.origin && url.pathname.startsWith(SCOPE);
  if (!shell && !(url.origin === self.location.origin && FIREBASE_JS.test(url.pathname))) return;                                            // Firestore traffic is never cached
  e.respondWith(fetch(req).then(r => { if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return r; })
    .catch(() => caches.match(req, { ignoreSearch: url.pathname.endsWith('.py') }).then(r => r || (req.mode === 'navigate' ? caches.match(SCOPE + 'index.html') : Response.error()))));
});

// Morning brief (cloud/functions/brief.js): show the notification; tapping it opens Kura's brief page.
self.addEventListener('push', e => {
  let m; try { m = e.data.json(); } catch { m = { title: 'Kura', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Kura', { body: m.body || '', tag: m.tag || 'kura', renotify: false,
    icon: SCOPE + 'icons/kura-192.png', badge: SCOPE + 'icons/kura-192.png', data: { url: new URL(m.url || './', self.registration.scope).href } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(w => w.url.startsWith(self.registration.scope));
    if (open) { open.postMessage({ kura: 'navigate', url }); return open.focus(); }
    return self.clients.openWindow(url);
  }));
});
