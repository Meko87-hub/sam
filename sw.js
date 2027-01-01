/* ДайФу: фоновый помощник телефона. Уведомления и мгновенный запуск: приложение хранится в памяти телефона и обновляется само. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

/* ---------- Мгновенный запуск: приложение лежит в памяти телефона ----------
   Страница открывается из памяти сразу, без ожидания сети; свежая версия в это же время тихо скачивается.
   Если она отличается, приложению приходит знак «есть обновление», и оно само перезагружается в удобный момент.
   Скрипты и стили названы с номером версии (?v=…), поэтому старые и новые никогда не смешиваются. */
var SHELL = 'sam-shell-v1';
var LOCAL = self.location.hostname === 'localhost';          // на рабочем столе разработчика память не используем
function stampOf(html) { var m = /\?v=(\d{6,})/.exec(html || ''); return m ? m[1] : ''; }
function tidy(cache, stamp) {                                 // убираем файлы прошлых версий
  if (!stamp) { return Promise.resolve(); }
  return cache.keys().then(function (keys) { return Promise.all(keys.map(function (k) { var m = /[?&]v=(\d{6,})/.exec(k.url); return m && m[1] !== stamp ? cache.delete(k) : null; })); });
}
function freshPage(cache, key, oldText) {
  return fetch(key, { cache: 'no-cache' }).then(function (res) {
    if (!res || !res.ok || res.redirected) { return null; }   // адрес переехал: чужую страницу в память не кладём, иначе она не откроется
    var copy = res.clone();
    return res.clone().text().then(function (text) {
      return cache.put(key, copy).then(function () {
        if (oldText !== null && text !== oldText) {
          tidy(cache, stampOf(text));
          return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) { list.forEach(function (c) { c.postMessage({ update: stampOf(text) || 'new' }); }); return res; });
        }
        tidy(cache, stampOf(text));          // уборка и при обычном запуске: вдруг прошлая страница успела что-то дозагрузить
        return res;
      });
    });
  }).catch(function () { return null; });
}
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (LOCAL || req.method !== 'GET' || url.origin !== self.location.origin) { return; }
  var scope = new URL(self.registration.scope).pathname, path = url.pathname;
  if (path.indexOf(scope) !== 0) { return; }
  var rel = path.slice(scope.length);
  if (/^(download\/|welcome\/|operator\.html|terms\.html|sw\.js|\.well-known\/)/.test(rel)) { return; }
  var isPage = req.mode === 'navigate' || rel === '' || rel === 'index.html';
  if (isPage) {
    var key = scope + 'index.html';
    e.respondWith(caches.open(SHELL).then(function (cache) {
      return cache.match(key).then(function (hit) {
        if (!hit) { return freshPage(cache, key, null).then(function (res) { return res || fetch(req); }); }
        e.waitUntil(hit.clone().text().then(function (old) { return freshPage(cache, key, old); }));
        return hit;
      });
    }));
    return;
  }
  if (!/\.(js|css|png|jpg|jpeg|webp|svg|ico|json|woff2?)$/.test(rel)) { return; }
  e.respondWith(caches.open(SHELL).then(function (cache) {
    return cache.match(req).then(function (hit) {
      if (hit) { return hit; }
      return fetch(req).then(function (res) { if (res && res.ok && res.type === 'basic') { cache.put(req, res.clone()); } return res; });
    });
  }));
});

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'DaiFu', body: e.data ? e.data.text() : '' }; }
  var call = d.type === 'call';
  /* Проверка уведомлений: записываем, когда сигнал дошёл до телефона, и показываем его всегда, даже при открытом приложении. */
  if (d.type === 'test') {
    e.waitUntil(Promise.all([
      caches.open('sam-diag').then(function (c) {
        return c.match('/__pushlog').then(function (r) { return r ? r.json() : []; }).catch(function () { return []; }).then(function (log) {
          log.push({ id: d.id || '', at: Date.now() }); log = log.slice(-12);
          return c.put('/__pushlog', new Response(JSON.stringify(log), { headers: { 'Content-Type': 'application/json' } }));
        });
      }).catch(function () {}),
      self.registration.showNotification(d.title || 'DaiFu', { body: d.body || '', tag: 'test', renotify: true, icon: 'assets/icon-192.png', badge: 'assets/badge-96.png', data: { url: d.url || './' }, vibrate: [120, 60, 120] })
    ]));
    return;
  }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    /* приложение открыто и на экране — оно само покажет сообщение или звонок */
    if (list.some(function (c) { return c.visibilityState === 'visible' && c.focused; })) { return null; }
    /* Звонок: спокойный текст без значков и без «Нажмите…». Фильтр спама в Chrome читает заголовок, текст и кнопки
       и прячет уведомления, похожие на приманку; имя звонящего берём из того, что прислал сервер. */
    var title = d.title || 'DaiFu', text = d.body || '';
    if (call) { var who = String(d.title || '').split(' — ').slice(1).join(' — ').trim(); title = who || 'DaiFu'; text = d.video ? 'Входящий видеозвонок' : 'Входящий звонок'; }
    return self.registration.showNotification(title, {
      body: text, tag: d.tag || undefined, renotify: true,
      icon: 'assets/icon-192.png', badge: 'assets/badge-96.png',
      data: { url: d.url || './' }, requireInteraction: call,
      vibrate: call ? [600, 300, 600, 300, 600, 300, 600] : [120, 60, 120],
      actions: call ? [{ action: 'answer', title: 'Ответить' }, { action: 'decline', title: 'Отклонить' }] : []
    }).then(badge);
  }));
});

/* число на значке приложения = сколько непрочитанных уведомлений (где телефон это умеет) */
function badge() {
  if (!self.navigator || !self.navigator.setAppBadge) { return null; }
  return self.registration.getNotifications().then(function (n) { return n.length ? self.navigator.setAppBadge(n.length) : self.navigator.clearAppBadge(); }).catch(function () {});
}
self.addEventListener('notificationclose', function (e) { e.waitUntil(Promise.resolve(badge())); });

self.addEventListener('notificationclick', function (e) {
  e.notification.close(); badge();
  if (e.action === 'decline') { return; }
  var url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i += 1) { if ('focus' in list[i]) { list[i].postMessage({ open: url }); return list[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});
