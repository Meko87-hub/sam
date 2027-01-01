/* Переезд на свой адрес: https://daifu.one/
   Приложение, открытое по старому адресу, само проверяет, готов ли новый. Готов — убирает за собой старую память и подписку
   на уведомления (иначе они приходили бы дважды) и переходит, сохраняя хвост ссылки (?n=…, ?m=…). Не готов — работает как раньше. */
(function () {
  'use strict';
  var OLD = 'meko87-hub.github.io', NEW = 'https://daifu.one/';
  if (window.location.hostname !== OLD || !window.fetch) { return; }
  function quiet(p) { return Promise.race([Promise.resolve(p).catch(function () { return null; }), new Promise(function (ok) { window.setTimeout(ok, 2500); })]); }
  function clean() {
    var jobs = [];
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      jobs.push(navigator.serviceWorker.getRegistrations().then(function (list) {
        return Promise.all(list.map(function (r) {
          var off = r.pushManager ? r.pushManager.getSubscription().then(function (s) { return s ? s.unsubscribe() : null; }).catch(function () { return null; }) : Promise.resolve();
          return off.then(function () { return r.unregister(); });
        }));
      }));
    }
    if (window.caches) { jobs.push(window.caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return window.caches.delete(k); })); })); }
    return Promise.all(jobs.map(quiet));
  }
  fetch(NEW + 'manifest.webmanifest', { cache: 'no-store', credentials: 'omit' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (m) { if (!m || !/^daifu$/i.test(m.name || '')) { return null; } return clean().then(function () { window.location.replace(NEW + window.location.search + window.location.hash); }); })
    .catch(function () { /* новый адрес ещё не готов или нет сети: остаёмся здесь */ });
}());
