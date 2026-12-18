/* СЭМ: фоновый помощник телефона. Только уведомления: страницы не кэширует, поэтому новая версия приложения всегда приходит сразу. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'СЭМ', body: e.data ? e.data.text() : '' }; }
  var call = d.type === 'call';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    /* приложение открыто и на экране — оно само покажет сообщение или звонок */
    if (list.some(function (c) { return c.visibilityState === 'visible' && c.focused; })) { return null; }
    return self.registration.showNotification(d.title || 'СЭМ', {
      body: d.body || '', tag: d.tag || undefined, renotify: true,
      icon: 'assets/icon-192.png', badge: 'assets/icon-192.png',
      data: { url: d.url || './' }, requireInteraction: call,
      vibrate: call ? [600, 300, 600, 300, 600, 300, 600] : [120, 60, 120],
      actions: call ? [{ action: 'answer', title: 'Ответить' }, { action: 'decline', title: 'Отклонить' }] : []
    });
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  if (e.action === 'decline') { return; }
  var url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i += 1) { if ('focus' in list[i]) { list[i].postMessage({ open: url }); return list[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});
