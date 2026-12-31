/* Веб-версия: ноутбук и компьютер. Слева постоянное меню, сверху поиск; телефон и планшет живут по-прежнему (сфера и касания).
   Включается сама: широкий экран и мышь. Выключить для проверки: ?web=0 */
(function () {
  'use strict';
  if (!window.matchMedia) { return; }
  var mq = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)'), root = document.documentElement, off = /[?&]web=0(?:&|$)/.test(window.location.search);
  var $ = function (id) { return document.getElementById(id); }, side = null, top = null, items = {};
  function el(t, c, x) { var n = document.createElement(t); if (c) { n.className = c; } if (x !== undefined) { n.textContent = x; } return n; }
  function svg(d) { return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var IC = {
    feed: '<rect x="6" y="3" width="12" height="18" rx="2.500"/><path d="M10.500 9.500v5l4-2.500z"/>', new: '<rect x="4" y="4" width="7" height="7" rx="1.800"/><rect x="13" y="4" width="7" height="7" rx="1.800"/><rect x="4" y="13" width="7" height="7" rx="1.800"/><rect x="13" y="13" width="7" height="7" rx="1.800"/>',
    jobs: '<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M9 8V6.500A1.500 1.500 0 0110.500 5h3A1.500 1.500 0 0115 6.500V8M4 13h16"/>', chats: '<path d="M5 5.500h14a1.500 1.500 0 011.500 1.500v8.500a1.500 1.500 0 01-1.500 1.500h-7.500L7 20.500V17H5a1.500 1.500 0 01-1.500-1.500V7A1.500 1.500 0 015 5.500z"/>',
    comm: '<circle cx="9" cy="9" r="3.200"/><path d="M3.500 19c0-3 2.500-5 5.500-5s5.500 2 5.500 5M16 6.200a3 3 0 010 5.600M17.500 14.300c1.900.7 3 2.300 3 4.700"/>', calls: '<path d="M6 4h3l1.500 4.500-2 1.500a11 11 0 005.500 5.500l1.500-2L20 15v3a2 2 0 01-2 2A14 14 0 014 6a2 2 0 012-2z"/>',
    me: '<circle cx="12" cy="8" r="3.600"/><path d="M5 20c0-3.600 3-6 7-6s7 2.400 7 6"/>', saved: '<path d="M6 4h12v17l-6-4-6 4z"/>', orders: '<path d="M6 3.500h12v17l-2.500-1.600L13 20.500l-2.500-1.600L8 20.500l-2-1.300zM9 8.500h6M9 12.500h6"/>', wallet: '<rect x="3.500" y="6" width="17" height="13" rx="2.500"/><path d="M3.500 10h17M16 14.500h1.500"/>',
    set: '<circle cx="12" cy="12" r="3"/><path d="M12 3.500v2.300M12 18.200v2.300M3.500 12h2.300M18.200 12h2.300M6 6l1.600 1.600M16.400 16.400L18 18M18 6l-1.600 1.600M7.600 16.400L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', find: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L20 20"/>', cart: '<path d="M3 4h2.200l2.300 10.500h10.300L20 7.500H6.600"/><circle cx="9.500" cy="19" r="1.500"/><circle cx="17" cy="19" r="1.500"/>',
    up: '<path d="M6 14.500l6-6 6 6"/>', down: '<path d="M6 9.500l6 6 6-6"/>'
  };
  function shown(id) { var n = $(id); return !!n && !n.hidden; }
  /* Окна поверх разделов закрываем их же кнопками «назад», чтобы каждое убрало за собой. Раздел под ними не трогаем. */
  var OVER = ['APP_CART', 'APP_ORDERS', 'APP_PEOPLE', 'APP_SETTINGS', 'APP_DIAL', 'APP_CARDS', 'APP_ALBUMS', 'APP_MENU', 'APP_VIEW', 'APP_PUSHTEST'];
  function clear() { OVER.forEach(function (n) { var a = window[n], i = 0; while (a && a.back && i < 6 && a.back()) { i += 1; } }); if (shown('fdPop')) { $('fdPop').hidden = true; } }
  /* Начатое объявление не теряем: первое нажатие предупреждает, второе уходит. */
  var sure = 0;
  function stay() {
    var a = window.APP_ADS; if (!(a && a.busy && a.busy()) && !shown('biz')) { return false; }
    if (Date.now() - sure < 6000) { sure = 0; return false; }
    sure = Date.now(); window.APP_SAM.toast(shown('biz') ? 'Страница дела не сохранена. Нажмите ещё раз, чтобы уйти.' : 'Объявление ещё не подано. Нажмите ещё раз, чтобы уйти.'); return true;
  }
  function go(k) {
    if (stay()) { return; } clear(); var F = window.APP_FEED; if (!F) { return; }
    if (k === 'jobs') { F.go('new'); window.APP_COMM.shelf('jobs'); }
    else if (k === 'saved') { F.go('feed'); var s = $('fdSaved'); if (s && s.getAttribute('aria-pressed') !== 'true') { s.click(); } }
    else if ((k === 'orders' || k === 'wallet' || k === 'set') && (shown('post') || shown('biz') || shown('chat'))) { F.go('feed'); $('chat').hidden = true; window.setTimeout(function () { go(k); }, 0); return; }
    else if (k === 'orders') { window.APP_ORDERS.open(); }
    else if (k === 'wallet') { F.wallet(); }
    else if (k === 'set') { window.APP_SETTINGS.open(); }
    else { if (k === 'feed') { var v = $('fdSaved'); if (v && v.getAttribute('aria-pressed') === 'true') { v.click(); } } F.go(k); }
    window.setTimeout(paint, 30);
  }
  function now() {
    var o = $('ordersPage'); if (shown('dialPage')) { return 'calls'; } if (o && !o.hidden) { return 'orders'; } if (shown('fdPop') && $('wlBalance')) { return 'wallet'; } if (shown('post')) { return ''; }
    if (shown('settings')) { return 'set'; } if (shown('people') || shown('chat')) { return 'chats'; } if (shown('comm') || shown('adView')) { var j = $('cmJobTop'); return shown('comm') && j && !j.hidden ? 'jobs' : 'new'; }
    if (shown('groups') || shown('room')) { return 'comm'; } if (shown('bizView')) { return shown('bvManage') ? 'me' : ''; } if (shown('me')) { return $('me').classList.contains('has-side') ? '' : 'me'; } if (shown('meEdit') || shown('biz')) { return 'me'; } var s = $('fdSaved'); return s && s.getAttribute('aria-pressed') === 'true' ? 'saved' : 'feed';
  }
  function paint() {
    if (!side) { return; } var k = now(); Object.keys(items).forEach(function (x) { var on = x === k; items[x].classList.toggle('on', on); if (on) { items[x].setAttribute('aria-current', 'page'); } else { items[x].removeAttribute('aria-current'); } });
    var n = window.APP_CHAT && window.APP_CHAT.unread ? window.APP_CHAT.unread() : 0, b = items.chats.querySelector('em'); b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n;
    var c = window.APP_CART ? window.APP_CART.count() : 0, q = $('wbCart'); q.hidden = !c; q.querySelector('em').textContent = String(c);
    var pic = $('meBtnPic'); if (pic) { $('wbMe').firstChild.innerHTML = pic.innerHTML; }
    root.toggleAttribute('data-webfeed', k === 'feed' || k === 'saved');
  }
  function item(k, t, box) { var b = el('button', 'wb-i'); b.type = 'button'; b.setAttribute('data-k', k); b.title = t; b.innerHTML = svg(IC[k]); b.appendChild(el('span', '', t)); if (k === 'chats') { var e = el('em', '', ''); e.hidden = true; b.appendChild(e); } b.addEventListener('click', function () { go(k); }); items[k] = b; box.appendChild(b); }
  function step(d) { var l = $('fdList'); if (l) { l.scrollBy({ top: d * l.clientHeight, behavior: 'smooth' }); } }
  function build() {
    side = el('aside', 'wb-side'); side.id = 'webSide'; side.setAttribute('aria-label', 'Меню');
    var br = el('button', 'wb-brand'); br.type = 'button'; br.setAttribute('aria-label', 'ДайФу, лента'); var im = el('img'); im.src = 'welcome/img/mark.webp'; im.alt = ''; im.width = 40; im.height = 40; br.appendChild(im); br.appendChild(el('span', '', 'ДайФу')); br.addEventListener('click', function () { go('feed'); }); side.appendChild(br);
    var add = el('button', 'wb-add'); add.type = 'button'; add.id = 'webAdd'; add.title = 'Подать объявление'; add.innerHTML = svg(IC.plus); add.appendChild(el('span', '', 'Подать объявление')); add.addEventListener('click', function () { if (shown('post') || stay()) { return; } clear(); window.APP_FEED.go('post'); }); side.appendChild(add);
    var a = el('nav', 'wb-nav'); a.setAttribute('aria-label', 'Разделы'); [['feed', 'Лента'], ['new', 'Объявления'], ['jobs', 'Работа'], ['chats', 'Люди и чаты'], ['comm', 'Каналы и группы'], ['calls', 'Звонки'], ['me', 'Моя страница']].forEach(function (x) { item(x[0], x[1], a); }); side.appendChild(a);
    var m = el('nav', 'wb-nav wb-more'); m.setAttribute('aria-label', 'Моё'); [['saved', 'Избранное'], ['orders', 'Мои заказы'], ['wallet', 'Кошелёк'], ['set', 'Настройки']].forEach(function (x) { item(x[0], x[1], m); }); side.appendChild(m);
    var v = el('button', 'wb-voice'); v.type = 'button'; v.id = 'webVoice'; v.title = 'Сказать ДайФу'; v.appendChild(el('i')); var vt = el('span'); vt.appendChild(el('strong', '', 'Сказать ДайФу')); vt.appendChild(el('small', '', 'Найдёт и подскажет голосом')); v.appendChild(vt); v.addEventListener('click', function () { window.APP_SAM.voice(); }); side.appendChild(v);
    top = el('header', 'wb-top'); top.id = 'webTop';
    var f = el('form', 'wb-find'); f.setAttribute('role', 'search'); f.innerHTML = svg(IC.find); var i = el('input'); i.type = 'search'; i.id = 'webFind'; i.maxLength = 60; i.placeholder = 'Что ищете? Например, электрик или диван'; i.setAttribute('aria-label', 'Поиск по объявлениям'); i.autocomplete = 'off'; f.appendChild(i); f.appendChild(el('kbd', '', '/'));
    /* ищет строка сверху; второе такое же поле внутри раздела на ноутбуке спрятано */
    var put = function () { var c = $('cmFind'); if (c.value !== i.value) { c.value = i.value; c.dispatchEvent(new Event('input', { bubbles: true })); } };
    f.addEventListener('submit', function (e) { e.preventDefault(); if (!i.value.trim() || stay()) { return; } clear(); window.APP_FEED.go('find'); $('cmFind').value = i.value; window.APP_COMM.find(true); $('cmBody').scrollTop = 0; paint(); });
    i.addEventListener('input', function () { if (shown('comm') && $('cmSearch').classList.contains('on')) { put(); } });
    $('cmSearch').addEventListener('click', function () { if (!root.classList.contains('web')) { return; } if ($('cmSearch').classList.contains('on')) { i.focus(); } else { i.value = ''; } });
    top.appendChild(f);
    var r = el('div', 'wb-right'), q = el('button', 'wb-round'); q.type = 'button'; q.id = 'wbCart'; q.title = 'Корзина'; q.setAttribute('aria-label', 'Корзина'); q.innerHTML = svg(IC.cart); q.appendChild(el('em', '', '')); q.hidden = true; q.addEventListener('click', function () { if (stay()) { return; } clear(); window.APP_CART.open(); }); r.appendChild(q);
    var me = el('button', 'wb-round wb-me'); me.type = 'button'; me.id = 'wbMe'; me.title = 'Моя страница'; me.setAttribute('aria-label', 'Моя страница'); me.appendChild(el('span')); me.addEventListener('click', function () { go('me'); }); r.appendChild(me); top.appendChild(r);
    document.body.insertBefore(top, document.body.firstChild); document.body.insertBefore(side, document.body.firstChild);
    var st = el('div', 'wb-step'); [['up', 'Предыдущая', -1], ['down', 'Следующая', 1]].forEach(function (x) { var b = el('button'); b.type = 'button'; b.title = x[1]; b.setAttribute('aria-label', x[1] + ' публикация'); b.innerHTML = svg(IC[x[0]]); b.addEventListener('click', function () { step(x[2]); }); st.appendChild(b); }); $('feed').appendChild(st);
    var mo = new MutationObserver(paint); ['settings', 'people', 'chat', 'comm', 'adView', 'cmJobTop', 'groups', 'room', 'me', 'meEdit', 'biz', 'bizView', 'cartComm'].forEach(function (id) { var n = $(id); if (n) { mo.observe(n, { attributes: true, attributeFilter: ['hidden'] }); } });
    ['dockPeople'].forEach(function (id) { mo.observe($(id), { attributes: true, attributeFilter: ['class'] }); }); mo.observe($('meBtnPic'), { childList: true, subtree: true, characterData: true }); if ($('fdSaved')) { mo.observe($('fdSaved'), { attributes: true, attributeFilter: ['aria-pressed'] }); }
    /* правая половина чатов, пока переписка не выбрана */
    var em = el('div', 'wb-empty'); em.id = 'webEmpty'; em.appendChild(el('i')); em.appendChild(el('strong', '', 'Выберите чат слева')); em.appendChild(el('p', '', 'Или найдите человека по имени, @имени или номеру.')); $('people').parentNode.insertBefore(em, $('people').nextSibling);
    ['post', 'fdPop'].forEach(function (id) { var n = $(id); if (n) { mo.observe(n, { attributes: true, attributeFilter: ['hidden'] }); } });
    window.setInterval(paint, 1500);
    /* мышью можно перетащить снимок в объявление и в переписку; в переписку снимок ещё и вставляется через Ctrl+V */
    var drop = el('div', 'wb-drop'); drop.id = 'webDrop'; drop.hidden = true; drop.appendChild(el('strong', '')); document.body.appendChild(drop);
    var DOC = /\.(pdf|docx?|xlsx?|pptx?|txt|zip|rar)$/i;
    function goal(files) {
      var l = Array.prototype.slice.call(files || []), pic = l.filter(function (f) { return /^image\//.test(f.type); }), med = l.filter(function (f) { return /^(image|video)\//.test(f.type); });
      if (shown('post') && $('poPhoto')) { return med.length ? { id: 'poFile', f: med } : null; }
      if (shown('chat')) { if (pic.length) { return { id: 'chFile', f: [pic[0]] }; } var d = l.filter(function (f) { return DOC.test(f.name); }); return d.length ? { id: 'chDoc', f: [d[0]] } : null; }
      return null;
    }
    function give(files) { var g = goal(files); if (!g) { return false; } var t = new DataTransfer(); g.f.forEach(function (f) { t.items.add(f); }); $(g.id).files = t.files; $(g.id).dispatchEvent(new Event('change', { bubbles: true })); return true; }
    var place = function () { return root.classList.contains('web') ? (shown('post') && $('poPhoto') ? 'Отпустите: фото и видео добавятся в объявление' : (shown('chat') ? 'Отпустите: отправим в этот чат' : '')) : ''; };
    document.addEventListener('dragover', function (e) { if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) { return; } e.preventDefault(); var w = place(); e.dataTransfer.dropEffect = w ? 'copy' : 'none'; drop.firstChild.textContent = w; drop.hidden = !w; });
    document.addEventListener('dragleave', function (e) { if (!e.relatedTarget) { drop.hidden = true; } });
    document.addEventListener('drop', function (e) { if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) { return; } e.preventDefault(); drop.hidden = true; if (place() && !give(e.dataTransfer.files)) { window.APP_SAM.toast(shown('chat') ? 'Так можно отправить фото или документ.' : 'Сюда добавляются только фото и видео.'); } });
    var pasted = 0;
    document.addEventListener('paste', function (e) { if (!root.classList.contains('web') || !shown('chat') || !e.clipboardData || !e.clipboardData.files.length) { return; } if (!goal(e.clipboardData.files)) { return; } e.preventDefault();
      if (Date.now() - pasted > 6000) { pasted = Date.now(); window.APP_SAM.toast('Нажмите Ctrl+V ещё раз, чтобы отправить снимок.'); return; } pasted = 0; give(e.clipboardData.files); });
    document.addEventListener('keydown', function (e) {
      if (!root.classList.contains('web') || e.ctrlKey || e.metaKey || e.altKey) { return; } var t = e.target, typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable); if (typing) { return; }
      if (e.key === '/' || e.key === '.') { if (!root.classList.contains('au-open')) { e.preventDefault(); $('webFind').focus(); } return; }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && root.hasAttribute('data-webfeed') && !shown('fdSheet') && !shown('fdPop') && !document.querySelector('.fv:not([hidden]), .cartp:not([hidden]), .call:not([hidden])')) { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1); }
    });
  }
  function apply() { var on = mq.matches && !off; root.classList.toggle('web', on); if (on && !side) { build(); } if (on) { paint(); } }
  if (mq.addEventListener) { mq.addEventListener('change', apply); } else if (mq.addListener) { mq.addListener(apply); }
  apply();
  window.APP_WEB = { on: function () { return root.classList.contains('web'); }, go: go, paint: paint };
}());
