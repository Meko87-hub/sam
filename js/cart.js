/* Корзина. Человек складывает товары из объявлений, корзина сама раскладывает их по продавцам.
   Денег приложение не принимает: «Оформить заказ» отправляет продавцу в чат карточку заказа со списком и вопросами.
   Заказ уходит обычным сообщением: первая строка — заголовок, дальше товары, в конце служебная метка ‹order:номер›.
   В корзину идут только товары. Услуги (мастер, такси, салон), жильё, машины, работа и объявления «куплю» — нет.
   Хранится на устройстве: 'cart.v1'. В запись кладём всё нужное для показа, чтобы корзина открывалась и без связи. */
(function () {
  'use strict';
  var KEY = 'cart.v1', MAX = 50;
  /* Где товары: раздел целиком (true) или только названные сообщества раздела. */
  var GOODS = {
    food: true, grocery: true, malls: true, clothes: true, home: true, tech: true, build: true, gifts: true,
    beauty: ['Парфюмерия', 'Косметика'], health: ['Аптеки и оптика'], auto: ['Запчасти и шины'], sport: ['Спортивные товары'],
    kids: ['Детям'], biz: ['Оборудование и опт', 'Сельское хозяйство']
  };
  var SERVICE = /ремонт|пошив|ателье|услуг|аренд|прокат|установк|настройк|монтаж|мастер/i;
  var page = null, items = load(), snackT = 0;
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined && text !== null) { n.textContent = text; } return n; }
  function load() { try { var a = JSON.parse(window.localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(function (x) { return x && x.id && x.sk; }) : []; } catch (e) { return []; } }
  function save() { try { window.localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} paint(); }
  function fact(p, k) { return ((p.facts || []).filter(function (x) { return x && x[0] === k; })[0] || [])[1] || ''; }
  function money(n, cur) { return String(Math.round(n * 100) / 100).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + (cur || ''); }

  /* можно ли положить это объявление в корзину */
  function can(p) {
    if (!p || !p.sub || p.topic === 'promo' || fact(p, '_promo')) { return false; }
    var rule = GOODS[p.topic], parts = String(p.sub).split(' › '), comm = parts[0], sub = parts[parts.length - 1], who = fact(p, 'Я');
    if (!rule || (rule !== true && rule.indexOf(comm) < 0)) { return false; }
    if (who && who !== 'Продаю') { return false; }
    return !SERVICE.test(sub);
  }
  function has(id) { return items.some(function (x) { return x.id === id; }); }
  function count() { return items.reduce(function (s, x) { return s + (x.q || 1); }, 0); }
  /* p — объявление, seller — { kind: 'shop' | 'man', id, name, photo } */
  function add(p, seller) {
    if (!can(p) || !seller || !seller.id) { return false; }
    if (has(p.id)) { return true; }
    if (items.length >= MAX) { snack('В корзине уже ' + MAX + ' товаров. Оформите заказ или уберите лишнее.'); return false; }
    var unit = fact(p, '_unit');
    items.push({ id: p.id, t: String(p.title || '').slice(0, 90) || 'Товар', price: typeof p.price === 'number' ? p.price : null, cur: p.cur || '', unit: unit === 'от' ? '' : unit, from: unit === 'от', pic: p.url || '',
      sk: (seller.kind === 'shop' ? 's:' : 'p:') + seller.id, skind: seller.kind === 'shop' ? 'shop' : 'man', sid: seller.id, sn: seller.name || 'Продавец', sp: seller.photo || '', tp: p.topic || '', q: 1, note: '', at: Date.now() });
    save(); snack('Добавлено в корзину', true);
    return true;
  }
  function remove(id) { items = items.filter(function (x) { return x.id !== id; }); save(); }
  function groups() {
    var map = {}, list = [];
    items.forEach(function (x) { if (!map[x.sk]) { map[x.sk] = { key: x.sk, kind: x.skind, id: x.sid, name: x.sn, photo: x.sp, items: [] }; list.push(map[x.sk]); } map[x.sk].items.push(x); });
    return list;
  }
  /* сумма по валютам: «450 TMT + 20 USD», отдельно — сколько товаров с договорной ценой */
  function total(list) {
    var by = {}, deal = 0, from = false;
    list.forEach(function (x) { if (typeof x.price !== 'number') { deal += 1; return; } by[x.cur] = (by[x.cur] || 0) + x.price * (x.q || 1); if (x.from) { from = true; } });
    var parts = Object.keys(by).map(function (c) { return money(by[c], c); });
    return { text: (from && parts.length ? 'от ' : '') + parts.join(' + '), deal: deal };
  }

  /* ---------- значки корзины и подсказка ---------- */
  var ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2.2l2.300 10.500h10.300L20 7.500H6.600"></path><circle cx="9.500" cy="19" r="1.500"></circle><circle cx="17" cy="19" r="1.500"></circle></svg>';
  function badge(id, cls) { var b = el('button', (cls || 'icon-btn') + ' cart-btn'); b.type = 'button'; b.id = id; b.hidden = true; b.innerHTML = ICON; b.appendChild(el('i', 'cart-n', '')); b.addEventListener('click', function (e) { e.stopPropagation(); open(); }); return b; }
  function mount() {
    /* в ленте — кружок под значками справа сверху: в самой строке места нет, вкладки сжимаются */
    var top = document.querySelector('#feed .fd-top'); if (top && !document.getElementById('cartFeed')) { top.appendChild(badge('cartFeed', 'cart-float')); }
    var head = document.getElementById('cmTop'); if (head && !document.getElementById('cartComm')) { head.appendChild(badge('cartComm', 'cart-float')); }   // в «Объявлениях» — такой же кружок, как в ленте
    paint();
  }
  function paint() {
    var n = count();
    ['cartFeed', 'cartComm'].forEach(function (id) { var b = document.getElementById(id); if (!b) { return; } b.hidden = !n; b.querySelector('.cart-n').textContent = n > 99 ? '99+' : String(n); b.setAttribute('aria-label', 'Корзина: ' + n); });
    Array.prototype.slice.call(document.querySelectorAll('.fd-btn.cart-add')).forEach(function (b) { mark(b, b.getAttribute('data-id')); });
    if (page && !page.hidden) { draw(); }
  }
  function mark(b, id) { var on = has(id); b.textContent = on ? 'В корзине ✓' : 'В корзину'; b.classList.toggle('on', on); }
  /* кнопка для карточки объявления: первое нажатие кладёт, второе открывает корзину */
  function button(p, seller) {
    if (!can(p)) { return null; }
    var b = el('button', 'fd-btn cart-add'); b.type = 'button'; b.setAttribute('data-id', p.id); mark(b, p.id);
    b.addEventListener('click', function (e) { e.stopPropagation(); if (has(p.id)) { open(); } else { add(p, seller); } });
    return b;
  }
  function snack(text, withOpen, actText, actFn) {
    var s = document.getElementById('cartSnack');
    if (!s) { s = el('div', 'cart-snack'); s.id = 'cartSnack'; s.setAttribute('role', 'status'); document.body.appendChild(s); }
    s.textContent = ''; s.appendChild(el('span', '', text));
    if (withOpen) { var o = el('button', '', 'Открыть'); o.type = 'button'; o.id = 'cartSnackOpen'; o.addEventListener('click', function () { s.hidden = true; open(); }); s.appendChild(o); }
    if (actText) { var ab = el('button', '', actText); ab.type = 'button'; ab.id = 'cartSnackAct'; ab.addEventListener('click', function () { s.hidden = true; actFn(); }); s.appendChild(ab); }
    s.hidden = false; window.clearTimeout(snackT); snackT = window.setTimeout(function () { s.hidden = true; }, actText ? 9000 : 3500);
  }

  /* ---------- страница корзины ---------- */
  function build() {
    if (page) { return; }
    page = el('section', 'cartp'); page.id = 'cartPage'; page.hidden = true; page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', 'Корзина');
    var head = el('div', 'cartp-head'), back = el('button', 'icon-btn'); back.type = 'button'; back.id = 'cartBack'; back.setAttribute('aria-label', 'Закрыть корзину');
    back.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5L8 12l6.5 6.500"></path></svg>';
    back.addEventListener('click', close); head.appendChild(back);
    var ttl = el('div', 'cartp-ttl'); ttl.appendChild(el('strong', '', 'Корзина')); var sub = el('span', '', ''); sub.id = 'cartSub'; ttl.appendChild(sub); head.appendChild(ttl);
    var mo = el('button', 'cartp-orders', 'Мои заказы'); mo.type = 'button'; mo.id = 'cartOrders'; mo.addEventListener('click', function () { if (window.APP_ORDERS) { window.APP_ORDERS.open(); } }); head.appendChild(mo); page.appendChild(head);
    var body = el('div', 'cartp-body'); body.id = 'cartBody'; page.appendChild(body);
    document.body.appendChild(page);
  }
  function plural(n, a, b, c) { var d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : (d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c); }
  function draw() {
    var body = document.getElementById('cartBody'), gs = groups(), n = count(); body.textContent = '';
    document.getElementById('cartSub').textContent = n ? n + ' ' + plural(n, 'товар', 'товара', 'товаров') + ' · ' + gs.length + ' ' + plural(gs.length, 'продавец', 'продавца', 'продавцов') : '';
    if (!n) {
      var em = el('div', 'cartp-empty'); em.appendChild(el('strong', '', 'Корзина пуста')); em.appendChild(el('p', '', 'Откройте объявление с товаром и нажмите «В корзину». Товары разных продавцов можно собирать вместе — корзина сама разложит их по продавцам.'));
      body.appendChild(em); return;
    }
    gs.forEach(function (g) {
      var box = el('div', 'cartp-group'); box.setAttribute('data-seller', g.key);
      var sh = el('div', 'cartp-seller'), av = el('span', 'cartp-ava'); if (g.photo) { var im = el('img'); im.src = g.photo; im.alt = ''; av.appendChild(im); } else { av.textContent = String(g.name || '?').trim().charAt(0).toUpperCase(); }
      sh.appendChild(av); var st = el('span', 'cartp-sn'); var gn = el('strong', '', g.name); st.appendChild(gn); if (window.APP_RATING) { window.APP_RATING.place(st, 'cart', g.kind === 'shop' ? 'shop' : 'man', g.id); } st.appendChild(el('small', '', g.kind === 'shop' ? 'Страница для работы' : 'Частное объявление')); sh.appendChild(st); box.appendChild(sh);
      g.items.forEach(function (x) { box.appendChild(row(x)); });
      var t = total(g.items), sum = el('div', 'cartp-sum'); sum.appendChild(el('span', '', 'Итого'));
      sum.appendChild(el('strong', '', t.text || 'по договорённости'));
      if (t.deal && t.text) { sum.appendChild(el('small', '', '+ ' + t.deal + ' ' + plural(t.deal, 'товар', 'товара', 'товаров') + ' по договорённости')); }
      box.appendChild(sum);
      /* готовые вопросы продавцу: писать ничего не нужно */
      var on = asksOf(g), ab = el('div', 'cartp-asks'); ab.appendChild(el('span', 'cartp-asks-h', 'Спросить у продавца'));
      askList(g).forEach(function (a) { var c = el('button', 'cartp-ask' + (on[a.k] ? ' on' : ''), a.t); c.type = 'button'; c.setAttribute('data-ask', a.k); c.setAttribute('aria-pressed', on[a.k] ? 'true' : 'false');
        c.addEventListener('click', function () { on[a.k] = !on[a.k]; c.classList.toggle('on', !!on[a.k]); c.setAttribute('aria-pressed', on[a.k] ? 'true' : 'false'); }); ab.appendChild(c); });
      box.appendChild(ab);
      var go = el('button', 'big-btn cartp-go', 'Оформить заказ'); go.type = 'button'; go.addEventListener('click', function () { checkout(g, go); });
      /* доставка: только у страниц, которые её включили (файлы 93–96) */
      var DL = window.APP_DELIVERY;
      if (g.kind === 'shop' && DL && DL.on()) {
        if (dlvHas[g.id] === undefined) { dlvHas[g.id] = null; DL.of(g.id).then(function (d) { dlvHas[g.id] = DL.has(d) ? true : false; dlvCur[g.id] = (d && d.cur) || ''; if (dlvHas[g.id] && page && !page.hidden) { draw(); } }); }
        if (dlvHas[g.id] === true) {
          var db = el('div', 'cartp-dlv'), tg = el('button', 'cartp-ask cartp-dlv-b' + (dlvOn(g) ? ' on' : ''), dlvOn(g) ? 'Доставить мне: да' : 'Доставить мне'); tg.type = 'button'; tg.setAttribute('aria-pressed', dlvOn(g) ? 'true' : 'false');
          tg.addEventListener('click', function () { dlvKey = dlvOn(g) ? '' : g.key; draw(); }); db.appendChild(tg);
          if (dlvOn(g)) {
            var sk = ab.querySelector('[data-ask=ship]'); if (sk) { sk.hidden = true; }
            var fb = el('div'); db.appendChild(fb); go.disabled = true;
            DL.form(fb, { id: g.id }, function (q) { go.disabled = !(q && q.zone); go.textContent = 'Оформить заказ' + (q && q.zone && Number(q.price) > 0 ? ' · доставка ' + DL.money(q.price, q.cur) : ''); }, function () { return dlvSum(g, dlvCur[g.id] || ''); }, { phone: false });
          }
          box.appendChild(db);
        }
      }
      box.appendChild(go);
      body.appendChild(box);
    });
    body.appendChild(el('p', 'cartp-note', 'Заказ придёт продавцу в чат. Оплата — напрямую продавцу: при встрече или курьеру. Приложение денег не принимает.'));
    var clr = el('button', 'cartp-clear', 'Очистить корзину'); clr.type = 'button'; clr.id = 'cartClear';
    clr.addEventListener('click', function () { if (clr.classList.contains('sure')) { items = []; save(); return; } clr.classList.add('sure'); clr.textContent = 'Нажмите ещё раз, чтобы очистить'; window.setTimeout(function () { clr.classList.remove('sure'); clr.textContent = 'Очистить корзину'; }, 3000); });
    body.appendChild(clr);
  }
  function row(x) {
    var r = el('div', 'cartp-item'); r.setAttribute('data-id', x.id);
    var up = el('div', 'cartp-up'), pic = el('span', 'cartp-pic'); if (x.pic) { var im = el('img'); im.src = x.pic; im.alt = ''; im.loading = 'lazy'; pic.appendChild(im); } up.appendChild(pic);
    var mid = el('div', 'cartp-mid'); mid.appendChild(el('strong', '', x.t));
    mid.appendChild(el('span', 'cartp-price', typeof x.price === 'number' ? (x.from ? 'от ' : '') + money(x.price, x.cur) + (x.unit ? ' ' + x.unit : '') : 'Цена по договорённости')); up.appendChild(mid);
    var del = el('button', 'cartp-del'); del.type = 'button'; del.setAttribute('aria-label', 'Убрать «' + x.t + '» из корзины');
    del.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg>';
    del.addEventListener('click', function () { remove(x.id); }); up.appendChild(del); r.appendChild(up);
    var low = el('div', 'cartp-low'), note = el('input', 'cartp-notein'); note.type = 'text'; note.maxLength = 80; note.value = x.note || ''; note.placeholder = 'Размер, цвет, пожелание'; note.setAttribute('aria-label', 'Пожелание к товару «' + x.t + '»');
    note.addEventListener('input', function () { x.note = note.value; try { window.localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} });
    low.appendChild(note);
    var q = el('div', 'cartp-q'), minus = el('button', '', '−'), num = el('b', '', String(x.q || 1)), plus = el('button', '', '+');
    minus.type = 'button'; plus.type = 'button'; minus.setAttribute('aria-label', 'Меньше'); plus.setAttribute('aria-label', 'Больше'); minus.disabled = (x.q || 1) <= 1;
    minus.addEventListener('click', function () { if (x.q > 1) { x.q -= 1; save(); } }); plus.addEventListener('click', function () { if (x.q < 99) { x.q += 1; save(); } });
    q.appendChild(minus); q.appendChild(num); q.appendChild(plus); low.appendChild(q); r.appendChild(low);
    return r;
  }
  /* ---------- оформление заказа ---------- */
  var asked = {}, busy = false, dlvHas = {}, dlvCur = {}, dlvKey = '';   /* доставка: у каких страниц она есть и для какой группы открыта форма */
  function dlvOn(g) { return g.kind === 'shop' && dlvKey === g.key && dlvHas[g.id] === true; }
  function dlvSum(g, cur) { return g.items.reduce(function (s, x) { return s + (typeof x.price === 'number' && x.cur === cur ? x.price * (x.q || 1) : 0); }, 0); }
  function asksOf(g) { if (!asked[g.key]) { asked[g.key] = { sale: true, ship: true }; } return asked[g.key]; }
  function askList(g) {
    var many = g.items.length > 1 || g.items.some(function (x) { return (x.q || 1) > 1; }), list = [{ k: 'sale', t: many ? 'Будет скидка за несколько вещей?' : 'Будет скидка?' }, { k: 'ship', t: 'Есть доставка?' }];
    if (g.items.some(function (x) { return x.tp === 'clothes'; })) { list.push({ k: 'fit', t: 'Можно примерить?' }); }
    list.push({ k: 'stock', t: 'Всё есть в наличии?' });
    return list;
  }
  function cutT(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  /* текст сообщения-заказа; id — номер заказа на сервере или '-' */
  function pack(g, id) {
    var n = g.items.reduce(function (s, x) { return s + (x.q || 1); }, 0), t = total(g.items), on = asksOf(g), qs = askList(g).filter(function (a) { return on[a.k]; }).map(function (a) { return a.t; });
    var sumText = (t.text || 'по договорённости') + (t.deal && t.text ? ' (+ ' + t.deal + ' ' + plural(t.deal, 'товар', 'товара', 'товаров') + ' по договорённости)' : '');
    function make(max, notes) {
      var L = ['🛒 Заказ · ' + n + ' ' + plural(n, 'товар', 'товара', 'товаров') + (t.text ? ' · ' + t.text : ''), ''];
      if (g.kind === 'shop') { L.push('Страница: ' + cutT(g.name, 50)); }
      g.items.slice(0, max).forEach(function (x, i) {
        L.push((i + 1) + '. ' + cutT(x.t, 60) + ' — ' + (x.q || 1) + ' × ' + (typeof x.price === 'number' ? (x.from ? 'от ' : '') + money(x.price, x.cur) : 'по договорённости'));
        if (notes && String(x.note || '').trim()) { L.push('   Пожелание: ' + cutT(x.note, 80)); }
      });
      if (g.items.length > max) { L.push('… и ещё ' + (g.items.length - max) + ' ' + plural(g.items.length - max, 'товар', 'товара', 'товаров')); }
      L.push(''); L.push('Итого: ' + sumText); if (g.deliv) { L.push('Доставка ' + g.deliv.line); L.push('Адрес: ' + g.deliv.addr); } if (qs.length) { L.push('Вопросы: ' + qs.join(' · ')); }
      return L.join('\n') + '\n‹order:' + (id || '-') + '›';
    }
    /* сообщение не длиннее 1900 знаков: сначала убираем пожелания, потом сокращаем список (полный заказ хранится на сервере) */
    var max = g.items.length, s = make(max, true), notes = true;
    if (s.length > 1900) { notes = false; s = make(max, false); }
    while (s.length > 1900 && max > 3) { max -= 1; s = make(max, notes); }
    return s;
  }
  function checkout(g, btn) {
    var SRV = window.APP_SERVER;
    if (busy) { return; }
    if (!SRV || !SRV.available || !SRV.available() || /[?&]demo(?:[=&]|$)/.test(window.location.search)) { snack('В режиме показа заказ не отправить.'); return; }
    busy = true; btn.disabled = true; btn.textContent = 'Отправляем…';
    var rows = g.items.map(function (x) { return { id: x.id, t: cutT(x.t, 90), q: x.q || 1, price: x.price, cur: x.cur, note: cutT(x.note, 80) }; }), on = asksOf(g), asks = Object.keys(on).filter(function (k) { return on[k]; });
    var done = function (person) {
      busy = false; var ids = g.items.map(function (x) { return x.id; }); delete asked[g.key];
      removeMany(ids); snack('Заказ отправлен продавцу', false, 'Открыть чат', function () { close(); if (window.APP_FEED && window.APP_FEED.leave) { window.APP_FEED.leave(); } if (window.APP_CHAT) { if (person && person.pageChat && window.APP_CHAT.openPage) { window.APP_CHAT.openPage(person.pageChat, person.page); } else { window.APP_CHAT.openWith(person); } } });
    };
    var fail = function (e) {
      busy = false; btn.disabled = false; btn.textContent = 'Оформить заказ'; var m = String((e && e.message) || '');
      if (/заполните свою страницу/.test(m)) { snack('Сначала заполните свою страницу: имя и @имя.'); close(); if (window.APP_ME && window.APP_ME.edit) { window.APP_ME.edit(); } return; }
      if (dlvOn(g) && !(e && e.noFn) && /доставк|Укажите|Минимальный|далеко|точк/i.test(m)) { snack(m); return; }
      snack(/ограничил/.test(m) ? 'Этот продавец ограничил переписку.' : (/человек не найден/.test(m) ? 'Продавец пока не принимает заказы в приложении.' : (/ваше объявление/.test(m) ? 'Это ваше объявление.' : (/слишком много/.test(m) ? 'Слишком много заказов за час. Попробуйте позже.' : (e && e.noFn ? 'Заказы включатся после обновления базы.' : 'Заказ не отправился: нет связи с сервером.')))));
    };
    var DL = window.APP_DELIVERY, dv = dlvOn(g) && DL ? DL.addr() : null; delete g.deliv;
    if (dv) { asks = asks.filter(function (k) { return k !== 'ship'; }); on.ship = false; }
    (dv ? SRV.orderDeliver(g.id, rows, asks, dv).then(function (r) { var q = r.deliv || {}; g.deliv = { line: (DL.zname[q.zone] || '') + (q.km ? ', ' + q.km + ' км' : '') + ': ' + DL.money(q.price || 0, q.cur), addr: cutT([[dv.street, dv.house].filter(Boolean).join(' '), dv.flat ? 'кв. ' + dv.flat : '', dv.city].filter(Boolean).join(', ') + (dv.mark ? '. Ориентир: ' + dv.mark : '') + (typeof dv.lat === 'number' ? '. Точка: ' + dv.lat + ', ' + dv.lng : ''), 240) }; dlvKey = ''; return r; }) : SRV.orderNew({ kind: g.kind, id: g.id }, rows, asks)).then(function (r) { return SRV.sendMessage(r.chat, pack(g, r.id)).then(function () { done(r.page ? { pageChat: r.chat, page: r.page } : (r.person || { id: g.id, name: g.name, photo: g.photo })); }); })   /* заказ у страницы дела идёт в переписку со страницей (файл 84) */
      .catch(function (e) {
        /* база ещё без файла 45: частному продавцу заказ всё равно дойдёт обычным сообщением */
        if (e && e.noFn && dlvOn(g)) { busy = false; btn.disabled = false; btn.textContent = 'Оформить заказ'; snack('Доставка из корзины включится после обновления базы. Пока можно оформить без доставки.'); dlvKey = ''; draw(); return; }
        if (e && e.noFn && g.kind === 'man') { return SRV.openChat(g.id).then(function (cid) { return SRV.sendMessage(cid, pack(g, '-')); }).then(function () { done({ id: g.id, name: g.name, photo: g.photo }); }).catch(fail); }
        fail(e);
      });
  }
  function removeMany(ids) { items = items.filter(function (x) { return ids.indexOf(x.id) < 0; }); save(); }

  /* ---------- карточка заказа в чате ---------- */
  var TAIL = /\n‹order:([0-9a-zA-Z-]{1,40})›\s*$/;
  function parse(text) {
    var m = TAIL.exec(String(text || '')); if (!m) { return null; }
    var lines = String(text).slice(0, m.index).split('\n'), head = lines.shift() || '', o = { id: m[1] === '-' ? '' : m[1], head: head.replace(/^🛒\s*/, ''), items: [], sum: '', asks: [], shop: '', more: '' };
    lines.forEach(function (l) {
      var it = /^(\d+)\. (.+) — (\d+) × (.+)$/.exec(l), nt = /^ {3}Пожелание: (.+)$/.exec(l);
      if (it) { o.items.push({ t: it[2], q: +it[3], p: it[4], note: '' }); }
      else if (nt && o.items.length) { o.items[o.items.length - 1].note = nt[1]; }
      else if (/^Итого: /.test(l)) { o.sum = l.slice(7); }
      else if (/^Вопросы: /.test(l)) { o.asks = l.slice(9).split(' · '); }
      else if (/^Страница: /.test(l)) { o.shop = l.slice(10); }
      else if (/^… и ещё /.test(l)) { o.more = l; }
    });
    return o.items.length ? o : null;
  }
  function node(o) {
    var box = el('div', 'od'); if (o.id) { box.setAttribute('data-order', o.id); }
    var h = el('div', 'od-head'); h.innerHTML = ICON; var ht = el('span', ''); ht.appendChild(el('strong', '', 'Заказ')); ht.appendChild(el('small', '', o.shop ? 'для страницы «' + o.shop + '»' : o.head.split(' · ')[1] || '')); h.appendChild(ht); box.appendChild(h);
    var ul = el('div', 'od-list');
    o.items.forEach(function (x, i) { var r = el('div', 'od-item'); r.appendChild(el('b', '', String(i + 1))); var m = el('span', 'od-mid'); m.appendChild(el('strong', '', x.t)); if (x.note) { m.appendChild(el('em', '', x.note)); } r.appendChild(m); r.appendChild(el('span', 'od-pr', (x.q > 1 ? x.q + ' × ' : '') + x.p)); ul.appendChild(r); });
    if (o.more) { ul.appendChild(el('div', 'od-more', o.more)); }
    box.appendChild(ul);
    var s = el('div', 'od-sum'); s.appendChild(el('span', '', 'Итого')); s.appendChild(el('strong', '', o.sum)); box.appendChild(s);
    if (o.asks.length) { var a = el('div', 'od-asks'); o.asks.forEach(function (q) { a.appendChild(el('span', '', q)); }); box.appendChild(a); }
    box.appendChild(el('small', 'od-note', 'Оплата — напрямую продавцу.'));
    return box;
  }

  function open() { build(); page.hidden = false; draw(); document.getElementById('cartBody').scrollTop = 0; var s = document.getElementById('cartSnack'); if (s) { s.hidden = true; } }
  function close() { if (page) { page.hidden = true; } }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', mount); } else { mount(); }
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) { items = load(); paint(); } });
  window.APP_CART = { can: can, has: has, add: add, remove: remove, count: count, groups: groups, total: total, button: button, open: open, parse: parse, node: node, pack: pack, reload: function () { items = load(); paint(); },
    back: function () { if (!page || page.hidden) { return false; } close(); return true; } };
}());
