/* Окно «Настройки» на ноутбуке: слева список функций страницы, справа настройки выбранной. У личной страницы и у бизнеса списки свои.
   Экраны те же, что на телефоне: окно берёт готовый экран к себе и возвращает на место, когда закрывается. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, root = document.documentElement;
  function el(t, c, x) { var n = document.createElement(t); if (c) { n.className = c; } if (x !== undefined) { n.textContent = x; } return n; }
  function svg(d, s) { return '<svg width="' + (s || 22) + '" height="' + (s || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var IC = {
    me: '<circle cx="12" cy="8" r="3.600"/><path d="M5 20c0-3.600 3-6 7-6s7 2.400 7 6"/>', orders: '<path d="M6 3.500h12v17l-2.500-1.600L13 20.500l-2.500-1.600L8 20.500l-2-1.300zM9 8.500h6M9 12.500h6"/>', saved: '<path d="M6 4h12v17l-6-4-6 4z"/>',
    wallet: '<rect x="3.500" y="6" width="17" height="13" rx="2.500"/><path d="M3.500 10h17M16 14.500h1.500"/>', calls: '<path d="M6 4h3l1.500 4.500-2 1.500a11 11 0 005.500 5.500l1.500-2L20 15v3a2 2 0 01-2 2A14 14 0 014 6a2 2 0 012-2z"/>', nums: '<path d="M9 4L7 20M17 4l-2 16M4.500 9h16M3.500 15h16"/>',
    invite: '<circle cx="9" cy="8" r="3.200"/><path d="M3.500 19c.6-3.200 2.800-5 5.500-5s4.900 1.800 5.500 5M18 8v6M15 11h6"/>', common: '<circle cx="12" cy="12" r="3"/><path d="M12 3.500v2.300M12 18.200v2.300M3.500 12h2.300M18.200 12h2.300M6 6l1.600 1.600M16.400 16.400L18 18M18 6l-1.600 1.600M7.600 16.400L6 18"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    page: '<path d="M4 9.500l1.500-5h13l1.500 5M4 9.500a2.700 2.700 0 005.300 0 2.700 2.700 0 005.400 0 2.700 2.700 0 005.300 0M5.500 12.500V20h13v-7.500M10 20v-4.500h4V20"/>', menu: '<path d="M5 6h1M5 12h1M5 18h1M9.500 6H19M9.500 12H19M9.500 18H19"/>', recv: '<path d="M8 4.500h8v3H8zM8 6H6v14.500h12V6h-2M9 13.500l2 2 4-4"/>',
    clients: '<path d="M4 5h12v8.500H9L5.500 16.500V13.500H4zM19 9h1.500v8.500H19v3l-3.500-3H10"/>', staff: '<circle cx="9" cy="9" r="3.200"/><path d="M3.500 19c0-3 2.500-5 5.500-5s5.500 2 5.500 5M16 6.200a3 3 0 010 5.600M17.500 14.300c1.900.7 3 2.300 3 4.700"/>', link: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.200"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.200"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.200"/><path d="M13.500 13.500h3v3h-3zM20 13.500v3M16.500 20H20v-.5M13.500 20v-.5"/>',
    own: '<path d="M12 3.500l7 2.800v5.200c0 4.300-2.900 7.800-7 9-4.100-1.200-7-4.700-7-9V6.300z"/><path d="M12 8.500v4M12 15.500v.3"/>'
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
  /* ---------- бизнес: те же функции, что на телефоне, по порядку важности. Сотруднику — только то, на что у него есть право ---------- */
  function shop() { var B = A('APP_BIZ'), l = B.pages ? B.pages().concat(B.team ? B.team() : []) : []; return l.filter(function (p) { return p.id === biz; })[0] || null; }
  function bizList() {
    var B = A('APP_BIZ'), D = A('APP_DINE'), S = A('APP_SERVER'), p = shop(), out = [], top, food, can; if (!p) { return out; }
    top = B.top(p); food = B.food(p); var vw = B.viewing(), nonum = !!vw && vw.id === biz && $('bvSetBtn').classList.contains('news'); can = function (r) { return B.has(p, r); };
    var form = function (t, part, d) { return { t: t, d: d, id: 'biz', part: part, open: function () { B.inline(shop(), { need: need, done: bizDone, fail: function () { pend = null; } }); }, shut: function () { B.inlineOff(); } }; };
    var fill = function () { var w = B.power(shop()); return w.pct < 100 ? 'Заполнено на ' + w.pct + '%. ' + w.tip : 'Так страницу видят клиенты.'; };
    if (top) {
      out.push({ k: 'page', t: 'Страница', s: 'Название, адрес, часы', tabs: [form('О бизнесе', 'about', fill), form('Каталог', 'cat', 'Чем вы занимаетесь и где вас найдут.'), form('Адрес', 'where', 'Где вы работаете и как к вам добраться.'), form('Фото и видео', 'media', 'До 30 снимков и роликов вашей работы.'),
        { t: 'Логотип', d: 'Знак рядом с названием и на ваших фото.', id: 'lgoSheet', open: function () { var L = A('APP_LOGO'), me = this; L.open(shop(), true); if (L.cached(biz) === undefined) { L.get(biz).then(function () { if (scr === me) { L.open(shop(), true); } }); } } }] });
    } else if (can('menu')) { out.push({ k: 'page', t: 'Фото и видео', s: 'Снимки вашей работы', d: 'До 30 снимков и роликов.', one: form('', 'media', 'До 30 снимков и роликов.') }); }
    if (can('menu')) {
      var items = form(food ? 'Фирменные блюда' : '', 'items', food ? 'Их гость увидит первыми, ещё до меню.' : 'Что вы предлагаете и сколько это стоит.');
      out.push(food && A('APP_MENU').edit ? { k: 'menu', t: 'Меню и цены', s: 'Блюда, разделы, цены', tabs: [{ t: 'Меню', d: 'Закончилось — выключите щелчком.', id: 'menuEd', open: function () { A('APP_MENU').edit(); } }, items] } : { k: 'menu', t: 'Услуги и цены', s: 'Что вы предлагаете', one: items });
    }
    if (can('setup') && D.settings) { out.push({ k: 'recv', t: food ? 'Приём заказов' : 'Запись клиентов', s: food ? 'Заказы, бронь, банкеты' : 'Дни, часы, длительность', d: food ? 'Что вы принимаете через DaiFu. Новые заказы приходят в «Пульт».' : 'Клиенты записываются сами. Новые записи приходят в «Пульт».', id: 'dnShop', open: function () { D.settings(shop()); } }); }
    var cl = []; if (can('chat') && A('APP_INBOX').open) { cl.push({ t: 'Переписка', d: 'Клиенты, которые написали вашей странице.', id: 'inbox', open: function () { A('APP_INBOX').open(shop()); } }); }
    if (can('orders') && D.clients) { cl.push({ t: 'Все клиенты', d: 'Кто заказывал, бронировал или записывался.', id: 'dnShop', open: function () { D.clients(shop()); } }); }
    if (cl.length) { out.push(cl.length > 1 ? { k: 'clients', t: 'Клиенты', s: 'Переписка и список', tabs: cl } : { k: 'clients', t: 'Клиенты', s: cl[0].t, one: cl[0] }); }
    if (top && A('APP_STAFF').open) { out.push({ k: 'staff', t: 'Сотрудники', s: 'Кто вам помогает', d: 'Дайте помощнику доступ без своего пароля.', id: 'stSheet', open: function () { A('APP_STAFF').open(shop()); } }); }
    if (top) { out.push({ k: 'calls', t: 'Звонки и номер', s: nonum ? 'Нет номера: подключите' : 'Кто и когда звонит', news: nonum, tabs: [{ t: 'Звонки', d: 'Могут ли клиенты звонить и в какие часы.', id: 'callRules', open: function () { A('APP_CALL').rules(biz); } }, { t: 'Номер', d: 'По номеру страницу находят и звонят внутри DaiFu.', id: 'myNums', open: function () { A('APP_NUM').mine(biz); } }] }); }
    if (top && A('APP_BRING').on && A('APP_BRING').on()) { out.push({ k: 'bring', t: 'Приведи друга', s: 'Клиенты зовут друзей', d: 'Клиент зовёт друга — оба получают подарок, вы получаете нового гостя.', tabs: [{ t: 'Акция', d: 'Подарок гостю, награда тому, кто привёл, и срок.', id: 'brgSet', open: function () { A('APP_BRING').setup(shop()); } }, { t: 'Кто привёл', d: 'Кто сколько гостей привёл: открыли, подписались, заказали.', id: 'brgTable', open: function () { A('APP_BRING').table(shop()); } }] }); }
    if (D.link) { var lk = { t: 'Ссылка', d: 'Для Instagram, TikTok и сообщений.', id: 'dnQr', open: function () { D.link(shop()); } }; out.push(food && D.qr ? { k: 'link', t: 'Ссылка и QR', s: 'Для Instagram и столов', tabs: [lk, { t: 'QR на стол', d: 'Гость наводит камеру и видит ваше меню.', id: 'dnQr', open: function () { D.qr(shop()); } }] } : { k: 'link', t: 'Ссылка и QR', s: 'Для Instagram и рекламы', one: lk }); }
    var ow = { t: top ? 'Удаление' : '', d: top ? 'Страницу нельзя будет вернуть.' : 'Уведомления и работа с этой страницей.', own: own };
    out.push(top && S.shopHandoverState && D.hand ? { k: 'own', t: 'Управление', s: 'Передать или удалить', last: true, tabs: [{ t: 'Передача', d: 'Скрыть страницу или передать её владельцу.', id: 'dnShop', open: function () { D.hand(shop()); } }, ow] } : { k: 'own', t: 'Управление', s: top ? 'Удалить страницу' : 'Уведомления, уйти', last: true, one: ow });
    return out;
  }
  /* чего не хватает в анкете — открываем ту часть, где это поле */
  var PART = { bzName: 'about', bzVenue: 'about', bzKind: 'cat', bzItems: 'items', bzWhere: 'where', bzMedia: 'media' };
  /* открыть нужную часть анкеты из другой строки: например, часы работы из приёма заказов */
  function part(p) { var ok = false; guard(function () { LIST.some(function (it) { var s = (it.tabs || [it.one]).filter(function (x) { return x && x.part === p; })[0]; if (!s) { return false; } ok = true; head(it); show(s); return true; }); }); return ok; }
  function need(step) { pend = null; var p = PART[step]; if (!scr || scr.part === p) { return; } LIST.some(function (it) { var s = (it.tabs || [it.one]).filter(function (x) { return x && x.part === p; })[0]; if (!s) { return false; } if (it !== item) { head(it); } show(s); return true; }); }
  var changed = false;
  function bizDone() { changed = true; paintWho(); if (scr && typeof scr.d === 'function') { hS.textContent = scr.d(); } var f = pend; pend = null; if (f) { f(); } }
  /* управление: хозяину — удаление, сотруднику — уведомления и выход */
  function own(h) {
    var B = A('APP_BIZ'), p = shop(), top = B.top(p), S = A('APP_SERVER'), bx = el('div', 'ws-own');
    var card = function (t, d, bt, cls, fn) { var c = el('div', 'ws-card'), x = el('div'); x.appendChild(el('strong', '', t)); x.appendChild(el('p', '', d)); c.appendChild(x); var b = el('button', 'ws-act' + (cls ? ' ' + cls : ''), bt); b.type = 'button'; b.addEventListener('click', function () { fn(b, c); }); c.appendChild(b); bx.appendChild(c); return b; };
    var twice = function (b, sure, fn) { if (b.getAttribute('data-sure') !== '1') { var was0 = b.textContent; b.setAttribute('data-sure', '1'); b.textContent = sure; window.setTimeout(function () { if (b.isConnected && !b.disabled) { b.removeAttribute('data-sure'); b.textContent = was0; } }, 5000); return; } b.disabled = true; fn().then(null, function () { b.disabled = false; b.removeAttribute('data-sure'); A('APP_SAM').toast('Не получилось. Проверьте связь.'); }); };
    if (top) { card('Удалить эту страницу', 'Вернуть её будет нельзя. Ваша личная страница останется.' + (S.shopHandoverState ? ' Нужно только спрятать бизнес на время? Откройте «Передача» и скройте страницу.' : ''), 'Удалить', 'bad', function (b) { twice(b, 'Да, удалить навсегда', function () { return B.remove(p).then(function () { close(true); }); }); }).id = 'wsDel'; }
    else {
      if (S.shopStaffMute && B.has(p, 'orders')) { card('Уведомления этой страницы', p.mute ? 'Выключены: о новых заказах не сообщаем.' : 'Включены: новые заказы приходят вам.', p.mute ? 'Включить' : 'Выключить', '', function (b) { b.disabled = true; B.mute(p).then(function () { if (scr && scr.own === own) { show(scr); } }, function () { b.disabled = false; A('APP_SAM').toast('Не получилось. Проверьте связь.'); }); }).id = 'wsMute'; }
      if (S.shopStaffDel) { card('Перестать быть сотрудником', 'Страница пропадёт из ваших, доступ закроется.', 'Уйти', 'bad', function (b) { twice(b, 'Да, уйти', function () { return B.quit(p).then(function () { close(true); }); }); }).id = 'wsLeave'; }
    }
    h.appendChild(bx);
  }
  var biz = '', LIST = ME, swEl = null, askEl = null;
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
  var PAGES = '.page, body > .ppl, body > .cartp, body > .dl, body > .cdp, body > .fv', MINE = { callFam: 1, numShop: 1, pushTest: 1, bizCat: 1 }, tm = 0;
  function pages() { return Array.prototype.filter.call(document.querySelectorAll(PAGES), function (n) { return !n.hidden && !MINE[n.id] && !(win && win.contains(n)); }); }
  function check() {
    if (!shown() || busy) { return; } var b = was || []; if (pages().some(function (n) { return b.indexOf(n) < 0; })) { close(true); return; }
    if (node && node.hidden && scr) { window.clearTimeout(tm); tm = window.setTimeout(function () { if (shown() && node && node.hidden && scr) { var s = scr; give(); show(s); } }, 350); }
  }
  var watch = new MutationObserver(function () { window.setTimeout(check, 0); });
  function show(s) {
    /* части одной анкеты: сама анкета остаётся, меняется только видимая часть — написанное не теряется */
    var same = node && node.id === 'biz' && s.id === 'biz' && !node.hidden;
    if (!same) { give(); host.textContent = ''; } scr = s; host.scrollTop = 0; hS.textContent = (typeof s.d === 'function' ? s.d() : s.d) || ''; busy = true;
    if (s.own) { s.own(host); } else if (!same) { s.open(); take(s.id); if (node) { node.hidden = false; } }
    if (s.part && node) { labels(); node.setAttribute('data-part', s.part); $('bizBody').scrollTop = 0; } busy = false;
    Array.prototype.forEach.call(tabsEl.children, function (b) { b.setAttribute('aria-selected', b._s === s ? 'true' : 'false'); });
  }
  /* подписи над полями анкеты: на ноутбуке сразу видно, что и где писать */
  function labels() {
    if ($('biz').querySelector('.bz-lab')) { return; }
    [['bizName', 'Название'], ['bizAbout', 'О бизнесе'], ['bizCountry', 'Страна'], ['bizCity', 'Город'], ['bizArea', 'Район или ориентир'], ['bizStreet', 'Улица и дом'], ['bizMark', 'Как найти вход'], ['bizMode', 'Где принимаете клиентов']].forEach(function (x) { var n = $(x[0]), at = n.closest('.bz-ac') || n, l = el('span', 'bz-lab', x[1]); at.parentNode.insertBefore(l, at); });
  }
  /* ---------- несохранённая анкета: спрашиваем, а не теряем ---------- */
  var pend = null;
  function guard(next) {
    if (!(node && node.id === 'biz' && A('APP_BIZ').dirty())) { next(); return; }
    if (!askEl) {
      askEl = el('div', 'ws-ask'); askEl.id = 'wsAsk'; var c = el('div', 'ws-ask-c'); c.setAttribute('role', 'alertdialog'); c.setAttribute('aria-label', 'Сохранить изменения?'); c.appendChild(el('strong', '', 'Сохранить изменения?')); c.appendChild(el('p', '', 'Вы изменили страницу бизнеса, но ещё не сохранили.'));
      [['wsAskYes', 'Сохранить', 'main', function () { pend = askEl._next; A('APP_BIZ').save(); }], ['wsAskNo', 'Не сохранять', '', function () { askEl._next(); }], ['wsAskStay', 'Вернуться', 'soft', null]].forEach(function (x) { var b = el('button', x[2], x[1]); b.type = 'button'; b.id = x[0]; b.addEventListener('click', function () { askEl.hidden = true; if (x[3]) { x[3](); } }); c.appendChild(b); });
      askEl.appendChild(c); askEl.addEventListener('click', function (e) { if (e.target === askEl) { askEl.hidden = true; } }); win.querySelector('.ws-win').appendChild(askEl);
    }
    $('toast').hidden = true; askEl._next = next; askEl.hidden = false; $('wsAskYes').focus();
  }
  function leave() { guard(function () { close(); }); }
  /* второй шаг внутри окна (близкие, витрина номеров, проверка уведомлений): закрыть один */
  function sub() { var f = ['callFam', 'bizCat'].map($).concat([document.querySelector('body > #dnQr')]).filter(function (n) { return n && !n.hidden; })[0]; if (f) { f.hidden = true; return true; } return ['APP_NUMSHOP', 'APP_PUSHTEST'].some(function (n) { var a = window[n]; return !!(a && a.back && a.back()); }); }
  function subs() { var i = 0; while (i < 6 && sub()) { i += 1; } }
  function head(it) {
    item = it; hT.textContent = it.t; Array.prototype.forEach.call(nav.children, function (b) { var y = b.getAttribute('data-s') === it.k; b.classList.toggle('on', y); if (y) { b.setAttribute('aria-current', 'true'); b.scrollIntoView({ block: 'nearest' }); } else { b.removeAttribute('aria-current'); } });
    tabsEl.textContent = ''; tabsEl.hidden = !it.tabs; tabsEl.parentNode.classList.toggle('rows', !!it.tabs && it.tabs.length > 2);
    (it.tabs || []).forEach(function (x) { var b = el('button', '', x.t); b.type = 'button'; b.setAttribute('role', 'tab'); b._s = x; b.addEventListener('click', function () { if (scr === x) { return; } subs(); if (x.part) { show(x); } else { guard(function () { show(x); }); } }); tabsEl.appendChild(b); });
  }
  function pick(k) {
    subs(); var it = LIST.filter(function (x) { return x.k === k; })[0] || LIST[0];
    if (it.need && !it.need()) { A('APP_SAM').toast('Сначала заполните имя и @имя: по ним друг вас найдёт.'); it = LIST[0]; }
    var s = it.tabs ? it.tabs[0] : it.one || it, go = function () { head(it); show(s); if (window.APP_WEB) { window.APP_WEB.paint(); } };
    if (s.part) { go(); } else { guard(go); }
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
    win = el('div', 'ws'); win.id = 'webSet'; win.hidden = true; var v = el('button', 'ws-veil'); v.type = 'button'; v.tabIndex = -1; v.setAttribute('aria-label', 'Закрыть настройки'); v.addEventListener('click', leave); win.appendChild(v);
    var w = el('div', 'ws-win'); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Настройки'); win.appendChild(w);
    var l = el('div', 'ws-l'); swEl = el('div', 'ws-who'); swEl.id = 'wsWho'; swEl.setAttribute('role', 'group'); swEl.setAttribute('aria-label', 'Чьи настройки открыты'); l.appendChild(swEl);
    nav = el('nav', 'ws-nav'); l.appendChild(nav); w.appendChild(l);
    var r = el('div', 'ws-r'), h = el('header', 'ws-h'), ht = el('div', 'ws-ht'); hT = el('h2'); hS = el('p'); ht.appendChild(hT); ht.appendChild(hS); h.appendChild(ht); tabsEl = el('div', 'ws-tabs'); tabsEl.setAttribute('role', 'tablist'); h.appendChild(tabsEl);
    var x = el('button', 'ws-x'); x.type = 'button'; x.id = 'wsX'; x.title = 'Закрыть (Esc)'; x.setAttribute('aria-label', 'Закрыть настройки'); x.innerHTML = svg(IC.x); x.addEventListener('click', leave); h.appendChild(x); r.appendChild(h);
    host = el('div', 'ws-host'); host.id = 'wsHost'; host.addEventListener('click', function (e) { if (biz && !(node && node.id === 'biz') && e.target.closest('button, input')) { changed = true; } }); r.appendChild(host); w.appendChild(r); document.body.appendChild(win);
    document.addEventListener('keydown', function (e) {
      if (!shown() || e.defaultPrevented) { return; }
      if (e.key === 'Escape') { if (askEl && !askEl.hidden) { e.preventDefault(); askEl.hidden = true; return; } if (sub()) { e.preventDefault(); return; } if (over()) { return; } if (sub()) { e.preventDefault(); return; } var a = host.querySelector('.mn-ask:not([hidden])'); e.preventDefault(); if (a) { a.hidden = true; } else { leave(); } return; }
      if (e.key === 'Tab' && !over()) { var f = Array.prototype.filter.call(w.querySelectorAll('button, input, select, textarea, a[href]'), function (n) { return !n.disabled && n.offsetParent && n.tabIndex >= 0; }); if (!f.length) { return; } var a1 = document.activeElement, z = f[f.length - 1]; if (!w.contains(a1)) { e.preventDefault(); f[0].focus(); } else if (e.shiftKey && a1 === f[0]) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && a1 === z) { e.preventDefault(); f[0].focus(); } }
    });
  }
  /* поверх окна открыт вопрос или другой экран: клавиши принадлежат ему */
  function over() { return !!document.querySelector('.pe-ask:not([hidden]), .tv:not([hidden]), .scan:not([hidden]), .ors:not([hidden]), .call:not([hidden]), .mn-sheet:not([hidden]):not(.ws-in), #auth:not([hidden])'); }
  /* слева вверху: две страницы, как в меню. Нажал другую — открылись её настройки */
  function paintWho() {
    swEl.textContent = ''; var me = A('APP_ME').card ? A('APP_ME').card() : {}, W = A('APP_WEB'), p = biz ? shop() : (W.biz ? W.biz() : null);
    var mk = function (nm, photo, sub, gold, on, fn) { var t = el(p ? 'button' : 'div', 'ws-w' + (gold ? ' gold' : '')); if (p) { t.type = 'button'; t.setAttribute('aria-pressed', on ? 'true' : 'false'); t.title = nm; t.addEventListener('click', function () { if (!on) { guard(fn); } }); } var a = el('i', 'wb-ava' + (gold ? ' gold' : '')); if (photo) { var im = el('img'); im.src = photo; im.alt = ''; a.appendChild(im); } else { a.textContent = (nm || 'Я').charAt(0).toUpperCase(); } t.appendChild(a); var x = el('span'); x.appendChild(el('strong', '', nm)); x.appendChild(el('small', '', sub)); t.appendChild(x); swEl.appendChild(t); return t; };
    mk(me.name || 'Моя страница', me.photo, p ? 'Личная' : 'Личная страница', false, !biz, function () { W.settings(''); }).id = 'wsMe'; if (p) { mk(p.name || 'Бизнес', p.photo, A('APP_BIZ').top(p) ? 'Бизнес' : 'Сотрудник', true, !!biz, function () { W.settings(p.id); }).id = 'wsBiz'; } swEl.classList.toggle('two', !!p);
  }
  function drawNav() {
    nav.textContent = ''; nav.setAttribute('aria-label', biz ? 'Настройки бизнеса' : 'Настройки личной страницы');
    LIST.forEach(function (x) { var b = el('button', 'ws-i' + (x.k === 'common' || x.last ? ' last' : '') + (x.news ? ' news' : '')); b.type = 'button'; b.setAttribute('data-s', x.k); b.innerHTML = '<i>' + svg(IC[x.k]) + '</i>'; var t = el('span'); t.appendChild(el('strong', '', x.t)); t.appendChild(el('small', '', x.s)); b.appendChild(t); b.addEventListener('click', function () { if (item === x && !x.tabs) { return; } pick(x.k); }); nav.appendChild(b); });
  }
  /* k — какую строку открыть, id — страница бизнеса (пусто — личная) */
  function open(k, id) {
    if (!on()) { return false; } if (!win) { build(); } biz = id || ''; LIST = biz ? bizList() : ME; if (!LIST.length) { biz = ''; LIST = ME; }
    if (!shown()) { focus = document.activeElement; was = pages(); changed = false; }
    win.classList.toggle('gold', !!biz); paintWho(); drawNav();
    win.hidden = false; root.classList.add('ws-open'); watch.observe(document.body, { subtree: true, childList: false, attributes: true, attributeFilter: ['hidden'] }); pick(k || LIST[0].k); var b = nav.querySelector('.on'); if (b) { b.focus({ preventScroll: true }); } return true;
  }
  /* hard — открывается другой раздел: страницу под окном не трогаем */
  function close(hard) {
    if (!shown()) { return; } watch.disconnect(); window.clearTimeout(tm); pend = null; if (askEl) { askEl.hidden = true; } subs(); give(); var B = A('APP_BIZ'), p = biz ? shop() : null, v = B.viewing ? B.viewing() : null, redo = changed && hard !== true && p && v && v.id === p.id, was1 = biz;
    scr = item = null; biz = ''; changed = false; host.textContent = ''; win.hidden = true; root.classList.remove('ws-open');
    if (redo) { B.view(p); } else if (was1 && !v && B.unprep) { B.unprep(); }
    if (window.APP_WEB) { window.APP_WEB.paint(); } if (focus && focus.isConnected && focus.offsetParent) { focus.focus({ preventScroll: true }); } focus = null;
  }
  window.APP_WEBSET = { open: open, close: close, part: part, biz: function (id, k) { return on() && A('APP_WEB').settings ? A('APP_WEB').settings(id, k) : false; }, on: on, shown: shown, item: function () { return shown() && item ? item.k : ''; }, back: function () { if (!shown()) { return false; } if (askEl && !askEl.hidden) { askEl.hidden = true; return true; } if (sub()) { return true; } leave(); return true; } };
}());
