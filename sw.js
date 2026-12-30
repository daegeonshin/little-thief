// 오프라인 캐시 (https 주소에서만 동작). 내 사이트 파일만 저장하고, 서버(Firebase) 통신은 건드리지 않음
// 폰 알림 : 서버 함수(functions/)가 보낸 알림을 띄우고, 누르면 그 방이나 게시물 탭을 엶
const C = 'little-thief-v4';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  // 늘 새 파일을 먼저 확인 (수정본이 바로 보이게), 인터넷이 없으면 저장본
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});

const IOS = /iPhone|iPad|iPod|Macintosh/.test(self.navigator.userAgent);
self.addEventListener('push', e => {
  let j = {};
  try { j = e.data ? e.data.json() : {}; } catch { j = {}; }
  const d = j.data || j.notification || j;
  e.waitUntil((async () => {
    // 앱을 보고 있으면 띄우지 않음 (아이폰은 알림을 꼭 띄워야 해서 그대로)
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!IOS && cs.some(c => c.visibilityState === 'visible' && c.focused)) return;
    await self.registration.showNotification(d.title || '리틀 데프', {
      body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag,
      icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || './' },
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of cs) if ('focus' in c) { c.postMessage({ open: url }); return c.focus(); }
    return self.clients.openWindow(url);
  })());
});
