/* Keeps the app itself on the phone, so it opens fast and without a connection. Family records are never kept here.
   VERSION is written by tools/stamp.mjs. Run that after changing any file, or phones keep the old copy. */
const VERSION = '4a8b0859c9';
const NAME = 'family-app-', SHELL = NAME + VERSION, READER = 'family-reader-7.0.0';
const FILES = ['./', 'app.css', 'theme.js', 'app.js', 'cloud.js', 'scan.js', 'guide.js', 'help.js', 'pocket.js', 'update.js', 'updates.json', 'config.js', 'manifest.webmanifest', 'vendor/supabase.js',
  'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-600-normal.woff2', 'fonts/inter-tight-latin-600-normal.woff2',
  'icons/icon-192.png', 'icons/logo.svg', 'icons/trail.svg', 'icons/badge-96.png'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(SHELL);
  await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
})()));
/* A new version waits until the person taps Update now (update.js) or closes the app. */
self.addEventListener('message', e => {
  if (e.data === 'update') self.skipWaiting();
  else if (e.data === 'updates') e.waitUntil(caches.open(SHELL).then(c => c.match('updates.json')).then(r => r.json()).catch(() => []).then(l => e.ports[0].postMessage(l)));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if ((k.startsWith(NAME) && k !== SHELL) || (k.startsWith('family-reader-') && k !== READER)) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), here = self.registration.scope;
  if (e.request.method !== 'GET' || !u.href.startsWith(here)) return;
  const name = e.request.mode === 'navigate' ? './' : u.href.slice(here.length).split('?')[0];
  /* The receipt reader is large, so it is fetched the first time it is used and then kept. */
  if (name.startsWith('vendor/ocr/')) return e.respondWith(caches.open(READER).then(async c => {
    const had = await c.match(name); if (had) return had;
    const r = await fetch(e.request); if (r.ok) await c.put(name, r.clone()); return r;
  }));
  if (!FILES.includes(name)) return;
  e.respondWith(caches.open(SHELL).then(c => c.match(name)).then(r => r || fetch(e.request)));
});

self.addEventListener('push', e => e.waitUntil((async () => {
  let text = 'There is a new entry.'; try { text = e.data.json().text } catch {}
  await self.registration.showNotification('Trac€', { body: text, data: text.startsWith('💬') ? 'chat' : 'news', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: 'e' + Date.now() });
})()));
self.addEventListener('notificationclick', e => {
  /* The app starts every chat message with this sign, so a tap opens the chat and not the list. */
  const to = e.notification.data || 'news'; e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const w = l.find(w => w.url.startsWith(self.registration.scope));
    if (!w) return self.clients.openWindow('./#' + to);
    w.postMessage(to); return w.focus();
  }));
});
