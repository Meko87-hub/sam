/* Корзина. Человек складывает товары из объявлений, корзина сама раскладывает их по продавцам.
   Денег приложение не принимает: корзина — это список для заказа, который уйдёт продавцу в чат (следующий шаг).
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
      sk: (seller.kind === 'shop' ? 's:' : 'p:') + seller.id, skind: seller.kind === 'shop' ? 'shop' : 'man', sid: seller.id, sn: seller.name || 'Продавец', sp: seller.photo || '', q: 1, note: '', at: Date.now() });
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
    var head = document.querySelector('#comm .cm-head'); if (head && !document.getElementById('cartComm')) { head.appendChild(badge('cartComm')); }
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
  function snack(text, withOpen) {
    var s = document.getElementById('cartSnack');
    if (!s) { s = el('div', 'cart-snack'); s.id = 'cartSnack'; s.setAttribute('role', 'status'); document.body.appendChild(s); }
    s.textContent = ''; s.appendChild(el('span', '', text));
    if (withOpen) { var o = el('button', '', 'Открыть'); o.type = 'button'; o.id = 'cartSnackOpen'; o.addEventListener('click', function () { s.hidden = true; open(); }); s.appendChild(o); }
    s.hidden = false; window.clearTimeout(snackT); snackT = window.setTimeout(function () { s.hidden = true; }, 3500);
  }

  /* ---------- страница корзины ---------- */
  function build() {
    if (page) { return; }
    page = el('section', 'cartp'); page.id = 'cartPage'; page.hidden = true; page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', 'Корзина');
    var head = el('div', 'cartp-head'), back = el('button', 'icon-btn'); back.type = 'button'; back.id = 'cartBack'; back.setAttribute('aria-label', 'Закрыть корзину');
    back.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5L8 12l6.5 6.500"></path></svg>';
    back.addEventListener('click', close); head.appendChild(back);
    var ttl = el('div', 'cartp-ttl'); ttl.appendChild(el('strong', '', 'Корзина')); var sub = el('span', '', ''); sub.id = 'cartSub'; ttl.appendChild(sub); head.appendChild(ttl); page.appendChild(head);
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
      sh.appendChild(av); var st = el('span', 'cartp-sn'); st.appendChild(el('strong', '', g.name)); st.appendChild(el('small', '', g.kind === 'shop' ? 'Страница для работы' : 'Частное объявление')); sh.appendChild(st); box.appendChild(sh);
      g.items.forEach(function (x) { box.appendChild(row(x)); });
      var t = total(g.items), sum = el('div', 'cartp-sum'); sum.appendChild(el('span', '', 'Итого'));
      sum.appendChild(el('strong', '', t.text || 'по договорённости'));
      if (t.deal && t.text) { sum.appendChild(el('small', '', '+ ' + t.deal + ' ' + plural(t.deal, 'товар', 'товара', 'товаров') + ' по договорённости')); }
      box.appendChild(sum); body.appendChild(box);
    });
    body.appendChild(el('p', 'cartp-note', 'Оплата — напрямую продавцу: при встрече или курьеру. Приложение денег не принимает.'));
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
  function open() { build(); page.hidden = false; draw(); document.getElementById('cartBody').scrollTop = 0; var s = document.getElementById('cartSnack'); if (s) { s.hidden = true; } }
  function close() { if (page) { page.hidden = true; } }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', mount); } else { mount(); }
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) { items = load(); paint(); } });
  window.APP_CART = { can: can, has: has, add: add, remove: remove, count: count, groups: groups, total: total, button: button, open: open, reload: function () { items = load(); paint(); },
    back: function () { if (!page || page.hidden) { return false; } close(); return true; } };
}());
