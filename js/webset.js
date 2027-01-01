/* Окно «Настройки» на ноутбуке: слева список функций страницы, справа настройки выбранной.
   Экраны те же, что на телефоне: окно берёт готовый экран к себе и возвращает на место, когда закрывается. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, root = document.documentElement;
  function el(t, c, x) { var n = document.createElement(t); if (c) { n.className = c; } if (x !== undefined) { n.textContent = x; } return n; }
  function svg(d, s) { return '<svg width="' + (s || 22) + '" height="' + (s || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var IC = {
    me: '<circle cx="12" cy="8" r="3.600"/><path d="M5 20c0-3.600 3-6 7-6s7 2.400 7 6"/>', orders: '<path d="M6 3.500h12v17l-2.500-1.600L13 20.500l-2.500-1.600L8 20.500l-2-1.300zM9 8.500h6M9 12.500h6"/>', saved: '<path d="M6 4h12v17l-6-4-6 4z"/>',
    wallet: '<rect x="3.500" y="6" width="17" height="13" rx="2.500"/><path d="M3.500 10h17M16 14.500h1.500"/>', calls: '<path d="M6 4h3l1.500 4.500-2 1.500a11 11 0 005.500 5.500l1.500-2L20 15v3a2 2 0 01-2 2A14 14 0 014 6a2 2 0 012-2z"/>', nums: '<path d="M9 4L7 20M17 4l-2 16M4.500 9h16M3.500 15h16"/>',
    invite: '<circle cx="9" cy="8" r="3.200"/><path d="M3.500 19c.6-3.200 2.800-5 5.500-5s4.900 1.800 5.500 5M18 8v6M15 11h6"/>', common: '<circle cx="12" cy="12" r="3"/><path d="M12 3.500v2.300M12 18.200v2.300M3.500 12h2.300M18.200 12h2.300M6 6l1.600 1.600M16.400 16.400L18 18M18 6l-1.600 1.600M7.600 16.400L6 18"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  var A = function (n) { return window[n] || {}; };
  /* Каждая строка: название, пояснение для списка, пояснение справа, экран. tabs — если экранов два. */
  var ME = [
    { k: 'me', t: 'Моя страница', s: 'Фото, о себе, интересы', tabs: [
      { t: 'Обо мне', d: 'Так вас узнают люди. Сохраняется само.', id: 'meEdit', open: function () { A('APP_ME').inline(true); }, shut: function () { A('APP_ME').inline(false); } },
      { t: 'Кто видит', d: 'Включено: видят все. Выключено: только вы.', id: 'pplPrivacy', open: function () { A('APP_PEOPLE').privacy(); } }] },
    { k: 'orders', t: 'Мои заказы', s: 'Покупки и продажи', d: 'Что заказали вы и что заказали у вас.', id: 'ordersPage', open: function () { A('APP_ORDERS').open(); } },
    { k: 'saved', t: 'Избранное', s: 'Что вы сохранили', d: 'Публикации, которые вы отметили флажком.', own: saved },
    { k: 'wallet', t: 'Кошелёк', s: 'Баланс и пополнение', d: 'Деньги на вашем счету и вся история.', id: 'fdPop', open: function () { A('APP_FEED').wallet(); } },
    { k: 'calls', t: 'Звонки', s: 'Кто и когда звонит вам', d: 'Кто может вам позвонить и в какие часы.', id: 'callRules', open: function () { A('APP_CALL').rules('me'); } },
    { k: 'nums', t: 'Мои номера', s: 'Ваш номер в DaiFu', d: 'По этим номерам вас находят и звонят внутри DaiFu.', id: 'myNums', open: function () { A('APP_NUM').mine(); } },
    { k: 'invite', t: 'Пригласить друзей', s: 'Ссылка и QR-код', d: 'Друг откроет ссылку и сразу увидит вашу страницу.', id: 'invite', need: function () { return A('APP_ME').ready && A('APP_ME').ready(); }, open: function () { A('APP_AUTH').invite(); } },
    { k: 'common', t: 'Общие', s: 'Уведомления, голос, пароль', d: 'Как работает программа и вход в неё.', id: 'settings', open: function () { A('APP_SETTINGS').open({ common: true }); } }
  ];
  var win = null, nav = null, host = null, hT = null, hS = null, tabsEl = null, item = null, scr = null, node = null, mark = null, was = null, focus = null, busy = false;
  function on() { return root.classList.contains('web'); }
  function shown() { return !!win && !win.hidden; }
  /* ---------- чужой экран внутри окна ---------- */
  function give() {
    if (!node) { return; } var n = node, m = mark, s = scr; node = mark = null; busy = true;
    if (s && s.shut) { s.shut(); } n.hidden = true; if (n.id === 'invite') { root.classList.remove('au-open'); } root.classList.remove('st-open');
    n.classList.remove('ws-in'); if (m && m.parentNode) { m.parentNode.replaceChild(n, m); } busy = false;
  }
  function take(id) { var n = $(id); if (!n) { return; } mark = document.createComment(id); n.parentNode.insertBefore(mark, n); host.appendChild(n); n.classList.add('ws-in'); node = n; }
  /* Открылось что-то другое (раздел, чат, пульт заказов) — окно закрывается, чтобы ничего не лежало друг на друге.
     Экран внутри закрылся своей кнопкой и ничего не открыл — показываем его снова. */
  var PAGES = '.page, body > .ppl, body > .cartp, body > .dl, body > .cdp, body > .fv', MINE = { callFam: 1, numShop: 1, pushTest: 1 }, tm = 0;
  function pages() { return Array.prototype.filter.call(document.querySelectorAll(PAGES), function (n) { return !n.hidden && !MINE[n.id] && !(win && win.contains(n)); }); }
  function check() {
    if (!shown() || busy) { return; } var b = was || []; if (pages().some(function (n) { return b.indexOf(n) < 0; })) { close(); return; }
    if (node && node.hidden && scr) { window.clearTimeout(tm); tm = window.setTimeout(function () { if (shown() && node && node.hidden && scr) { var s = scr; give(); show(s); } }, 350); }
  }
  var watch = new MutationObserver(function () { window.setTimeout(check, 0); });
  function show(s) {
    give(); scr = s; host.textContent = ''; host.scrollTop = 0; hS.textContent = s.d || ''; busy = true;
    if (s.own) { s.own(host); } else { s.open(); take(s.id); if (node) { node.hidden = false; } } busy = false;
    Array.prototype.forEach.call(tabsEl.children, function (b) { b.setAttribute('aria-selected', b._s === s ? 'true' : 'false'); });
  }
  /* второй шаг внутри окна (близкие, витрина номеров, проверка уведомлений): закрыть один */
  function sub() { var f = $('callFam'); if (f && !f.hidden) { f.hidden = true; return true; } return ['APP_NUMSHOP', 'APP_PUSHTEST'].some(function (n) { var a = window[n]; return !!(a && a.back && a.back()); }); }
  function subs() { var i = 0; while (i < 6 && sub()) { i += 1; } }
  function pick(k, quiet) {
    subs();
    var it = ME.filter(function (x) { return x.k === k; })[0] || ME[0];
    if (it.need && !it.need()) { A('APP_SAM').toast('Сначала заполните имя и @имя: по ним друг вас найдёт.'); it = ME[0]; }
    item = it; hT.textContent = it.t; Array.prototype.forEach.call(nav.children, function (b) { var y = b.getAttribute('data-s') === it.k; b.classList.toggle('on', y); if (y) { b.setAttribute('aria-current', 'true'); if (!quiet) { b.scrollIntoView({ block: 'nearest' }); } } else { b.removeAttribute('aria-current'); } });
    tabsEl.textContent = ''; tabsEl.hidden = !it.tabs; (it.tabs || []).forEach(function (s) { var b = el('button', '', s.t); b.type = 'button'; b.setAttribute('role', 'tab'); b._s = s; b.addEventListener('click', function () { if (scr !== s) { show(s); } }); tabsEl.appendChild(b); });
    show(it.tabs ? it.tabs[0] : it); if (window.APP_WEB) { window.APP_WEB.paint(); }
  }
  /* ---------- избранное: сохранённые публикации плиткой ---------- */
  function saved(h) {
    var F = A('APP_FEED'), l = F.saved ? F.saved() : [], g = el('div', 'ws-grid'); g.id = 'wsSaved';
    if (!l.length) { var e = el('div', 'ws-none'); e.innerHTML = svg(IC.saved, 40); e.appendChild(el('strong', '', 'Здесь пока пусто')); e.appendChild(el('p', '', 'Нажмите на флажок у публикации в Ленте, и она появится здесь.')); var b = el('button', 'ws-btn', 'Открыть Ленту'); b.type = 'button'; b.addEventListener('click', function () { close(); window.APP_WEB.go('feed'); }); e.appendChild(b); h.appendChild(e); return; }
    l.forEach(function (x) {
      var c = el('div', 'ws-sv'), o = el('button', 'ws-sv-o'); o.type = 'button'; var p = el('span', 'ws-sv-p'); if (x.url) { var im = el('img'); im.src = x.url; im.alt = ''; im.loading = 'lazy'; p.appendChild(im); } else { p.textContent = (x.body || x.title || '').slice(0, 90); } o.appendChild(p);
      o.appendChild(el('strong', '', x.title || x.body || 'Публикация')); var pr = F.price ? F.price(x) : ''; if (pr) { o.appendChild(el('em', '', pr)); } o.addEventListener('click', function () { close(); F.view(x, {}); }); c.appendChild(o);
      var d = el('button', 'ws-sv-x'); d.type = 'button'; d.title = 'Убрать из избранного'; d.setAttribute('aria-label', 'Убрать из избранного'); d.innerHTML = svg(IC.x, 18); d.addEventListener('click', function () { d.disabled = true; F.unsave(x.id).then(function () { if (shown() && item && item.k === 'saved') { show(item); } }); }); c.appendChild(d); g.appendChild(c);
    });
    h.appendChild(g);
  }
  /* ---------- само окно ---------- */
  function build() {
    win = el('div', 'ws'); win.id = 'webSet'; win.hidden = true; var v = el('button', 'ws-veil'); v.type = 'button'; v.tabIndex = -1; v.setAttribute('aria-label', 'Закрыть настройки'); v.addEventListener('click', close); win.appendChild(v);
    var w = el('div', 'ws-win'); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Настройки'); win.appendChild(w);
    var l = el('div', 'ws-l'), who = el('div', 'ws-who'); who.id = 'wsWho'; who.appendChild(el('i', 'wb-ava')); var wt = el('span'); wt.appendChild(el('strong')); wt.appendChild(el('small', '', 'Личная страница')); who.appendChild(wt); l.appendChild(who);
    nav = el('nav', 'ws-nav'); nav.setAttribute('aria-label', 'Настройки личной страницы');
    ME.forEach(function (x) { var b = el('button', 'ws-i' + (x.k === 'common' ? ' last' : '')); b.type = 'button'; b.setAttribute('data-s', x.k); b.innerHTML = '<i>' + svg(IC[x.k]) + '</i>'; var t = el('span'); t.appendChild(el('strong', '', x.t)); t.appendChild(el('small', '', x.s)); b.appendChild(t); b.addEventListener('click', function () { pick(x.k, true); }); nav.appendChild(b); }); l.appendChild(nav); w.appendChild(l);
    var r = el('div', 'ws-r'), h = el('header', 'ws-h'), ht = el('div', 'ws-ht'); hT = el('h2'); hS = el('p'); ht.appendChild(hT); ht.appendChild(hS); h.appendChild(ht); tabsEl = el('div', 'ws-tabs'); tabsEl.setAttribute('role', 'tablist'); h.appendChild(tabsEl);
    var x = el('button', 'ws-x'); x.type = 'button'; x.id = 'wsX'; x.title = 'Закрыть (Esc)'; x.setAttribute('aria-label', 'Закрыть настройки'); x.innerHTML = svg(IC.x); x.addEventListener('click', close); h.appendChild(x); r.appendChild(h);
    host = el('div', 'ws-host'); host.id = 'wsHost'; r.appendChild(host); w.appendChild(r); document.body.appendChild(win);
    document.addEventListener('keydown', function (e) {
      if (!shown() || e.defaultPrevented) { return; }
      if (e.key === 'Escape') { if (over()) { return; } if (sub()) { e.preventDefault(); return; } var a = host.querySelector('.mn-ask:not([hidden])'); e.preventDefault(); if (a) { a.hidden = true; } else { close(); } return; }
      if (e.key === 'Tab' && !over()) { var f = Array.prototype.filter.call(w.querySelectorAll('button, input, select, textarea, a[href]'), function (n) { return !n.disabled && n.offsetParent && n.tabIndex >= 0; }); if (!f.length) { return; } var a1 = document.activeElement, z = f[f.length - 1]; if (!w.contains(a1)) { e.preventDefault(); f[0].focus(); } else if (e.shiftKey && a1 === f[0]) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && a1 === z) { e.preventDefault(); f[0].focus(); } }
    });
  }
  /* поверх окна открыт вопрос или другой экран: клавиши принадлежат ему */
  function over() { return !!document.querySelector('.pe-ask:not([hidden]), .tv:not([hidden]), .scan:not([hidden]), .ors:not([hidden]), .call:not([hidden]), .mn-sheet:not([hidden]), #auth:not([hidden])'); }
  function open(k) {
    if (!on()) { return false; } if (!win) { build(); } if (!shown()) { focus = document.activeElement; was = pages(); }
    var me = A('APP_ME').card ? A('APP_ME').card() : {}, w = $('wsWho'), a = w.firstChild; a.textContent = ''; if (me.photo) { var im = el('img'); im.src = me.photo; im.alt = ''; a.appendChild(im); } else { a.textContent = (me.name || 'Я').charAt(0).toUpperCase(); } w.querySelector('strong').textContent = me.name || 'Моя страница';
    win.hidden = false; root.classList.add('ws-open'); watch.observe(document.body, { subtree: true, childList: false, attributes: true, attributeFilter: ['hidden'] }); pick(k || 'me'); var b = nav.querySelector('.on'); if (b) { b.focus({ preventScroll: true }); } return true;
  }
  function close() { if (!shown()) { return; } watch.disconnect(); window.clearTimeout(tm); subs(); give(); scr = item = null; host.textContent = ''; win.hidden = true; root.classList.remove('ws-open'); if (window.APP_WEB) { window.APP_WEB.paint(); } if (focus && focus.isConnected && focus.offsetParent) { focus.focus({ preventScroll: true }); } focus = null; }
  window.APP_WEBSET = { open: open, close: close, on: on, shown: shown, item: function () { return shown() && item ? item.k : ''; }, back: function () { if (!shown()) { return false; } close(); return true; } };
}());
