/* Веб-версия: ноутбук и компьютер. Слева те же разделы и та же сфера, что на телефоне, сверху название раздела и поиск; телефон и планшет живут по-прежнему (сфера и касания).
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
  var OVER = ['APP_STAFF', 'APP_LOGO', 'APP_NUMSHOP', 'APP_NUM', 'APP_CALL', 'APP_CART', 'APP_ORDERS', 'APP_PEOPLE', 'APP_SETTINGS', 'APP_DIAL', 'APP_CARDS', 'APP_ALBUMS', 'APP_MENU', 'APP_VIEW', 'APP_PUSHTEST', 'APP_INBOX', 'APP_DINE'];
  function clear() { if (window.APP_WEBSET) { window.APP_WEBSET.close(true); } OVER.forEach(function (n) { var a = window[n], i = 0; while (a && a.back && i < 6 && a.back()) { i += 1; } }); if (shown('fdPop')) { $('fdPop').hidden = true; }
    /* страховка: ни одно окно не остаётся поверх нового раздела */
    Array.prototype.forEach.call(document.querySelectorAll('body > .ppl:not([hidden]), body > .cartp:not([hidden]), body > .dl:not([hidden]), body > .cdp:not([hidden]), body > .pt:not([hidden]), body > .mn-sheet:not([hidden]), body > .ors:not([hidden]), .fd-send:not([hidden])'), function (n) { n.hidden = true; }); }
  /* Начатое объявление не теряем: первое нажатие предупреждает, второе уходит. */
  var sure = 0;
  function stay() {
    var a = window.APP_ADS; if (!(a && a.busy && a.busy()) && (!shown('biz') || $('biz').classList.contains('inl'))) { return false; }
    if (Date.now() - sure < 6000) { sure = 0; return false; }
    sure = Date.now(); window.APP_SAM.toast(shown('biz') ? 'Страница бизнеса не сохранена. Нажмите ещё раз, чтобы уйти.' : 'Объявление ещё не подано. Нажмите ещё раз, чтобы уйти.'); return true;
  }
  function go(k) {
    /* окно настроек ложится поверх: начатое объявление под ним остаётся на месте */
    if (k === 'set') { settings(cur() ? as : ''); return; }
    if (k === 'wallet') { clear(); window.APP_WEBSET.open(k); return; }
    if (stay()) { return; } clear(); wipe(); var F = window.APP_FEED; if (!F) { return; }
    if (k === 'jobs') { F.go('new'); window.APP_COMM.shelf('jobs'); }
    else if (k === 'saved') { F.go('feed'); F.showSaved(); }
    else if (k === 'orders' && (shown('post') || shown('biz') || shown('chat'))) { F.go('feed'); $('chat').hidden = true; window.setTimeout(function () { go(k); }, 0); return; }
    else if (k === 'orders') { window.APP_ORDERS.open(); }
    else { if (k === 'feed') { var v = $('fdSaved'); if (v && v.getAttribute('aria-pressed') === 'true') { v.click(); } } F.go(k); }
    window.setTimeout(paint, 30);
  }
  function now() {
    var o = $('ordersPage'), ws = window.APP_WEBSET && window.APP_WEBSET.shown(); if (shown('dialPage')) { return 'calls'; } if (o && !o.hidden && !ws) { return 'orders'; } if (!ws && shown('fdPop') && $('wlBalance')) { return 'wallet'; } if (shown('post')) { return ''; }
    if (!ws && shown('settings')) { return 'set'; } if (shown('people') || shown('chat')) { return 'chats'; } if (shown('comm') || shown('adView')) { var j = $('cmJobTop'); return shown('comm') && j && !j.hidden ? 'jobs' : 'new'; }
    if (shown('groups') || shown('room')) { return 'comm'; } if (shown('bizView')) { return ''; } if (shown('me')) { return $('me').classList.contains('has-side') ? '' : 'me'; } if (!ws && (shown('meEdit') || shown('biz'))) { return 'me'; } var s = $('fdSaved'); return s && s.getAttribute('aria-pressed') === 'true' ? 'saved' : 'feed';
  }
  function txt(n, t) { if (n.textContent !== t) { n.textContent = t; } }
  function hid(n, h) { if (n.hidden !== h) { n.hidden = h; } }
  function att(n, k, v) { if (n.getAttribute(k) !== v) { n.setAttribute(k, v); } }
  /* ---------- поиск: одна строка на всю программу. Она ищет там, где человек сейчас, и сама говорит что ---------- */
  var SCOPE = {
    ads: { ph: 'Что ищете? Например, электрик или диван', a: 'Поиск по объявлениям' },
    jobs: { ph: 'Какая профессия? Например, водитель', a: 'Поиск работы по профессии', put: function (v) { window.APP_COMM.jobQuery(v); } },
    chats: { ph: 'Кого найти? Имя, @имя или номер', a: 'Поиск людей и чатов', put: function (v) { send('peQ', v); } },
    comm: { ph: 'Название канала или группы', a: 'Поиск каналов и групп', put: function (v, now) { window.APP_ROOMS.query(v, now); } },
    calls: { ph: 'Кому позвонить? Имя, @имя или номер', a: 'Поиск по контактам', put: function (v) { window.APP_DIAL.query(v); } },
    clients: { ph: 'Найти клиента: имя или заметка', a: 'Поиск по клиентам', put: function (v) { send('dnClFind', v); } }
  }, scopeNow = 'ads', jobMark = '';
  function send(id, v) { var n = $(id); if (n && n.value !== v) { n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })); } }
  function scope() {
    if (shown('dnShop') && $('dnClFind')) { return 'clients'; } if (shown('dialPage')) { return 'calls'; } if (document.querySelector('body > .ppl:not([hidden]), body > .cartp:not([hidden])') || shown('post') || shown('biz') || shown('bizView') || shown('me') || shown('adView')) { return 'ads'; }
    if (shown('people') || shown('chat')) { return 'chats'; } if (shown('groups') || shown('room')) { return 'comm'; } if (shown('comm') && !$('cmJobTop').hidden) { return 'jobs'; } return 'ads';
  }
  function wipe() { var i = $('webFind'); if (!i || !i.value) { return; } i.value = ''; var s = SCOPE[scopeNow]; if (s.put && scope() === scopeNow) { s.put(''); } }
  function finder() {
    var k = scope(), i = $('webFind'), s = SCOPE[k]; if (!i) { return; }
    if (k !== scopeNow) { if (i.value && document.activeElement !== i) { i.value = ''; } scopeNow = k; } att(i, 'placeholder', s.ph); att(i, 'aria-label', s.a);
    /* кнопки разделов с подписями вместо одинаковых лупы и плюса */
    var cv = !!document.querySelector('#cmJobTabs [data-job=cv].on'), g = $('groups').getAttribute('data-tab') === 'group'; label('cmJobNew', cv ? 'Разместить резюме' : 'Разместить вакансию'); label('rmNew', g ? 'Создать группу' : 'Создать канал'); label('rmSearch', 'Темы'); label('cmSearch', 'Темы');
  }
  function label(id, t) { var b = $(id), n = b && b.querySelector('.wb-tx'); if (!b) { return; } if (!n) { n = el('span', 'wb-tx'); b.appendChild(n); } txt(n, t); }
  function paint() {
    if (!side) { return; } var k = now(), wk = (window.APP_WEBSET ? window.APP_WEBSET.item() : '') ; Object.keys(items).forEach(function (x) { var on = wk ? x === (wk === 'wallet' ? 'wallet' : 'set') : x === k, n = items[x]; if (n.classList.contains('on') !== on) { n.classList.toggle('on', on); } if (on !== n.hasAttribute('aria-current')) { if (on) { n.setAttribute('aria-current', 'page'); } else { n.removeAttribute('aria-current'); } } });
    /* под окном настроек и под пультом глобус не крутим: его не видно, а ноутбук греется */
    var over = root.classList.contains('ws-open') || !!document.querySelector('body > .ppl:not([hidden]), body > .cartp:not([hidden]), body > .dl:not([hidden])'); if (root.hasAttribute('data-over') !== over) { root.toggleAttribute('data-over', over); }
    var n = window.APP_CHAT && window.APP_CHAT.unread ? window.APP_CHAT.unread() : 0, b = items.chats.querySelector('em'); txt(b, n > 99 ? '99+' : String(n)); hid(b, !n); n = window.APP_ROOMS && window.APP_ROOMS.unread ? window.APP_ROOMS.unread() : 0; b = items.comm.querySelector('em'); txt(b, n > 99 ? '99+' : String(n)); hid(b, !n); n = window.APP_DIAL && window.APP_DIAL.missed ? window.APP_DIAL.missed() : 0; b = items.calls.querySelector('em'); txt(b, n > 9 ? '9+' : String(n)); hid(b, !n);
    var c = window.APP_CART ? window.APP_CART.count() : 0, q = $('wbCart'); hid(q, !c); txt(q.querySelector('em'), String(c));
    who();
    var wf = k === 'feed' || k === 'saved'; if (root.hasAttribute('data-webfeed') !== wf) { root.toggleAttribute('data-webfeed', wf); }
    var t = shown('post') ? TITLE.post : (shown('adView') ? TITLE.ad : (TITLE[k] || (shown('bizView') ? TITLE.biz : TITLE.man))), h = top.querySelector('.wb-title'), an = shown('post') && window.APP_ADS.who ? window.APP_ADS.who() : ''; if (an) { t = ['Новое объявление', 'От имени: ' + an]; } if (shown('biz') && !$('biz').classList.contains('inl')) { t = ['Бизнес-страница', 'Заполните анкету: её увидят клиенты']; } else if (shown('bizView') && window.APP_BIZ.viewing && window.APP_BIZ.mine(window.APP_BIZ.viewing())) { var vn = window.APP_BIZ.viewing().name || ''; t = shown('dnShop') ? ['Пульт', vn] : (shown('inbox') ? ['Клиенты', vn] : TITLE.mybiz); } if (k === 'chats' && shown('chat')) { t = ['Чаты', 'Enter отправляет сообщение']; } if (k === 'comm' && shown('room')) { t = ['Каналы и группы', $('rrText') ? 'Enter отправляет сообщение' : 'Читайте и ставьте оценки']; } if (h.firstChild.textContent !== t[0] || h.lastChild.textContent !== t[1]) { h.firstChild.textContent = t[0]; h.lastChild.textContent = t[1]; }
    cats(); finder();
  }
  /* Что это за экран и что здесь делать — одной строкой, чтобы не гадать. */
  var TITLE = { feed: ['Лента', 'Листайте колёсиком или стрелками'], new: ['Объявления', 'Выберите раздел или листайте новые'], jobs: ['Работа', 'Вакансии и резюме рядом'], chats: ['Чаты', 'Выберите человека слева'], comm: ['Каналы и группы', 'Выберите слева или по теме'], calls: ['Звонки', 'Бесплатно внутри DaiFu'],
    me: ['Моя страница', 'Так вас видят другие'], saved: ['Избранное', 'То, что вы сохранили'], orders: ['Мои заказы', 'Товары, еда, брони и записи'], wallet: ['Кошелёк', 'Баланс и история'], set: ['Настройки', 'Профиль, звонки, уведомления'], post: ['Новое объявление', 'Отвечайте на вопросы по одному'], ad: ['Объявление', 'Напишите продавцу или спросите'], mybiz: ['Ваш бизнес', 'Так вас видят клиенты'], biz: ['Страница бизнеса', 'Цены, запись, отзывы'], man: ['Страница человека', 'Напишите или позвоните'] };
  /* Разделы объявлений в один ряд: до любого — одно нажатие. Те же картинки, что в каталоге. */
  var row = null;
  function cats() {
    var C = window.APP_COMM, tb = document.querySelector('#cmTabs [data-tab=trend]'); if (!C || !C.groups || !tb) { return; }
    var on = shown('comm') && !$('cmTop').hidden && tb.classList.contains('on') && !$('cmSearch').classList.contains('on');
    if (on && !row) {
      row = el('div', 'wb-cats'); row.setAttribute('aria-label', 'Разделы объявлений'); var all = el('button', 'wb-cat all'); all.type = 'button'; all.innerHTML = '<i>' + svg(IC.new) + '</i>'; all.appendChild(el('span', '', 'Все разделы')); all.addEventListener('click', function () { document.querySelector('#cmTabs [data-tab=cat]').click(); });
      /* разделы одной лентой: крупные картинки, стрелки по краям листают, ничего не спрятано */
      var sc = el('div', 'wb-cats-in'), H0 = window.APP_HERO, mv = function (d) { sc.scrollBy({ left: d * Math.max(320, sc.clientWidth - 200), behavior: 'smooth' }); }, ar = function (d) { var a = el('button', 'wb-cats-ar ' + (d < 0 ? 'l' : 'r')); a.type = 'button'; a.setAttribute('aria-label', d < 0 ? 'Предыдущие разделы' : 'Следующие разделы'); a.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + (d < 0 ? 'M14.5 5.5L8 12l6.5 6.5' : 'M9.5 5.5L16 12l-6.5 6.5') + '"></path></svg>'; a.addEventListener('click', function () { mv(d); }); return a; }, aL = ar(-1), aR = ar(1), edge = function () { aL.hidden = sc.scrollLeft < 8; aR.hidden = sc.scrollLeft + sc.clientWidth > sc.scrollWidth - 8; };
      sc.addEventListener('scroll', edge, { passive: true }); window.addEventListener('resize', edge); window.setTimeout(edge, 60); window.setTimeout(edge, 900); row.appendChild(aL); row.appendChild(sc); row.appendChild(aR); row._edge = edge; sc.appendChild(all);
      C.groups().forEach(function (g) { if (g.id === 'jobs') { return; } var b = el('button', 'wb-cat'), i = el('i'), u = C.pic.group(g), hn = 0; if (H0) { g.s.some(function (x, k) { var n = H0.com[g.id + '-' + (k + 1)]; if (n && H0.have.indexOf(n) >= 0) { hn = n; return true; } return false; }); } if (hn) { u = 'img/hero/' + hn + '.webp'; b.classList.add('light'); } b.type = 'button'; if (u) { var im = el('img'); im.src = u; im.alt = ''; im.loading = 'lazy'; i.appendChild(im); } else { i.innerHTML = g.i || ''; } b.appendChild(i); b.appendChild(el('span', '', g.n)); b.addEventListener('click', function () { C.shelf(g.id); $('cmBody').scrollTop = 0; paint(); }); sc.appendChild(b); });
      $('cmList').parentNode.insertBefore(row, $('cmList'));
    }
    if (row && row.hidden === on) { row.hidden = !on; if (on && row._edge) { window.setTimeout(row._edge, 60); } }
  }
  /* Готовые вопросы продавцу: нажал — открылась переписка, вопрос уже в строке, осталось отправить. */
  var ASK = ['Ещё есть?', 'Где посмотреть?', 'Торг есть?'], ASKM = ['Когда свободны?', 'Сколько стоит?', 'Приедете?'];
  /* лента на ноутбуке: действия с подписями стоят в панели справа, а не значками поверх картинки — картинка остаётся чистой, а новичку понятно, что делает каждая кнопка */
  var RAIL = { 'fd-like': 'Нравится', 'fd-cmt': 'Отзывы', 'fd-save': 'Сохранить', 'fd-share': 'Поделиться' };
  function rail(c) {
    if (c.getAttribute('data-rail') || c.parentNode !== $('fdList')) { return; } var sd = null, tx = null; Array.prototype.forEach.call(c.children, function (n) { if (n.classList.contains('fd-side')) { sd = n; } if (n.classList.contains('fd-text')) { tx = n; } }); if (!sd || !tx || !c.querySelector(':scope > .fd-photo')) { return; }
    c.setAttribute('data-rail', '1'); sd.classList.add('fdw-acts'); Array.prototype.forEach.call(sd.querySelectorAll('.fd-act'), function (b) { Object.keys(RAIL).forEach(function (k) { if (b.classList.contains(k)) { b.setAttribute('data-t', RAIL[k]); } }); });
    var aw = sd.querySelector('.fd-avawrap'); if (aw) { aw.setAttribute('data-t', 'Автор'); }
    tx.insertBefore(sd, tx.querySelector(':scope > .fd-btns') || tx.querySelector(':scope > .fd-report') || null);
  }
  function asks(c) {
    if (c.getAttribute('data-ask') || !c.classList.contains('fd-post')) { return; } var m = c.querySelector('.fd-btns .fd-btn.main'), bs = c.querySelector('.fd-btns'); if (!m || !bs || m.textContent !== 'Написать' || !c.querySelector('.fd-price, .fd-facts')) { return; }
    c.setAttribute('data-ask', '1'); var sub = (c.querySelector('.fd-sub') || {}).textContent || '', w = el('div', 'wb-asks'), svc = /электрик|сантехник|мастер|ремонт|красот|услуг|уборк|репетитор/i.test(sub); w.appendChild(el('span', '', 'Быстрый вопрос продавцу'));
    (svc ? ASKM : ASK).slice(0, 3).forEach(function (q) { var b = el('button', '', q); b.type = 'button'; b.addEventListener('click', function (e) { e.stopPropagation(); m.click(); var n = 0, t = window.setInterval(function () { n += 1; var f = $('chText'); if (shown('chat') && f) { window.clearInterval(t); if (!f.value) { f.value = q; f.dispatchEvent(new Event('input', { bubbles: true })); } f.focus(); } else if (n > 40) { window.clearInterval(t); } }, 100); }); w.appendChild(b); });
    bs.parentNode.insertBefore(w, bs);
  }
  /* ---------- кто я сейчас: личная страница и бизнес, одна строка под логотипом ---------- */
  var KAS = 'web.as', KBIZ = 'web.biz', as = get(KAS), lastBiz = get(KBIZ), news = {}, tileP = null, tileB = null, acts = null, more = null, lastView = null, actSig = '';
  function get(k) { try { return window.localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* без памяти: до закрытия вкладки */ } }
  function all() { var B = window.APP_BIZ; return B && B.pages ? B.pages().filter(function (p) { return p.id; }).concat(B.team ? B.team() : []) : []; }
  function biz(id) { return all().filter(function (p) { return p.id === id; })[0] || null; }
  function cur() { return as ? biz(as) : null; }
  function staffer(p) { return !!(window.APP_BIZ.staffOf && window.APP_BIZ.staffOf(p)); }
  function setAs(id) { as = id; put(KAS, id); if (id) { lastBiz = id; put(KBIZ, id); } }
  function face(box, photo, name) { var k = (photo || '') + '|' + name; if (box.getAttribute('data-f') === k) { return; } box.setAttribute('data-f', k); box.textContent = ''; if (/^(https?:|data:|blob:)/.test(photo || '') || /^[\w./-]+\.(jpe?g|png|webp)/i.test(photo || '')) { var im = el('img'); im.src = photo; im.alt = ''; box.appendChild(im); } else { box.textContent = (name || 'Я').charAt(0).toUpperCase(); } }
  function openPage(p) { if (stay()) { return false; } clear(); list(false); setAs(p ? p.id : ''); lastView = p; window.APP_FEED.go('me'); if (p) { window.APP_BIZ.view(p); } window.setTimeout(paint, 30); return true; }
  function create() { if (stay()) { return; } clear(); list(false); window.APP_FEED.go('me'); window.APP_BIZ.start(); window.setTimeout(paint, 30); }
  /* раздел «Моя страница / Мой бизнес» в меню */
  var mine = null, moreSig = '';
  var MI = { orders: IC.orders, wallet: IC.wallet, coupons: '<path d="M4 8a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2a2 2 0 000-4zM10 6v12"/>', deals: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', albums: '<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><path d="M3.500 15l4.500-4 4 3.500 3-2.500 5.500 4.500"/>', invite: '<circle cx="9.500" cy="8" r="3.400"/><path d="M3 20c0-3.400 2.800-5.600 6.500-5.600S16 16.600 16 20M18.500 7v6M15.500 10h6"/>', redeem: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', delivery: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7zM7.500 19a1.700 1.700 0 100-3.400 1.700 1.700 0 000 3.400zM17.500 19a1.700 1.700 0 100-3.400 1.700 1.700 0 000 3.400z"/>', fill: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', bring: '<path d="M12 21s-7-4.400-7-10a4.200 4.200 0 017-3 4.200 4.200 0 017 3c0 5.600-7 10-7 10z"/>', table: '<path d="M5 20V10M12 20V4M19 20v-7"/>', set: '<circle cx="12" cy="12" r="3.200"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800"/>', page: IC.me };
  function moreDraw(gold, c) {
    if (!mine) { return; } var B = window.APP_BIZ, works = !!(B && B.work && B.work(true).length), bring = !!(window.APP_BRING && window.APP_BRING.on && window.APP_BRING.on()), pw = gold && c && B && B.power ? B.power(c) : null, sig = (gold ? 'b' + (c && c.id) : 'p') + (works ? 'w' : '') + (bring ? 'r' : '') + (pw ? pw.pct : '');
    if (sig === moreSig) { return; } moreSig = sig; mine.classList.toggle('gold', !!gold); mine.firstChild.firstChild.textContent = gold ? 'Мой бизнес' : 'Моя страница'; var l = mine.lastChild; l.textContent = '';
    var free = function (fn) { return function () { if (stay()) { return; } fn(); window.setTimeout(paint, 30); }; };
    var list = gold ? [
      ['page', 'Страница', 'Так вас видят клиенты', function () { openPage(cur()); }],
      pw && pw.pct < 100 ? ['fill', 'Заполнено на ' + pw.pct + '%', pw.tip, function () { work(function () { var b = $('bvPower'); if (b) { b.click(); } }); }] : null,
      window.APP_DELIVERY && window.APP_DELIVERY.on() ? ['delivery', 'Доставка', 'Куда вы доставляете и за сколько', function () { work(function (x) { window.APP_DELIVERY.setup(x); }); }] : null,
      bring ? ['bring', 'Приведи друга', 'Акция: клиенты зовут друзей', function () { work(function (x) { window.APP_BRING.setup(x); }); }] : null,
      bring ? ['table', 'Кто привёл гостей', 'Счёт участников и награды', function () { work(function (x) { window.APP_BRING.table(x); }); }] : null,
      ['redeem', 'Погасить купон', 'Клиент показал код купона', free(function () { window.APP_FEED.redeem(); })]
      /* настроек здесь нет: они открываются шестерёнкой в левом верхнем углу (решение MMEKO: без дублей) */
    ] : [
      ['page', 'Моя страница', 'Так вас видят другие', function () { go('me'); }],
      ['orders', 'Мои заказы', 'Товары, еда, брони и записи', function () { go('orders'); }],
      /* кошелёк живёт здесь, а не отдельной кнопкой под плитками: нужен редко, а место в меню занимал постоянно */
      ['wallet', 'Кошелёк', 'Баланс и история', function () { go('wallet'); }],
      ['coupons', 'Мои купоны', 'Скидки, которые вы взяли', free(function () { window.APP_FEED.coupons(); })],
      ['deals', 'Мои запросы', 'Что вы ищете и кто ответил', free(function () { window.APP_DEALS.openList(); })],
      ['albums', 'Альбомы', 'Ваши фото и видео по темам', function () { go('me'); window.setTimeout(function () { var b = $('pfAlbumBtn'); if (b) { b.click(); } }, 250); }],
      ['invite', 'Пригласить друзей', 'Ссылка и QR-код', free(function () { if (window.APP_AUTH && window.APP_AUTH.invite) { window.APP_AUTH.invite(); } })],
      works ? ['redeem', 'Погасить купон', 'Клиент показал код купона', free(function () { window.APP_FEED.redeem(); })] : null
    ];
    list.filter(Boolean).forEach(function (x) { var b = el('button', 'wb-m'); b.type = 'button'; b.setAttribute('data-m', x[0]); b.title = x[2]; b.innerHTML = svg(MI[x[0]]); b.appendChild(el('span', '', x[1])); b.addEventListener('click', x[3]); if (x[0] === 'wallet') { b.setAttribute('data-k', 'wallet'); items.wallet = b; } l.appendChild(b); });
  }
  function work(fn) { var p = cur(); if (!p || !openPage(p)) { return; } window.setTimeout(function () { fn(p); }, 60); }
  /* Настройки: личные (id пустой) или этой бизнес-страницы. Раздел под окном остаётся на месте, начатое объявление не теряется */
  function settings(id, k) {
    var p = id ? biz(id) : null, B = window.APP_BIZ, W = window.APP_WEBSET; if (id && !p) { return false; }
    clear(); var v = B.viewing ? B.viewing() : null;
    if ((id !== as && (shown('me') || v)) || (p && v && v.id !== p.id)) { openPage(p); } else if (id !== as) { setAs(id); }
    v = B.viewing ? B.viewing() : null; if (p && !v) { B.prep(p); }
    W.open(k, id); who(); return true;
  }
  function list(on) {
    if (!more) { return; } var ch = tileB.querySelector('.wb-chev'); ch.setAttribute('aria-expanded', on ? 'true' : 'false'); more.hidden = !on; if (!on) { return; } more.textContent = '';
    all().forEach(function (p) { var b = el('button', 'wb-pg' + (p.id === (as || (shownBiz() || {}).id) ? ' on' : '')); b.type = 'button'; var a = el('i', 'wb-ava gold'); face(a, p.photo, p.name); b.appendChild(a); var t = el('span'); t.appendChild(el('strong', '', p.name || 'Бизнес')); t.appendChild(el('small', '', staffer(p) ? 'Вы сотрудник' : 'Ваш бизнес')); b.appendChild(t); var n = news[p.id] || 0; if (n) { b.appendChild(el('em', '', n > 99 ? '99+' : String(n))); } b.addEventListener('click', function () { openPage(p); }); more.appendChild(b); });
    if (window.APP_BIZ.pages().length < 3) { var c = el('button', 'wb-pg new'); c.type = 'button'; c.appendChild(el('i', 'wb-ava plus', '+')); var ct = el('span'); ct.appendChild(el('strong', '', 'Создать ещё страницу')); ct.appendChild(el('small', '', 'Бесплатно')); c.appendChild(ct); c.addEventListener('click', create); more.appendChild(c); }
    var q = tileB.getBoundingClientRect(); more.style.top = Math.round(q.bottom + 6) + 'px'; var f = more.querySelector('button'); if (f) { f.focus({ preventScroll: true }); }
  }
  /* какой бизнес стоит справа: выбранный, последний открытый или первый */
  function shownBiz() { var l = all(); return biz(as) || biz(lastBiz) || l[0] || null; }
  function whoBuild() {
    var w = el('div', 'wb-sw'); w.id = 'webWho'; w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'От чьего имени вы сейчас');
    tileP = el('button', 'wb-tile'); tileP.type = 'button'; tileP.id = 'webMe'; tileP.setAttribute('data-k', 'me'); tileP.appendChild(el('i', 'wb-ava')); tileP.appendChild(el('strong')); tileP.appendChild(el('small', '', 'Личная')); tileP.addEventListener('click', function () { openPage(null); }); w.appendChild(tileP); items.me = tileP;
    tileB = el('div', 'wb-tb'); var b = el('button', 'wb-tile gold'); b.type = 'button'; b.id = 'webBiz'; b.appendChild(el('i', 'wb-ava gold')); b.appendChild(el('strong')); b.appendChild(el('small')); var n = el('em', '', ''); n.hidden = true; b.appendChild(n); b.addEventListener('click', function () { var p = shownBiz(); if (p) { openPage(p); } else { create(); } }); tileB.appendChild(b);
    var ch = el('button', 'wb-chev'); ch.type = 'button'; ch.title = 'Все страницы'; ch.setAttribute('aria-label', 'Все мои бизнес-страницы'); ch.setAttribute('aria-expanded', 'false'); ch.innerHTML = svg(IC.down); ch.addEventListener('click', function (e) { e.stopPropagation(); list(more.hidden); }); tileB.appendChild(ch); w.appendChild(tileB); side.appendChild(w);
    acts = el('div', 'wb-acts'); acts.id = 'webActs'; side.appendChild(acts);
    more = el('div', 'wb-more'); more.id = 'webMore'; more.hidden = true; document.body.appendChild(more);
    document.addEventListener('click', function (e) { if (!more.hidden && !more.contains(e.target)) { list(false); } }); document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !more.hidden) { list(false); ch.focus(); } });
    count(); window.setInterval(function () { if (!document.hidden) { count(); } }, 45000);
  }
  /* новое по бизнесу: заказы и записи плюс клиенты, которые ждут ответа */
  function count() {
    var S = window.APP_SERVER, l = all(); if (!root.classList.contains('web') || !l.length || !S || !S.available || !S.available()) { return; } var a = {}, b = {}, sum = function () { news = {}; l.forEach(function (p) { news[p.id] = (a[p.id] || 0) + (b[p.id] || 0); }); who(); };
    if (S.dineBadge) { S.dineBadge().then(function (d) { ((d && d.shops) || []).forEach(function (s) { a[s.shop] = Number(s.fresh) || 0; }); sum(); }, function () { /* без связи — без цифр */ }); }
    if (window.APP_INBOX && window.APP_INBOX.badge) { window.APP_INBOX.badge().then(function (c) { Object.keys(c || {}).forEach(function (k) { b[k] = Number(c[k]) || 0; }); sum(); }, function () { /* без связи */ }); }
  }
  var had = 0;
  function who() {
    if (!tileP) { return; } var B = window.APP_BIZ, me = window.APP_ME && window.APP_ME.card ? window.APP_ME.card() : {}, l = all();
    /* открыл свою бизнес-страницу из другого места — значит, сейчас он бизнес; вернулся на личную — снова он сам */
    var v = B && B.viewing ? B.viewing() : null; if (v !== lastView) { if (v && B.mine(v) && v.id) { setAs(v.id); } else if (!v && lastView && shown('me') && !$('me').classList.contains('has-side')) { setAs(''); } lastView = v; }
    if (l.length !== had) { had = l.length; count(); }
    var c = cur(), p = shownBiz(), nm = me.name || 'Моя страница', gold = !!c; if (root.hasAttribute('data-biz') !== gold) { root.toggleAttribute('data-biz', gold); }
    face(tileP.firstChild, me.photo, nm); txt(tileP.children[1], nm); att(tileP, 'aria-pressed', gold ? 'false' : 'true'); att(tileP, 'title', 'Личная страница: ' + nm);
    var t = tileB.firstChild, n = p ? news[p.id] || 0 : 0, em = t.lastChild; t.classList.toggle('new', !p); tileB.lastChild.hidden = !p;
    if (p) { if (t.firstChild.classList.contains('plus')) { t.firstChild.classList.remove('plus'); } face(t.firstChild, p.photo, p.name); txt(t.children[1], p.name || 'Бизнес'); txt(t.children[2], staffer(p) ? 'Сотрудник' : 'Бизнес'); att(t, 'title', 'Бизнес: ' + (p.name || '')); att(t, 'aria-pressed', gold ? 'true' : 'false'); }
    else { if (!t.firstChild.classList.contains('plus')) { t.firstChild.classList.add('plus'); } if (t.firstChild.hasAttribute('data-f')) { t.firstChild.removeAttribute('data-f'); } txt(t.firstChild, '+'); txt(t.children[1], 'Создать бизнес-страницу'); txt(t.children[2], 'Бесплатно'); att(t, 'title', 'Создать бизнес-страницу'); t.removeAttribute('aria-pressed'); }
    txt(em, n > 99 ? '99+' : String(n)); hid(em, !n); att(t, 'aria-label', p ? 'Бизнес: ' + (p.name || '') + (n ? ', новых: ' + n : '') : 'Создать бизнес-страницу, бесплатно');
    var w = $('wbMe'); if (w) { var a = w.lastChild; if (a.classList.contains('gold') !== gold) { a.classList.toggle('gold', gold); } face(a, gold ? c.photo : me.photo, gold ? c.name : nm); txt(w.querySelector('strong'), gold ? c.name : nm); txt(w.querySelector('small'), gold ? (staffer(c) ? 'Сотрудник' : 'Бизнес') : 'Личная страница'); att(w, 'title', 'Сейчас вы: ' + (gold ? c.name : nm)); }
    [].forEach.call(acts.querySelectorAll('[data-b]'), function (b) { b.classList.toggle('on', shown(b.getAttribute('data-b') === 'orders' ? 'dnShop' : 'inbox')); });
    /* шестерёнка в углу: чьи настройки откроет; точка — на бизнес-странице есть что доделать */
    var g = items.set; if (g) { var gt = 'Настройки: ' + (gold ? c.name || 'бизнес' : nm), nw = gold && shown('bizView') && !$('bvSetBtn').hidden && $('bvSetBtn').classList.contains('news'); att(g, 'title', gt); att(g, 'aria-label', gt); if (g.classList.contains('news') !== nw) { g.classList.toggle('news', nw); } }
    /* быстрые кнопки: у человека свои, у бизнеса свои */
    moreDraw(gold, c);
    var sg = gold ? 'b' : 'p'; if (sg !== actSig) { actSig = sg; acts.textContent = ''; acts.hidden = !gold; (gold ? [['orders', 'Пульт', 'Пульт: заказы, брони и записи клиентов', function () { work(function (x) { if (window.APP_DINE && window.APP_DINE.pult) { window.APP_DINE.pult(x); } }); }], ['chats', 'Клиенты', 'Чаты с клиентами', function () { work(function (x) { if (window.APP_INBOX) { window.APP_INBOX.open(x); } }); }]] : []).forEach(function (x) { var b = el('button', 'wb-act'); b.type = 'button'; b.title = x[2]; b.innerHTML = svg(IC[x[0]]); b.appendChild(el('span', '', x[1])); if (x[3]) { b.setAttribute('data-b', x[0]); b.addEventListener('click', x[3]); } else { b.setAttribute('data-k', x[0]); items[x[0]] = b; b.addEventListener('click', function () { go(x[0]); }); } acts.appendChild(b); }); }
  }
  function item(k, t, box) { var b = el('button', 'wb-i'); b.type = 'button'; b.setAttribute('data-k', k); b.title = t; b.innerHTML = '<i class="wb-ic">' + svg(IC[k]) + '</i>'; b.appendChild(el('span', '', t)); if (k === 'chats' || k === 'comm' || k === 'calls') { var e = el('em', k === 'calls' ? 'red' : '', ''); if (k === 'calls') { e.title = 'Пропущенные звонки'; } e.hidden = true; b.appendChild(e); } b.addEventListener('click', function () { go(k); }); items[k] = b; box.appendChild(b); }
  function step(d) { var l = $('fdList'); if (l) { l.scrollBy({ top: d * l.clientHeight, behavior: 'smooth' }); } }
  function build() {
    side = el('aside', 'wb-side'); side.id = 'webSide'; side.setAttribute('aria-label', 'Меню');
    var br = el('button', 'wb-brand'); br.type = 'button'; br.setAttribute('aria-label', 'DaiFu, лента'); var im = el('img'); im.src = 'welcome/img/mark.webp'; im.alt = ''; im.width = 40; im.height = 40; br.appendChild(im); var wm = el('img', 'wb-word'); wm.src = 'img/daifu.webp'; wm.alt = 'DaiFu'; wm.width = 76; wm.height = 21; br.appendChild(wm); br.addEventListener('click', function () { go('feed'); });
    /* самый верхний левый угол: настройки той страницы, которая сейчас активна. Значок тот же, что на телефоне */
    var hd = el('div', 'wb-head'), gr = el('button', 'wb-gear'); gr.type = 'button'; gr.id = 'webGear'; gr.setAttribute('data-k', 'set'); gr.innerHTML = $('pfSettings').querySelector('svg').outerHTML; gr.appendChild(el('span', '', 'Настройки')); gr.title = 'Настройки'; gr.addEventListener('click', function () { go('set'); }); items.set = gr; hd.appendChild(gr); hd.appendChild(br); side.appendChild(hd);
    whoBuild();
    var add = el('button', 'wb-add'); add.type = 'button'; add.id = 'webAdd'; add.title = 'Подать объявление'; add.innerHTML = svg(IC.plus); add.appendChild(el('span', '', 'Подать объявление')); add.addEventListener('click', function () { if (shown('post') || stay()) { return; } clear(); window.APP_FEED.go('post'); }); side.appendChild(add);
    var a = el('nav', 'wb-nav'); a.setAttribute('aria-label', 'Разделы'); [['feed', 'Лента'], ['new', 'Объявления'], ['jobs', 'Работа'], ['chats', 'Чаты'], ['comm', 'Каналы и группы'], ['calls', 'Звонки']].forEach(function (x) { item(x[0], x[1], a); }); var mid = el('div', 'wb-mid'); mid.id = 'webMid'; mid.appendChild(a); side.appendChild(mid);
    /* всё своё — раскрывающимся разделом в меню: у человека «Моя страница», у бизнеса «Мой бизнес». Сама страница остаётся чистой */
    mine = el('div', 'wb-mine'); mine.id = 'webMine'; var mh = el('button', 'wb-mine-h'); mh.type = 'button'; mh.id = 'webMineH'; mh.innerHTML = '<span></span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    mh.addEventListener('click', function () { var o = !mine.classList.contains('open'); mine.classList.toggle('open', o); mid.scrollTo({ top: 0, behavior: 'smooth' }); mh.setAttribute('aria-expanded', o ? 'true' : 'false'); try { window.localStorage.setItem('web.more', o ? '1' : '0'); } catch (e) { /* закрыто */ } });
    var ml = el('div', 'wb-mine-l'); ml.id = 'webMineL'; mine.appendChild(mh); mine.appendChild(ml); var tall = window.innerHeight >= 1140, mo = tall; try { var sv = window.localStorage.getItem('web.more'); mo = sv === null ? tall : sv === '1'; } catch (e2) { mo = tall; } mine.classList.toggle('open', mo); mh.setAttribute('aria-expanded', mo ? 'true' : 'false'); mid.insertBefore(mine, mid.firstChild);   /* решение MMEKO: своё — сразу под «Подать объявление», разделы приложения ниже */
    var v = el('button', 'wb-voice'); v.type = 'button'; v.id = 'webVoice'; v.title = 'Сказать DaiFu'; v.innerHTML = '<i class="wb-orb"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0013 0M12 17.500V21"/></svg></i>'; v.appendChild(el('strong', '', 'Сказать DaiFu')); v.appendChild(el('small', '', '«Найди электрика»')); v.addEventListener('click', function () { window.APP_SAM.voice(); }); side.appendChild(v);
    top = el('header', 'wb-top'); top.id = 'webTop';
    var h = el('div', 'wb-title'); h.appendChild(el('strong', '', 'Лента')); h.appendChild(el('span', '', '')); top.appendChild(h);
    var f = el('form', 'wb-find'); f.setAttribute('role', 'search'); f.innerHTML = svg(IC.find); var i = el('input'); i.type = 'search'; i.id = 'webFind'; i.maxLength = 60; i.placeholder = 'Что ищете? Например, электрик или диван'; i.setAttribute('aria-label', 'Поиск по объявлениям'); i.autocomplete = 'off'; f.appendChild(i); f.appendChild(el('kbd', '', '/'));
    /* ищет строка сверху; второе такое же поле внутри раздела на ноутбуке спрятано */
    var put = function () { var c = $('cmFind'); if (c.value !== i.value) { c.value = i.value; c.dispatchEvent(new Event('input', { bubbles: true })); } };
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var s = SCOPE[scope()], v = i.value.trim(); if (s.put) { s.put(v, true); return; } if (!v || stay()) { return; }
      clear(); window.APP_FEED.go('find'); $('cmFind').value = v; window.APP_COMM.find(true); $('cmBody').scrollTop = 0; paint();
    });
    var wait = 0;
    i.addEventListener('input', function () { var s = SCOPE[scope()]; if (s.put) { window.clearTimeout(wait); wait = window.setTimeout(function () { s.put(i.value.trim()); }, 160); return; } if (shown('comm') && $('cmSearch').classList.contains('on')) { put(); } });
    i.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (i.value) { e.preventDefault(); e.stopPropagation(); i.value = ''; i.dispatchEvent(new Event('input')); } else { i.blur(); } } });
    $('cmSearch').addEventListener('click', function () { if (!root.classList.contains('web')) { return; } if ($('cmSearch').classList.contains('on')) { i.focus(); } else { i.value = ''; } });
    top.appendChild(f);
    var r = el('div', 'wb-right'), mk = function (k, t, short) { var b = el('button', 'wb-ti'); b.type = 'button'; b.setAttribute('data-k', k); b.title = t; b.innerHTML = svg(IC[k]); b.appendChild(el('span', '', short || t)); b.addEventListener('click', function () { go(k); }); items[k] = b; return b; };
    r.appendChild(mk('saved', 'Избранное')); r.appendChild(mk('orders', 'Мои заказы', 'Заказы'));
    var hp = el('button', 'wb-ti'); hp.type = 'button'; hp.id = 'wbHelp'; hp.title = 'С чего начать'; hp.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M9.4 9.3a2.7 2.7 0 1 1 3.9 2.4c-.8.5-1.3 1-1.3 2"></path><path d="M12 17.2v.1"></path></svg>'; hp.appendChild(el('span', '', 'Помощь')); hp.addEventListener('click', function () { if (window.APP_HELLO) { window.APP_HELLO.show(); } }); r.appendChild(hp);
    var q = el('button', 'wb-ti'); q.type = 'button'; q.id = 'wbCart'; q.title = 'Корзина'; q.setAttribute('aria-label', 'Корзина'); q.innerHTML = svg(IC.cart); q.appendChild(el('span', '', 'Корзина')); q.appendChild(el('em', '', '')); q.hidden = true; q.addEventListener('click', function () { if (stay()) { return; } clear(); window.APP_CART.open(); }); r.appendChild(q);
    /* справа вверху только видно, от чьего имени человек сейчас; всё остальное — в меню слева */
    var me = el('div', 'wb-who'); me.id = 'wbMe'; var wt = el('span', 'wb-who-t'); wt.appendChild(el('strong')); wt.appendChild(el('small')); me.appendChild(wt); me.appendChild(el('i', 'wb-ava'));
    r.appendChild(me); top.appendChild(r);
    document.body.insertBefore(top, document.body.firstChild); document.body.insertBefore(side, document.body.firstChild);
    var st = el('div', 'wb-step'); [['up', 'Предыдущая', -1], ['down', 'Следующая', 1]].forEach(function (x) { var b = el('button'); b.type = 'button'; b.title = x[1]; b.setAttribute('aria-label', x[1] + ' публикация'); b.innerHTML = svg(IC[x[0]]); b.addEventListener('click', function () { step(x[2]); }); st.appendChild(b); }); $('feed').appendChild(st);
    var seen = function () { if (!root.classList.contains('web')) { return; } Array.prototype.forEach.call(document.querySelectorAll('#fdList > .fd-post, #adBody > .fd-post, #adBody .fd-post'), asks); Array.prototype.forEach.call(document.querySelectorAll('#fdList > .fd-card'), rail); }; ['fdList', 'adBody'].forEach(function (id) { new MutationObserver(seen).observe($(id), { childList: true, subtree: false }); }); seen();
    Array.prototype.forEach.call(document.querySelectorAll('#cmTabs button'), function (b) { new MutationObserver(paint).observe(b, { attributes: true, attributeFilter: ['class'] }); }); new MutationObserver(paint).observe($('cmSearch'), { attributes: true, attributeFilter: ['class'] }); new MutationObserver(paint).observe($('cmTop'), { attributes: true, attributeFilter: ['hidden'] });
    var due = 0, soon = function () { if (!due) { due = window.setTimeout(function () { due = 0; paint(); }, 20); } };
    var mo = new MutationObserver(soon); mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('click', function () { window.setTimeout(soon, 0); });
    ['dockPeople'].forEach(function (id) { mo.observe($(id), { attributes: true, attributeFilter: ['class'] }); }); mo.observe($('meBtnPic'), { childList: true, subtree: true, characterData: true }); if ($('fdSaved')) { mo.observe($('fdSaved'), { attributes: true, attributeFilter: ['aria-pressed'] }); }
    /* правая половина чатов, пока переписка не выбрана */
    var em = el('div', 'wb-empty'); em.id = 'webEmpty'; em.appendChild(el('i')); var emH = el('strong', '', 'Выберите чат слева'), emP = el('p', '', 'Или найдите человека по имени, @имени или номеру.'), emB = el('div', 'wb-empty-b'); em.appendChild(emH); em.appendChild(emP); em.appendChild(emB);
    /* чатов ещё нет — «выберите чат слева» сбивает с толку. Говорим, как начать переписку, и даём две кнопки */
    [['Найти человека', function () { var f = $('webFind'); if (f) { f.focus(); } }, 'pf-main'], ['Открыть объявления', function () { go('new'); }, 'pf-ghost']].forEach(function (x) { var b0 = el('button', x[2], x[0]); b0.type = 'button'; b0.addEventListener('click', x[1]); emB.appendChild(b0); });
    var emDraw = function () { var none = !document.querySelector('#peList > *, #people .pe-row, #people .ch-row'); var pe = $('peEmpty'); if (pe) { none = !pe.hidden; } emH.textContent = none ? 'Чатов пока нет' : 'Выберите чат слева'; emP.textContent = none ? 'Найдите человека по имени, @имени или номеру в строке сверху. Или напишите продавцу прямо из объявления.' : 'Или найдите человека по имени, @имени или номеру.'; emB.hidden = !none; };
    new MutationObserver(emDraw).observe($('peEmpty'), { attributes: true, attributeFilter: ['hidden'] }); emDraw();
    $('people').parentNode.insertBefore(em, $('people').nextSibling);
    Array.prototype.forEach.call(document.querySelectorAll('#cmJobTabs button, #rmTabC, #rmTabG'), function (b) { b.addEventListener('click', function () { var s = SCOPE[scope()], v = $('webFind').value.trim(); soon(); if (v && s.put) { window.setTimeout(function () { s.put(v); }, 0); } }); });
    window.setInterval(function () { if (!document.hidden) { paint(); } }, 3000);
    /* мышью можно перетащить снимок в объявление и в переписку; в переписку снимок ещё и вставляется через Ctrl+V */
    var drop = el('div', 'wb-drop'); drop.id = 'webDrop'; drop.hidden = true; drop.appendChild(el('strong', '')); document.body.appendChild(drop);
    var DOC = /\.(pdf|docx?|xlsx?|pptx?|txt|zip|rar)$/i;
    function goal(files) {
      var l = Array.prototype.slice.call(files || []), pic = l.filter(function (f) { return /^image\//.test(f.type); }), med = l.filter(function (f) { return /^(image|video)\//.test(f.type); });
      if (shown('post') && $('poPhoto')) { return med.length ? { id: 'poFile', f: med } : null; }
      if (shown('chat')) { if (pic.length) { return { id: 'chFile', f: [pic[0]] }; } var d = l.filter(function (f) { return DOC.test(f.name); }); return d.length ? { id: 'chDoc', f: [d[0]] } : null; }
      if (shown('room')) { return med.length && window.APP_ROOMS.media() ? { id: 'rrFile', f: [med[0]] } : null; }
      return null;
    }
    function give(files) { var g = goal(files); if (!g) { return false; } var t = new DataTransfer(); g.f.forEach(function (f) { t.items.add(f); }); $(g.id).files = t.files; $(g.id).dispatchEvent(new Event('change', { bubbles: true })); return true; }
    var place = function () { return root.classList.contains('web') ? (shown('post') && $('poPhoto') ? 'Отпустите: фото и видео добавятся в объявление' : (shown('chat') ? 'Отпустите: отправим в этот чат' : (shown('room') && window.APP_ROOMS.media() ? 'Отпустите: фото или видео встанет в строку сообщения' : ''))) : ''; };
    document.addEventListener('dragover', function (e) { if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) { return; } e.preventDefault(); var w = place(); e.dataTransfer.dropEffect = w ? 'copy' : 'none'; drop.firstChild.textContent = w; drop.hidden = !w; });
    document.addEventListener('dragleave', function (e) { if (!e.relatedTarget) { drop.hidden = true; } });
    document.addEventListener('drop', function (e) { if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) { return; } e.preventDefault(); drop.hidden = true; if (place() && !give(e.dataTransfer.files)) { window.APP_SAM.toast(shown('chat') ? 'Так можно отправить фото или документ.' : 'Сюда добавляются только фото и видео.'); } });
    var pasted = 0;
    document.addEventListener('paste', function (e) { if (!root.classList.contains('web') || (!shown('chat') && !shown('room')) || !e.clipboardData || !e.clipboardData.files.length) { return; } if (!goal(e.clipboardData.files)) { return; } e.preventDefault();
      if (!shown('chat')) { give(e.clipboardData.files); return; }   // в каналах и группах снимок сначала встаёт в строку, отправка отдельно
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
  window.APP_WEB = { settings: settings, biz: shownBiz, pult: function (id) { var p = biz(id); if (!p || !window.APP_DINE || !openPage(p)) { return; } window.setTimeout(function () { window.APP_DINE.pult(p); }, 60); }, as: function () { return root.classList.contains('web') && cur() ? as : ''; }, count: count, on: function () { return root.classList.contains('web'); }, go: go, paint: paint };
}());
