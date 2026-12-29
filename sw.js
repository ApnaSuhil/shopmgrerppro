const CACHE_NAME = 'apnasuhil-shop-v80-simple';
const LOCAL_ASSETS = ['./', './index.html', './marg-erp.css', './marg-erp.js', './Shortcuts-Guide-MargERP.html', './manifest.json', './logo-192.png', './logo-512.png', './logo-512-maskable.png'];
const CDN_ASSETS = [
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js',
  'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js',
  'https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js',
  'https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.2/html2pdf.bundle.min.js'
];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(c =>
      Promise.allSettled([
        c.addAll(LOCAL_ASSETS.map(u => new Request(u, { cache: 'reload' }))),
        ...CDN_ASSETS.map(u => fetch(u, { mode: 'cors' }).then(r => (r && r.ok) ? c.put(u, r) : null).catch(() => null))
      ])
    ).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))));
  self.clients.claim();
});

function fetchWithTimeout_(req, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(req, { cache: 'no-store' }).then(r => { clearTimeout(t); resolve(r); }, err => { clearTimeout(t); reject(err); });
  });
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.hostname.indexOf('script.google.com') >= 0 || u.hostname.indexOf('script.googleusercontent.com') >= 0) return;

  const isLocal = u.origin === location.origin;
  const isCdn = CDN_HOSTS.some(h => u.hostname.indexOf(h) >= 0);
  if (!isLocal && !isCdn) return;

  if (isCdn) {
    e.respondWith(
      caches.match(e.request).then(cached => {
        const net = fetch(e.request).then(resp => {
          if (resp && (resp.ok || resp.type === 'opaque')) {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then(c => c.put(e.request, clone)).catch(() => {});
          }
          return resp;
        }).catch(() => cached || Response.error());
        return cached || net;
      })
    );
    return;
  }

  e.respondWith(
    fetchWithTimeout_(e.request, 4500)
      .then(resp => {
        if (resp && resp.ok) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then(c => c.put(e.request, clone)).catch(() => {});
        }
        return resp;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
