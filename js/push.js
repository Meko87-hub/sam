/* Уведомления: звонки и сообщения доходят, даже когда DaiFu закрыт.
   Телефон подписывается один раз (с разрешения человека), сервер шлёт короткий сигнал, фоновый помощник sw.js показывает его. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var SUP = ONLINE && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  var reg = null, on = false;
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function get(k, d) { try { var v = window.localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function put(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* нет места */ } }
  function bytes(b64) { var s = (b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'), raw = window.atob(s), out = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i += 1) { out[i] = raw.charCodeAt(i); } return out; }

  function state() { if (!SUP) { return 'unsupported'; } if (Notification.permission === 'denied') { return 'denied'; } return on ? 'on' : 'off'; }
  function save(sub) { var j = sub.toJSON(); return SRV.pushSave(j.endpoint, j.keys.p256dh, j.keys.auth).then(function () { put('push.saved', j.endpoint); }); }
  var told = false;    // подписка подтверждена серверу в этом запуске
  var quiet = false;   // идёт тихая подписка: плашку не показываем
  function refresh() {
    if (!reg) { paint(); return; }
    reg.pushManager.getSubscription().then(function (s) {
      on = !!s && Notification.permission === 'granted';
      /* один раз за запуск подтверждаем подписку серверу: если её там стёрли или потеряли, она вернётся сама */
      if (on && !told) { told = true; save(s).catch(function () { told = false; }); }
      /* Телефон уже разрешил уведомления, а подписки нет (после выхода она снимается): подписываемся сами,
         без вопросов и без плашки. Спрашивать человека второй раз незачем. */
      if (!s && Notification.permission === 'granted' && !quiet) {
        quiet = true; paint();
        SRV.registered().then(function (v) { if (v !== true) { quiet = false; paint(); return null; }   // гостю уведомления не положены
          return SRV.pushKey().then(function (key) { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); }).then(save).then(function () { on = true; quiet = false; paint(); }); })
          .catch(function () { quiet = false; paint(); });
        return;
      }
      paint();
    }).catch(paint);
  }
  function enable() {
    if (!SUP) { toast('Этот браузер не умеет присылать уведомления. Откройте DaiFu в Chrome.'); return Promise.resolve(false); }
    return Notification.requestPermission().then(function (p) {
      if (p !== 'granted') { throw new Error(p === 'denied' ? 'denied' : 'later'); }
      return (reg ? Promise.resolve(reg) : navigator.serviceWorker.ready).then(function (r) { reg = r; return SRV.pushKey(); });
    }).then(function (key) { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); })
      .then(save).then(function () { on = true; paint(); toast('Уведомления включены. Звонки и сообщения дойдут, даже когда DaiFu закрыт.'); return true; })
      .catch(function (e) {
        paint();
        var m = String(e && e.message || '');
        toast(m === 'denied' ? 'Уведомления запрещены. Разрешите их в настройках браузера: значок замка у адреса → Уведомления.' : (m === 'later' ? 'Хорошо, включим позже.' : (e && e.noNotify ? 'Уведомления включатся, когда на сервере будет подключена функция notify.' : (e && e.noFn ? 'Уведомления включатся после обновления базы (файл 19).' : 'Не получилось включить уведомления. Проверьте связь и попробуйте ещё раз.'))));
        return false;
      });
  }
  /* при выходе телефон перестаёт получать уведомления этого человека */
  function off() {
    put('push.saved', null);
    if (!reg) { return Promise.resolve(); }
    return reg.pushManager.getSubscription().then(function (s) { if (!s) { return null; } var ep = s.endpoint; return SRV.pushDrop(ep).catch(function () {}).then(function () { return s.unsubscribe(); }); }).catch(function () {});
  }
  /* плашка над списком чатов */
  function paint() {
    var bar = $('pushBar'); if (!bar) { return; }
    var later = get('push.later', 0);
    /* плашка — только когда телефон ещё не спрашивали; запрещено или уже разрешено — молчим */
    bar.hidden = quiet || !(state() === 'off' && SUP && Notification.permission === 'default' && Date.now() - later > 3 * 86400000);
  }
  /* открыть нужный чат по нажатию на уведомление */
  /* Скачана новая версия приложения. Если человек только открыл приложение и ничего не трогал — обновляемся сразу.
     Иначе не мешаем: обновимся, когда он свернёт приложение, и при возврате он увидит новую версию. */
  var touched = false, pending = false, born = Date.now();
  ['pointerdown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, function () { touched = true; }, { capture: true, passive: true }); });
  function reloadOnce() {
    var last = 0; try { last = +window.sessionStorage.getItem('sam.reloaded') || 0; } catch (e) { /* без памяти */ }
    if (Date.now() - last < 15000) { return; }              // не чаще раза в 15 секунд: защита от зацикливания
    try { window.sessionStorage.setItem('sam.reloaded', String(Date.now())); } catch (e) { /* без памяти */ }
    window.location.reload();
  }
  function fresh() {
    if (!touched && Date.now() - born < 6000 && idle()) { reloadOnce(); return; }
    pending = true;
    if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast('Обновление загружено. Оно включится, когда вы вернётесь в приложение.'); }
  }
  /* Не обновляемся посреди дела: идёт звонок, или в поле остался неотправленный текст. */
  function idle() {
    var call = document.getElementById('call'); if (call && !call.hidden) { return false; }
    var fields = document.querySelectorAll('textarea, input[type="text"]');
    for (var i = 0; i < fields.length; i++) { if (fields[i].value && fields[i].offsetParent !== null) { return false; } }
    return true;
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden && pending && idle()) { pending = false; reloadOnce(); } });
  /* Знак от помощника может прийти раньше, чем страница успела его слушать. Поэтому страница и сама сверяет:
     совпадает ли её версия с той, что уже лежит в памяти телефона. */
  function myStamp() { var sc = document.querySelector('script[src*="?v="]'), m = sc && /[?&]v=(\d{6,})/.exec(sc.getAttribute('src')); return m ? m[1] : ''; }
  function compare() {
    if (!window.caches || !myStamp()) { return; }
    var key = new URL('index.html', window.location.href).pathname;
    window.caches.open('sam-shell-v1').then(function (c) { return c.match(key); }).then(function (r) { return r ? r.text() : ''; })
      .then(function (t) { var m = /\?v=(\d{6,})/.exec(t || ''); if (m && m[1] !== myStamp() && !pending) { fresh(); } }).catch(function () { /* памяти нет — нечего сверять */ });
  }
  window.setTimeout(compare, 1500); window.setTimeout(compare, 5000);
  function route(url) {
    var rm = /[?&]r=([a-f0-9-]{36})/.exec(url || '');
    if (rm && window.APP_ROOMS) { if (window.APP_FEED) { window.APP_FEED.go('comm'); } window.APP_ROOMS.room(rm[1]); return; }
    var m = /[?&](chat|call)=([\w-]{6,40})/.exec(url || ''); if (!m || !window.APP_CHAT || !window.APP_CHAT.openById) { return; }
    window.APP_CHAT.openById(m[2]);
  }
  if (SUP) {
    navigator.serviceWorker.register('sw.js').then(function (r) { reg = r; refresh(); }).catch(function () { SUP = false; paint(); });
    navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.open) { route(e.data.open); } if (e.data && e.data.update) { fresh(); } });
    window.addEventListener('sam:auth', function () { told = false; put('push.saved', null); refresh(); });
  }
  (function fromUrl() {
    if (!/[?&](chat|call)=/.test(window.location.search)) { return; }
    var url = window.location.search;
    try { var u = new URL(window.location.href); u.searchParams.delete('chat'); u.searchParams.delete('call'); window.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } catch (e) { /* адрес остался */ }
    window.setTimeout(function () { route(url); }, 900);
  }());
  if ($('pushOn')) {
    $('pushOn').addEventListener('click', function () { enable(); });
    $('pushLater').addEventListener('click', function () { put('push.later', Date.now()); paint(); });
  }
  paint();
  /* открыли DaiFu — уведомления прочитаны: убираем их из шторки и число со значка */
  function seen() {
    if (document.visibilityState !== 'visible') { return; }
    try { if (navigator.clearAppBadge) { navigator.clearAppBadge().catch(function () {}); } } catch (e) { /* не умеет */ }
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then(function (r) { if (r && r.getNotifications) { return r.getNotifications().then(function (list) { list.forEach(function (n) { if (!/^call-/.test(n.tag || '')) { n.close(); } }); }); } }).catch(function () {});
    }
  }
  document.addEventListener('visibilitychange', seen); window.addEventListener('focus', seen); seen();
  window.APP_PUSH = { state: state, enable: enable, off: off, refresh: refresh };
}());
