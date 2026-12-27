/* Связь: тонкая полоса сверху, когда интернета нет, — одинаково для всех экранов.
   Смотрим на сигнал устройства и сами проверяем раз в несколько секунд: Wi-Fi может быть подключён, а интернета нет.
   Связь вернулась — полоса на миг говорит «Снова в сети», и открытые экраны обновляются сами. */
(function () {
  'use strict';
  var bar = null, online = true, probeT = null, hideT = null, fails = 0;
  function el(t, c, x) { var e = document.createElement(t); if (c) { e.className = c; } if (x !== undefined) { e.textContent = x; } return e; }
  function text() { return window.APP_DINE && window.APP_DINE.pultOpen && window.APP_DINE.pultOpen() ? 'Нет интернета — новые заказы не приходят' : 'Нет интернета. Проверьте подключение'; }
  function show(ok) {
    if (!bar) { bar = el('div', 'net-bar'); bar.id = 'netBar'; bar.setAttribute('role', 'status'); bar.setAttribute('aria-live', 'polite'); bar.appendChild(el('i')); bar.appendChild(el('span')); document.body.appendChild(bar); }
    window.clearTimeout(hideT); bar.classList.toggle('ok', !!ok); bar.lastChild.textContent = ok ? 'Снова в сети' : text(); bar.hidden = false; document.documentElement.classList.toggle('net-off', !ok);
    if (ok) { hideT = window.setTimeout(function () { bar.hidden = true; }, 2200); }
  }
  /* проверка: маленький запрос к своему же сайту, мимо памяти браузера */
  function probe() {
    var c = window.AbortController ? new AbortController() : null, t = window.setTimeout(function () { if (c) { c.abort(); } }, 6000);
    return fetch('js/version.js?net=' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: c ? c.signal : undefined }).then(function (r) { window.clearTimeout(t); return !!r; }, function () { window.clearTimeout(t); return false; });
  }
  function set(v) {
    if (v === online) { if (!v && bar) { bar.lastChild.textContent = text(); } return; }
    online = v; show(v);
    if (v) { window.clearInterval(probeT); probeT = null; fails = 0; try { window.dispatchEvent(new Event('sam:online')); } catch (e) { /* старый браузер */ } if (window.APP_DINE && window.APP_DINE.poke) { window.APP_DINE.poke(); } }
    else if (!probeT) { probeT = window.setInterval(check, 5000); }
  }
  function check() { if (navigator.onLine === false) { set(false); return; } probe().then(function (ok) { if (ok) { fails = 0; set(true); } else { fails += 1; if (fails >= 2 || !online) { set(false); } else { window.setTimeout(check, 1500); } } }); }
  window.addEventListener('offline', function () { set(false); });
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { check(); } });
  /* раз в 20 секунд проверяем сами, пока приложение на экране: сигнал устройства о потере связи приходит не всегда */
  window.setInterval(function () { if (!document.hidden && online) { check(); } }, 20000);
  if (navigator.onLine === false) { window.setTimeout(function () { set(false); }, 300); }
  window.APP_NET = { online: function () { return online; }, check: check, lost: function () { check(); } };
}());
