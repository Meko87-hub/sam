/* Заказы по меню страницы дела.
   Гость: «+» у блюда, полоса заказа внизу, оформление («Заберу сам» или «В зале»), статус заказа.
   Заведение: страница заказов — принять или отклонить за 10 минут, «готов», «выдан».
   Оплата в приложении не проводится. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  var SRV = window.APP_SERVER, OK = !!(SRV && SRV.dineInfo);
  var page = null, own = false, items = [], info = null, cart = {}, skew = 0;
  var bar = null, cartS = null, statS = null, bookS = null, shopP = null, mineP = null, alertB = null, food = false;
  var bk = { day: 0, time: '', guests: 2, note: '', zone: '' };
  var ZONES = ['Общий зал', 'Для курящих', 'Для некурящих', 'Терраса', 'VIP-кабинка', 'Детская зона'];
  var form = { kind: 'pickup', when: 'asap', time: '', guests: 2 }, busy = false, tickT = null, pollT = null, badgeT = null, seen = null;
  var shopState = { shop: null, tab: 'new', data: null, decl: null };
  function toast(t) { if (window.APP_SAM) { window.APP_SAM.toast(t); } }
  function err(e) { return (e && e.message) || 'Не получилось. Проверьте связь и попробуйте ещё раз.'; }
  function many(n, a, b, c) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? c : (k === 1 ? a : (k > 1 && k < 5 ? b : c))); }
  function cur(c) { return !c || c === 'TMT' ? 'ман.' : c; }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  /* сумма: если в заказе цены в разных валютах, считаем каждую отдельно */
  function total(lines) { var s = {}, out = []; lines.forEach(function (l) { if (l.price) { s[l.cur || 'TMT'] = (s[l.cur || 'TMT'] || 0) + l.price * l.qty; } }); Object.keys(s).forEach(function (c) { out.push(num(s[c]) + ' ' + cur(c)); }); return out.join(' + '); }
  function hm(d) { d = new Date(d); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function dayWord(d) { d = new Date(d); var a = new Date(), b = new Date(Date.now() + 864e5); if (d.toDateString() === a.toDateString()) { return ''; } if (d.toDateString() === b.toDateString()) { return 'завтра '; } return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ' '; }
  function whenText(o) { return isT(o) ? dayFull(o.want_at) + ' в ' + hm(o.want_at) : (o.want_at ? 'к ' + dayWord(o.want_at) + hm(o.want_at) : 'как можно скорее'); }
  function isT(o) { return !!o && o.kind === 'table'; }
  var WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  function dayFull(d) { d = new Date(d); var a = new Date(), b = new Date(Date.now() + 864e5); return d.toDateString() === a.toDateString() ? 'сегодня' : (d.toDateString() === b.toDateString() ? 'завтра' : WD[d.getDay()] + ', ' + d.getDate() + ' ' + MON[d.getMonth()]); }
  function kindText(o) { return isT(o) ? 'Столик · ' + many(o.guests, 'гость', 'гостя', 'гостей') : (o.kind === 'hall' ? 'В зале · ' + many(o.guests, 'гость', 'гостя', 'гостей') : 'Заберу сам'); }
  function what(o) { return (isT(o) ? 'Бронь № ' : 'Заказ № ') + o.num; }
  var STAT_T = { 'new': 'Ждём подтверждения', accepted: 'Бронь подтверждена', done: 'Бронь состоялась', declined: 'Бронь отклонена', cancelled: 'Отменена вами', expired: 'Заведение не ответило', noshow: 'Гости не пришли' };
  function stat(o) { return (isT(o) ? STAT_T[o.status] : STAT[o.status]) || STAT[o.status]; }
  function now() { return Date.now() + skew; }
  function left(o) { return Math.max(0, Math.floor((new Date(o.expires_at).getTime() - now()) / 1000)); }
  function mmss(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function clock(o) { if (o && o.now) { skew = new Date(o.now).getTime() - Date.now(); } }
  var LIVE = { 'new': 1, accepted: 1, ready: 1 };
  var STAT = { 'new': 'Ждём ответа заведения', accepted: 'Принят, готовится', ready: 'Готов', done: 'Выдан', declined: 'Отклонён', cancelled: 'Отменён вами', expired: 'Заведение не ответило', noshow: 'Не получен' };

  /* ---------- стол из QR-кода: ссылка ?m=страница&t=стол ---------- */
  var tbl = null; try { tbl = JSON.parse(window.sessionStorage.getItem('dine.tbl') || 'null'); } catch (e0) { tbl = null; }
  function tableNo() { return page && tbl && tbl.shop === page.id && tbl.t ? tbl.t : 0; }
  function splitNote(n) { var m = /^Стол (\d{1,3})\.\s?([\s\S]*)$/.exec(n || ''); return m ? { t: +m[1], text: m[2] } : { t: 0, text: n || '' }; }

  /* ---------- корзина ---------- */
  function key() { return 'dine.cart.' + (page && page.id); }
  function readCart() { cart = {}; try { cart = JSON.parse(window.localStorage.getItem(key()) || '{}') || {}; } catch (e) { cart = {}; } prune(); }
  function saveCart() { try { if (Object.keys(cart).length) { window.localStorage.setItem(key(), JSON.stringify(cart)); } else { window.localStorage.removeItem(key()); } } catch (e) { /* закрыто */ } }
  function prune() { var ok = {}; items.forEach(function (d) { if (!d.off) { ok[d.id] = 1; } }); Object.keys(cart).forEach(function (k) { if (!ok[k] || !(cart[k] > 0)) { delete cart[k]; } }); }
  function lines() { return items.filter(function (d) { return cart[d.id] > 0; }).map(function (d) { return { id: d.id, title: d.title, price: d.price, cur: d.cur, portion: d.portion, qty: cart[d.id] }; }); }
  function count() { var n = 0; Object.keys(cart).forEach(function (k) { n += cart[k]; }); return n; }
  function can() { return !!(OK && page && !own && info && info.accept && !info.active); }
  function setQty(id, q) { q = Math.max(0, Math.min(50, q)); if (q) { cart[id] = q; } else { delete cart[id]; } saveCart(); drawBar(); if (window.APP_MENU && window.APP_MENU.redraw) { window.APP_MENU.redraw(); } if (cartS && !cartS.hidden) { drawCart(); } }
  /* «+» у блюда; после первого касания — счётчик */
  function step(d, big) {
    var q = cart[d.id] || 0, w = el('span', 'dn-step' + (q ? ' on' : '') + (big ? ' big' : ''));
    var stop = function (fn) { return function (e) { e.stopPropagation(); e.preventDefault(); fn(); }; };
    if (q) { var m = el('button', 'dn-b', '−'); m.type = 'button'; m.setAttribute('aria-label', 'Меньше: ' + d.title); m.addEventListener('click', stop(function () { setQty(d.id, q - 1); })); w.appendChild(m); w.appendChild(el('b', '', String(q))); }
    var p = el('button', 'dn-b plus', '+'); p.type = 'button'; p.setAttribute('aria-label', (q ? 'Больше: ' : 'Добавить в заказ: ') + d.title); p.addEventListener('click', stop(function () { if (!q && navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { /* без вибрации */ } } setQty(d.id, q + 1); })); w.appendChild(p);
    return w;
  }
  function ctl(d, big) { return can() && !d.off ? step(d, big) : null; }

  /* ---------- полоса внизу страницы: «Оформить заказ» или «Ваш заказ» ---------- */
  function drawBar() {
    var host = $('bizView'); if (!host) { return; }
    if (!bar) { bar = el('button', 'dn-bar'); bar.type = 'button'; bar.id = 'dnBar'; bar.hidden = true; host.appendChild(bar); bar.addEventListener('click', function () { if (info && info.active) { openStatus(info.active); } else { openCart(); } }); }
    var act = info && info.active, n = count(); bar.textContent = ''; bar.className = 'dn-bar' + (act ? ' act st-' + act.status : '');
    if (!page || own || !info || (!act && (!can() || !n))) { bar.hidden = true; host.classList.remove('has-bar'); return; }
    if (act) { bar.appendChild(el('i', 'dn-dot')); var t = el('span', 'dn-bar-t'); t.appendChild(el('b', '', 'Заказ № ' + act.num)); t.appendChild(el('span', '', stat(act))); bar.appendChild(t); bar.appendChild(el('em', '', 'Открыть ›')); }
    else { bar.appendChild(el('i', 'dn-n', String(n))); var t2 = el('span', 'dn-bar-t'); t2.appendChild(el('b', '', 'Ваш заказ')); t2.appendChild(el('span', '', total(lines()) || many(n, 'позиция', 'позиции', 'позиций'))); bar.appendChild(t2); bar.appendChild(el('em', '', 'Оформить ›')); }
    bar.hidden = false; host.classList.add('has-bar');
  }

  /* ---------- бронь столика: кнопка на странице и окно ---------- */
  function drawBook() {
    var b = $('bvBook'); if (!b) { return; } var o = info && info.booking; b.textContent = ''; b.className = 'dn-bookbtn' + (o ? ' has st-' + o.status : '');
    if (!page || own || !info || (!info.book && !o)) { b.hidden = true; return; }
    b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
    var t = el('span', 'dn-bar-t'); if (o) { t.appendChild(el('b', '', 'Ваша бронь · ' + whenText(o))); t.appendChild(el('span', '', stat(o) + ' · ' + many(o.guests, 'гость', 'гостя', 'гостей'))); } else { t.appendChild(el('b', '', 'Забронировать столик')); t.appendChild(el('span', '', 'Заведение подтвердит за 10 минут')); }
    b.appendChild(t); b.appendChild(el('em', '', '›')); b.hidden = false;
  }
  function slots(day) { var out = [], h, m, lim = Date.now() + 30 * 60000, d; for (h = 9; h < 24; h += 1) { for (m = 0; m < 60; m += 30) { d = new Date(); d.setDate(d.getDate() + day); d.setHours(h, m, 0, 0); if (d.getTime() >= lim) { out.push(('0' + h).slice(-2) + ':' + ('0' + m).slice(-2)); } } } return out; }
  function bookAt() { var m = /^(\d\d):(\d\d)$/.exec(bk.time); if (!m) { return null; } var d = new Date(); d.setDate(d.getDate() + bk.day); d.setHours(+m[1], +m[2], 0, 0); return d; }
  function openBook() { if (!page || own || !info) { return; } if (info.booking) { openStatus(info.booking); return; } if (!info.book) { return; } if (!bookS) { bookS = sheet('dnBook'); } if (!slots(bk.day).length) { bk.day = 1; } drawBookSheet(); bookS.hidden = false; bookS.firstChild.scrollTop = 0; }
  function drawBookSheet() {
    var c = bookS.firstChild, y = c.scrollTop, i, dx = $('dnDays') ? $('dnDays').scrollLeft : 0; c.textContent = '';
    head(c, 'Бронь столика', page.name, function () { bookS.hidden = true; });
    c.appendChild(el('p', 'mf-l', 'День'));
    var days = el('div', 'dn-days'); days.id = 'dnDays';
    for (i = 0; i < 14; i += 1) { (function (n) { var d = new Date(); d.setDate(d.getDate() + n); if (!n && !slots(0).length) { return; } var b = el('button', 'dn-day' + (bk.day === n ? ' on' : '')); b.type = 'button'; b.setAttribute('data-d', n); b.appendChild(el('span', '', n === 0 ? 'сегодня' : (n === 1 ? 'завтра' : WD[d.getDay()]))); b.appendChild(el('b', '', String(d.getDate()))); b.appendChild(el('i', '', MON[d.getMonth()])); b.addEventListener('click', function () { bk.day = n; if (slots(n).indexOf(bk.time) < 0) { bk.time = ''; } drawBookSheet(); }); days.appendChild(b); }(i)); }
    c.appendChild(days); days.scrollLeft = dx;
    c.appendChild(el('p', 'mf-l', 'Время'));
    var tm = el('div', 'dn-times'); tm.id = 'dnTimes'; slots(bk.day).forEach(function (s) { var b = el('button', 'dn-time' + (bk.time === s ? ' on' : ''), s); b.type = 'button'; b.addEventListener('click', function () { bk.time = s; drawBookSheet(); }); tm.appendChild(b); }); c.appendChild(tm);
    var zs = (info && info.zones) || []; if (zs.indexOf(bk.zone) < 0) { bk.zone = ''; }
    if (zs.length) { c.appendChild(el('p', 'mf-l', 'Зона зала')); var zr = seg([['', 'Любая']].concat(zs.map(function (z) { return [z, z]; })), bk.zone, function (v) { bk.zone = v; drawBookSheet(); }); zr.id = 'dnZones'; c.appendChild(zr); }
    var g = el('div', 'dn-guests'); g.appendChild(el('span', '', 'Сколько гостей')); var st = el('span', 'dn-step on');
    var mi = el('button', 'dn-b', '−'); mi.type = 'button'; mi.setAttribute('aria-label', 'Меньше гостей'); mi.addEventListener('click', function () { bk.guests = Math.max(1, bk.guests - 1); drawBookSheet(); });
    var pl = el('button', 'dn-b plus', '+'); pl.type = 'button'; pl.setAttribute('aria-label', 'Больше гостей'); pl.addEventListener('click', function () { bk.guests = Math.min(30, bk.guests + 1); drawBookSheet(); });
    st.appendChild(mi); var gb = el('b', '', String(bk.guests)); gb.id = 'dnBkGuests'; st.appendChild(gb); st.appendChild(pl); g.appendChild(st); c.appendChild(g);
    var lab = el('label', 'mf-l', 'Пожелания'); lab.setAttribute('for', 'dnBkNote'); c.appendChild(lab);
    var ta = el('textarea'); ta.id = 'dnBkNote'; ta.maxLength = 200; ta.rows = 2; ta.placeholder = 'Столик у окна, день рождения, детский стул…'; ta.value = bk.note; ta.addEventListener('input', function () { bk.note = ta.value; }); c.appendChild(ta);
    var nt = el('p', 'mf-note'); nt.id = 'dnBkErr'; nt.hidden = true; c.appendChild(nt);
    c.appendChild(el('p', 'dn-fine', 'Заведение подтвердит бронь в течение 10 минут — вы увидите это здесь. Передумаете — бронь можно отменить.'));
    var at = bookAt(), go = el('button', 'pf-main', at ? 'Забронировать · ' + dayFull(at) + ', ' + hm(at) : 'Выберите время'); go.type = 'button'; go.id = 'dnBkSend'; go.disabled = !at; go.addEventListener('click', sendBook); c.appendChild(go);
    c.scrollTop = y;
  }
  function sendBook() {
    var at = bookAt(), go = $('dnBkSend'), nt = $('dnBkErr'), p = page; if (busy || !at) { return; }
    busy = true; go.disabled = true; go.textContent = 'Отправляю…'; nt.hidden = true;
    SRV.dineBook(p.id, { want: at.toISOString(), guests: bk.guests, note: bk.note, zone: info && info.zones ? bk.zone : undefined }).then(function (o) {
      busy = false; clock(o); bk.note = ''; bk.time = ''; if (info) { info.booking = o; } bookS.hidden = true; if (seen) { seen[o.id] = o.status; }
      if (SRV.dineNotify) { SRV.dineNotify(o.id); } drawBook(); openStatus(o);
    }, function (e) { busy = false; go.disabled = false; go.textContent = 'Забронировать'; nt.textContent = err(e); nt.hidden = false; });
  }

  /* ---------- оформление ---------- */
  function sheet(id) { var s = el('div', 'mn-sheet dn-sheet'); s.id = id; s.hidden = true; var c = el('div', 'mn-card'); s.appendChild(c); document.body.appendChild(s); s.addEventListener('click', function (e) { if (e.target === s) { s.hidden = true; } }); return s; }
  function head(c, title, sub, close) { var h = el('div', 'mf-head'), t = el('div', 'dn-h'); t.appendChild(el('h2', '', title)); if (sub) { t.appendChild(el('span', '', sub)); } h.appendChild(t); var x = el('button', 'mn-x in', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', close); h.appendChild(x); c.appendChild(h); }
  function seg(list, val, pick, cls) { var w = el('div', 'dn-seg' + (cls ? ' ' + cls : '')); list.forEach(function (o) { var b = el('button', 'dn-opt' + (o[0] === val ? ' on' : ''), o[1]); b.type = 'button'; b.setAttribute('data-v', o[0]); b.setAttribute('aria-pressed', o[0] === val ? 'true' : 'false'); b.addEventListener('click', function () { pick(o[0]); }); w.appendChild(b); }); return w; }
  function wantAt() {
    if (form.when === 'asap') { return null; } if (form.when === '30') { return new Date(now() + 30 * 60000); } if (form.when === '60') { return new Date(now() + 60 * 60000); }
    var m = /^(\d\d):(\d\d)$/.exec(form.time); if (!m) { return undefined; } var d = new Date(); d.setHours(+m[1], +m[2], 0, 0); if (d.getTime() < Date.now() + 5 * 60000) { d = new Date(d.getTime() + 864e5); } return d;
  }
  function openCart() { if (!can() || !count()) { return; } if (!cartS) { cartS = sheet('dnCart'); } if (tableNo() && !form.tblSeen) { form.tblSeen = true; form.kind = 'hall'; form.when = 'asap'; } drawCart(); cartS.hidden = false; cartS.firstChild.scrollTop = 0; }
  function drawCart() {
    var c = cartS.firstChild, y = c.scrollTop, ls = lines(); c.textContent = ''; if (!ls.length) { cartS.hidden = true; return; }
    head(c, 'Ваш заказ', page.name, function () { cartS.hidden = true; });
    var box = el('div', 'dn-lines'); ls.forEach(function (l) { var r = el('div', 'dn-line'), t = el('span', 'dn-lt'); t.appendChild(el('b', '', l.title)); t.appendChild(el('span', '', [l.price ? num(l.price * l.qty) + ' ' + cur(l.cur) : '', l.portion].filter(Boolean).join(' · '))); r.appendChild(t); r.appendChild(step(l)); box.appendChild(r); }); c.appendChild(box);
    var tt = el('div', 'dn-total'); tt.appendChild(el('span', '', 'Итого')); tt.appendChild(el('strong', '', total(ls) || '—')); c.appendChild(tt);
    if (tableNo()) { var tb = el('div', 'dn-tbl'); tb.id = 'dnTbl'; tb.appendChild(el('b', '', 'Стол ' + tableNo())); tb.appendChild(el('span', '', 'Заказ принесут к вашему столу')); var tx = el('button', '', 'Я не за столом'); tx.type = 'button'; tx.addEventListener('click', function () { tbl = null; try { window.sessionStorage.removeItem('dine.tbl'); } catch (e) { /* закрыто */ } drawCart(); }); tb.appendChild(tx); c.appendChild(tb); }
    c.appendChild(el('p', 'mf-l', 'Как получите'));
    c.appendChild(seg([['pickup', 'Заберу сам'], ['hall', 'В зале']], form.kind, function (v) { form.kind = v; drawCart(); }, 'two'));
    if (form.kind === 'hall') {
      var g = el('div', 'dn-guests'); g.appendChild(el('span', '', 'Сколько гостей')); var st = el('span', 'dn-step on');
      var mi = el('button', 'dn-b', '−'); mi.type = 'button'; mi.setAttribute('aria-label', 'Меньше гостей'); mi.addEventListener('click', function () { form.guests = Math.max(1, form.guests - 1); drawCart(); });
      var pl = el('button', 'dn-b plus', '+'); pl.type = 'button'; pl.setAttribute('aria-label', 'Больше гостей'); pl.addEventListener('click', function () { form.guests = Math.min(30, form.guests + 1); drawCart(); });
      st.appendChild(mi); var gb = el('b', '', String(form.guests)); gb.id = 'dnGuests'; st.appendChild(gb); st.appendChild(pl); g.appendChild(st); c.appendChild(g);
    }
    c.appendChild(el('p', 'mf-l', form.kind === 'hall' ? 'Когда придёте' : 'Когда заберёте'));
    c.appendChild(seg([['asap', 'Как можно скорее'], ['30', 'Через 30 мин'], ['60', 'Через час'], ['time', 'Ко времени']], form.when, function (v) { form.when = v; drawCart(); if (v === 'time' && $('dnTime')) { $('dnTime').focus(); } }));
    if (form.when === 'time') { var ti = el('input'); ti.type = 'time'; ti.id = 'dnTime'; ti.value = form.time; ti.setAttribute('aria-label', 'Время'); var hint = el('p', 'dn-hint'); hint.id = 'dnTimeHint'; var ht = function () { var d = wantAt(); hint.textContent = d ? 'Заказ ' + whenText({ want_at: d }) : 'Укажите время'; }; ti.addEventListener('input', function () { form.time = ti.value; ht(); if ($('dnErr')) { $('dnErr').hidden = true; } }); c.appendChild(ti); c.appendChild(hint); ht(); }
    var lab = el('label', 'mf-l', 'Пожелания'); lab.setAttribute('for', 'dnNote'); c.appendChild(lab);
    var ta = el('textarea'); ta.id = 'dnNote'; ta.maxLength = 200; ta.rows = 2; ta.placeholder = 'Без лука, детский стул, столик у окна…'; ta.value = form.note || ''; ta.addEventListener('input', function () { form.note = ta.value; }); c.appendChild(ta);
    var nt = el('p', 'mf-note'); nt.id = 'dnErr'; nt.hidden = true; c.appendChild(nt);
    c.appendChild(el('p', 'dn-fine', 'Заведение ответит в течение 10 минут — вы увидите это здесь. Оплата — в заведении.'));
    var go = el('button', 'pf-main', 'Отправить заказ' + (total(ls) ? ' · ' + total(ls) : '')); go.type = 'button'; go.id = 'dnSend'; go.addEventListener('click', send); c.appendChild(go);
    c.scrollTop = y;
  }
  function send() {
    if (busy) { return; } var w = wantAt(), nt = $('dnErr'), go = $('dnSend');
    if (w === undefined) { nt.textContent = 'Укажите время, к которому нужен заказ.'; nt.hidden = false; return; }
    busy = true; go.disabled = true; go.textContent = 'Отправляю…'; nt.hidden = true; var p = page;
    SRV.dineSend(p.id, { kind: form.kind, want: w ? w.toISOString() : null, guests: form.kind === 'hall' ? form.guests : 0, note: (tableNo() && form.kind === 'hall' ? 'Стол ' + tableNo() + '. ' : '') + (form.note || '').slice(0, 185), lines: lines().map(function (l) { return { id: l.id, qty: l.qty }; }) }).then(function (o) {
      busy = false; clock(o); cart = {}; saveCart(); form.note = ''; if (info) { info.active = o; } cartS.hidden = true; if (seen) { seen[o.id] = o.status; }
      if (SRV.dineNotify) { SRV.dineNotify(o.id); } drawBar(); if (window.APP_MENU && window.APP_MENU.redraw) { window.APP_MENU.redraw(); } openStatus(o);
    }, function (e) { busy = false; go.disabled = false; go.textContent = 'Отправить заказ'; nt.textContent = err(e); nt.hidden = false; if (/закончилось|изменилось/.test(nt.textContent) && window.APP_MENU && window.APP_MENU.reload) { window.APP_MENU.reload(); } });
  }

  /* ---------- статус заказа у гостя ---------- */
  var STEPS = ['new', 'accepted', 'ready', 'done'], shown = null;
  function openStatus(o) { if (!statS) { statS = sheet('dnStatus'); } rateBox.edit = false; shown = o; drawStatus(); statS.hidden = false; statS.firstChild.scrollTop = 0; watch(); }
  function drawStatus() {
    var o = shown, c = statS.firstChild; if (!o) { return; } c.textContent = ''; c.className = 'mn-card dn-stat st-' + o.status + (isT(o) ? ' tbl' : '');
    var T = isT(o); head(c, what(o), o.shop_name || (page && page.name) || '', function () { statS.hidden = true; });
    var hero = el('div', 'dn-hero'); hero.appendChild(el('i', 'dn-ring')); var ht = el('div', ''); var title = el('b', '', stat(o)); title.id = 'dnStTitle'; ht.appendChild(title);
    var sub = { 'new': '', accepted: o.kind === 'hall' ? 'Вас ждут ' + whenText(o) + '.' : 'Сообщим, когда заказ будет готов.', ready: o.kind === 'hall' ? 'Всё готово к вашему приходу.' : 'Можно забирать.', done: 'Приятного аппетита!', declined: o.why ? 'Причина: ' + o.why : 'Заведение не может принять этот заказ.', cancelled: 'Заказ отменён, заведение об этом знает.', expired: 'За 10 минут ответа не было, заказ отменён сам. Вы никому ничего не должны.', noshow: 'Заведение отметило, что заказ не забрали.' }[o.status];
    if (T) { sub = { 'new': '', accepted: 'Вас ждут ' + whenText(o) + '. Гостей: ' + o.guests + '.', done: 'Спасибо, что пришли!', declined: o.why ? 'Причина: ' + o.why : 'Заведение не может принять бронь на это время.', cancelled: 'Бронь отменена, заведение об этом знает.', expired: 'За 10 минут ответа не было, бронь отменена сама. Попробуйте другое время или позвоните.', noshow: 'Заведение отметило, что гости не пришли.' }[o.status]; }
    var sp = el('span', '', sub); sp.id = 'dnStSub'; ht.appendChild(sp); hero.appendChild(ht); c.appendChild(hero);
    if (LIVE[o.status] || o.status === 'done') { var steps = T ? [['new', 'Отправлена'], ['accepted', 'Подтверждена'], ['done', 'Визит']] : [['new', 'Отправлен'], ['accepted', 'Принят'], ['ready', 'Готов'], ['done', 'Выдан']], tr = el('div', 'dn-track' + (T ? ' three' : '')), at = steps.map(function (s) { return s[0]; }).indexOf(o.status); steps.forEach(function (s, i) { var d = el('span', 'dn-tp' + (i < at ? ' was' : (i === at ? ' now' : ''))); d.appendChild(el('i', '')); d.appendChild(el('em', '', s[1])); tr.appendChild(d); }); c.appendChild(tr); }
    var meta = el('p', 'dn-meta', kindText(o) + ' · ' + whenText(o)); c.appendChild(meta);
    if (T) { var big = el('div', 'dn-ticket'); var d0 = new Date(o.want_at); var l1 = el('div', ''); l1.appendChild(el('span', '', WD[d0.getDay()])); l1.appendChild(el('b', '', String(d0.getDate()))); l1.appendChild(el('i', '', MON[d0.getMonth()])); big.appendChild(l1); var l2 = el('div', ''); l2.appendChild(el('span', '', 'время')); l2.appendChild(el('b', '', hm(o.want_at))); big.appendChild(l2); var l3 = el('div', ''); l3.appendChild(el('span', '', 'гостей')); l3.appendChild(el('b', '', String(o.guests))); big.appendChild(l3); c.appendChild(big); meta.hidden = true; if (o.zone) { var zz = el('p', 'dn-zone-line'); zz.appendChild(el('i', 'dn-zone', o.zone)); c.appendChild(zz); } }
    var box = el('div', 'dn-lines flat'); box.hidden = T; o.lines.forEach(function (l) { var r = el('div', 'dn-line'); r.appendChild(el('span', 'dn-q', l.qty + ' ×')); var t = el('span', 'dn-lt'); t.appendChild(el('b', '', l.title)); r.appendChild(t); if (l.price) { r.appendChild(el('strong', '', num(l.price * l.qty) + ' ' + cur(l.cur))); } box.appendChild(r); }); c.appendChild(box);
    var tt = el('div', 'dn-total'); tt.hidden = T; tt.appendChild(el('span', '', 'Итого')); tt.appendChild(el('strong', '', total(o.lines) || '—')); c.appendChild(tt);
    if (o.note) { c.appendChild(el('p', 'dn-note', '«' + o.note + '»')); }
    if (o.status === 'done' && SRV.dineRate) { c.appendChild(rateBox(o)); }
    var nt = el('p', 'mf-note'); nt.id = 'dnStErr'; nt.hidden = true; c.appendChild(nt);
    if (o.status === 'new' || (T && o.status === 'accepted')) { var cx = el('button', 'pf-ghost', T ? 'Отменить бронь' : 'Отменить заказ'); cx.type = 'button'; cx.id = 'dnCancel'; cx.addEventListener('click', function () { if (!cx.getAttribute('data-sure')) { cx.setAttribute('data-sure', '1'); cx.textContent = 'Точно отменить? Нажмите ещё раз'; return; } cx.disabled = true; SRV.dineCancel(o.id).then(function (r) { applyMine(r); toast(T ? 'Бронь отменена' : 'Заказ отменён'); if (T && SRV.dineNotify) { SRV.dineNotify(o.id); } }, function (e) { cx.disabled = false; nt.textContent = err(e); nt.hidden = false; refresh(); }); }); c.appendChild(cx); }
    if (LIVE[o.status] && o.status !== 'new' && window.APP_CALL && window.APP_CALL.able && window.APP_CALL.able()) { var cl = el('button', 'pf-ghost', 'Позвонить в заведение'); cl.type = 'button'; cl.id = 'dnCall'; cl.addEventListener('click', function () { statS.hidden = true; window.APP_CALL.to({ shop: { id: o.shop, name: o.shop_name || (page && page.name) || '', photo: '' } }, false); }); c.appendChild(cl); }
    if (!T && !LIVE[o.status] && page && page.id === o.shop && !own) { var ag = el('button', 'pf-main', 'Повторить заказ'); ag.type = 'button'; ag.id = 'dnAgain'; ag.addEventListener('click', function () { cart = {}; o.lines.forEach(function (l) { cart[l.id] = l.qty; }); prune(); saveCart(); statS.hidden = true; drawBar(); if (window.APP_MENU.redraw) { window.APP_MENU.redraw(); } if (count()) { openCart(); } else { toast('Этих блюд сейчас нет в меню'); } }); c.appendChild(ag); }
    var all = el('button', 'dn-link', 'Все мои заказы и брони'); all.type = 'button'; all.id = 'dnAll'; all.addEventListener('click', function () { statS.hidden = true; openMine(); }); c.appendChild(all);
    tickStatus();
  }
  /* оценка заведения: только после выданного заказа или состоявшейся брони */
  function starsRow(n) { var s = el('span', 'rt-stars'); s.textContent = '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); s.setAttribute('aria-label', 'Оценка ' + n + ' из 5'); return s; }
  function rateBox(o) {
    var box = el('div', 'od-rate dn-rate'); box.id = 'dnRate';
    if (o.stars && !rateBox.edit) { box.appendChild(el('b', '', 'Ваша оценка')); box.appendChild(starsRow(o.stars)); if (o.rate_note) { box.appendChild(el('span', 'od-rate-note', o.rate_note)); }
      if (!o.rated_at || Date.now() - new Date(o.rated_at).getTime() < 7 * 864e5) { var ch = el('button', 'dn-link', 'Изменить оценку'); ch.type = 'button'; ch.addEventListener('click', function () { rateBox.edit = true; drawStatus(); }); box.appendChild(ch); } return box; }
    box.classList.add('ask'); box.appendChild(el('b', '', 'Оцените заведение')); box.appendChild(el('span', 'od-rate-sub', 'Оценку видят все в рейтинге страницы. Ваши слова — только заведение.'));
    var row = el('div', 'od-rate-row'), pick = o.stars || 0, more = el('div', 'od-rate-more'), WORD = ['', 'Плохо', 'Так себе', 'Нормально', 'Хорошо', 'Отлично'], word = el('span', 'od-rate-word', WORD[pick]); more.hidden = !pick; row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', 'Оценка от 1 до 5');
    var paint = function () { Array.prototype.forEach.call(row.children, function (b, i) { b.classList.toggle('on', i < pick); b.setAttribute('aria-checked', i + 1 === pick ? 'true' : 'false'); }); word.textContent = WORD[pick]; more.hidden = !pick; };
    [1, 2, 3, 4, 5].forEach(function (n) { var b = el('button', 'od-star', '★'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', n + ' из 5'); b.addEventListener('click', function () { pick = n; paint(); }); row.appendChild(b); });
    box.appendChild(row); box.appendChild(word);
    var ta = el('textarea'); ta.id = 'dnRateNote'; ta.maxLength = 200; ta.rows = 2; ta.placeholder = 'Что понравилось, что улучшить — по желанию'; ta.value = o.rate_note || ''; more.appendChild(ta);
    var go = el('button', 'pf-main', 'Отправить оценку'); go.type = 'button'; go.id = 'dnRateSend'; go.addEventListener('click', function () { if (!pick || go.disabled) { return; } go.disabled = true; SRV.dineRate(o.id, pick, ta.value).then(function (r) { rateBox.edit = false; if (window.APP_RATING && window.APP_RATING.forget) { window.APP_RATING.forget(); } toast('Спасибо за оценку!'); applyMine(r); if (shown && shown.id === r.id) { shown = r; drawStatus(); } }, function (e) { go.disabled = false; toast(err(e)); }); }); more.appendChild(go);
    box.appendChild(more); paint(); return box;
  }
  function tickStatus() { var o = shown, s = $('dnStSub'); if (!o || !s || o.status !== 'new') { return; } var l = left(o); s.textContent = l ? 'Ответ придёт до ' + hm(o.expires_at) + ' · осталось ' + mmss(l) : 'Проверяю ответ…'; }
  /* заказ изменился: обновляем полосу, меню и открытое окно */
  function applyMine(o) {
    clock(o); if (shown && shown.id === o.id) { shown = o; if (statS && !statS.hidden) { drawStatus(); } }
    if (page && info && o.shop === page.id && isT(o)) { info.booking = (o.status === 'new' || o.status === 'accepted') ? o : null; drawBook(); }
    else if (page && info && o.shop === page.id) { info.active = LIVE[o.status] ? o : null; drawBar(); if (window.APP_MENU && window.APP_MENU.redraw) { window.APP_MENU.redraw(); } }
    if (seen) { seen[o.id] = o.status; } if (mineP && !mineP.hidden) { loadMine(); }
  }
  function refresh() {
    if (!OK) { return; }
    if (shown && statS && !statS.hidden) { SRV.dineMine().then(function (list) { var o = (list || []).filter(function (x) { return shown && x.id === shown.id; })[0]; if (o && (o.status !== shown.status || shown.status === 'new')) { var ch = o.status !== shown.status; clock(o); if (ch) { applyMine(o); } } }).catch(function () {}); }
    else if (page && !own && info && (info.active || (info.booking && info.booking.status === 'new')) && $('bizView') && !$('bizView').hidden) { var p = page; SRV.dineInfo(p.id).then(function (r) { if (page !== p || !r) { return; } var was = info.active; info = r; if (r.active) { clock(r.active); } drawBook(); if ((!r.active && was) || (r.active && (!was || r.active.status !== was.status))) { drawBar(); if (window.APP_MENU && window.APP_MENU.redraw) { window.APP_MENU.redraw(); } } }).catch(function () {}); }
    if (shopP && !shopP.hidden) { loadShop(true); }
  }
  function watch() {
    if (!tickT) { tickT = window.setInterval(function () { if (statS && !statS.hidden) { tickStatus(); } if (shopP && !shopP.hidden) { tickShop(); } }, 1000); }
    if (!pollT) { pollT = window.setInterval(function () { if (!document.hidden) { refresh(); } }, 8000); }
  }

  /* ---------- мои заказы ---------- */
  function fullPage(id, title) { var s = el('section', 'ppl pv dn-page'); s.id = id; s.hidden = true; var h = el('header', 'ppl-head'), b = el('button', 'ppl-back', '‹'); b.type = 'button'; b.setAttribute('aria-label', 'Назад'); b.addEventListener('click', function () { s.hidden = true; }); var t = el('b', 'ppl-title', title); h.appendChild(b); h.appendChild(t); h.appendChild(el('span', 'ppl-gap')); s.appendChild(h); var body = el('div', 'ppl-body'); s.appendChild(body); document.body.appendChild(s); s._title = t; s._body = body; return s; }
  function openMine() { if (!OK) { toast('Заказы появятся после обновления.'); return; } if (!mineP) { mineP = fullPage('dnMine', 'Заказы и брони'); } mineP._body.textContent = ''; mineP._body.appendChild(el('p', 'ppl-wait', 'Загружаю…')); mineP.hidden = false; loadMine(); watch(); }
  function loadMine() {
    SRV.dineMine().then(function (list) {
      var b = mineP._body; b.textContent = ''; list = list || [];
      if (!list.length) { var e = el('div', 'ppl-empty'); e.appendChild(el('i', '', '🍽')); e.appendChild(document.createTextNode('Заказов и броней пока нет. Откройте кафе или ресторан в каталоге: соберите заказ по меню или забронируйте столик.')); b.appendChild(e); return; }
      list.forEach(function (o) {
        clock(o); var r = el('button', 'dn-row st-' + o.status + (LIVE[o.status] ? ' live' : '')); r.type = 'button';
        var t = el('span', 'dn-row-t'); t.appendChild(el('b', '', o.shop_name || 'Заведение')); t.appendChild(el('span', '', isT(o) ? 'Столик · ' + whenText(o) + ' · ' + many(o.guests, 'гость', 'гостя', 'гостей') + (o.zone ? ' · ' + o.zone : '') : '№ ' + o.num + ' · ' + o.lines.map(function (l) { return l.title; }).slice(0, 3).join(', ') + (o.lines.length > 3 ? '…' : ''))); t.appendChild(el('span', 'dn-row-w', dayWord(o.created_at) + hm(o.created_at) + (total(o.lines) ? ' · ' + total(o.lines) : ''))); r.appendChild(t);
        r.appendChild(el('em', 'dn-badge', stat(o))); r.addEventListener('click', function () { openStatus(o); }); b.appendChild(r);
      });
    }, function (e) { mineP._body.textContent = ''; mineP._body.appendChild(el('p', 'ppl-wait', e && e.noFn ? 'Заказы появятся после обновления.' : err(e))); });
  }

  /* ---------- заведение: страница заказов ---------- */
  var REASONS = ['Не успеем к этому времени', 'Блюдо закончилось', 'Мы закрыты', 'Нет свободных мест'];
  function openShop(p) { if (!OK || !p) { return; } if (!shopP) { shopP = fullPage('dnShop', 'Заказы'); } shopState = { shop: p, tab: 'new', data: null, decl: null }; shopP._body.textContent = ''; shopP._body.appendChild(el('p', 'ppl-wait', 'Загружаю…')); shopP.hidden = false; hideAlert(); loadShop(); watch(); }
  function loadShop(quiet) { var p = shopState.shop; if (!p) { return; } SRV.dineList(p.id).then(function (d) { if (shopState.shop !== p) { return; } (d.list || []).forEach(clock); var sig = JSON.stringify((d.list || []).map(function (o) { return [o.id, o.status, o.stars || 0]; })) + d.accept + d.book + (d.zones || []).join('|'); if (quiet && shopState.sig === sig) { return; } shopState.data = d; shopState.sig = sig; drawShop(); syncBtn(d); }, function (e) { if (!quiet) { shopP._body.textContent = ''; shopP._body.appendChild(el('p', 'ppl-wait', err(e))); } }); }
  function act(o, st, why, btn) { if (btn) { btn.disabled = true; } SRV.dineSet(o.id, st, why || '').then(function () { if (SRV.dineNotify) { SRV.dineNotify(o.id); } shopState.decl = null; toast(isT(o) ? { accepted: 'Бронь подтверждена', declined: 'Бронь отклонена', done: 'Отмечено: гости пришли', noshow: 'Отмечено: гости не пришли' }[st] : { accepted: 'Заказ принят', declined: 'Заказ отклонён', ready: 'Гость узнает, что заказ готов', done: 'Заказ выдан', noshow: 'Отмечено: гость не пришёл' }[st]); if (st === 'accepted') { shopState.tab = 'work'; } loadShop(); }, function (e) { if (btn) { btn.disabled = false; } toast(err(e)); loadShop(); }); }
  function card(o) {
    var T = isT(o), c = el('div', 'dn-card st-' + o.status + (T ? ' table' : '')); c.setAttribute('data-id', o.id);
    var h = el('div', 'dn-card-h'); h.appendChild(el('b', '', '№ ' + o.num)); h.appendChild(el('span', '', kindText(o).replace('Заберу сам', 'Заберёт сам'))); var tm = el('em', 'dn-timer'); tm.setAttribute('data-exp', o.expires_at); if (o.status === 'new') { h.appendChild(tm); } else if (!LIVE[o.status]) { h.appendChild(el('em', 'dn-badge', stat(o).replace('Отменён вами', 'Отменён гостем').replace('Отменена вами', 'Отменена гостем').replace('Заведение не ответило', 'Вы не ответили'))); } c.appendChild(h);
    c.appendChild(el('p', 'dn-when' + (T ? ' big' : ''), T ? 'На ' + whenText(o) : (o.want_at ? 'Нужен ' + whenText(o) : 'Нужен как можно скорее') + ' · заказан в ' + hm(o.created_at)));
    var by = el('button', 'dn-by'); by.type = 'button'; by.appendChild(el('b', '', o.buyer.name)); var bd = Number(o.buyer.done), bn = Number(o.buyer.noshow); by.appendChild(el('span', bn ? 'warn' : '', bd || bn ? 'получено заказов: ' + bd + (bn ? ' · не пришёл: ' + bn : '') : 'первый заказ в приложении'));
    by.addEventListener('click', function () { if (window.APP_ME && window.APP_ME.show && o.buyer.handle) { shopP.hidden = true; if (window.APP_BIZ) { window.APP_BIZ.hide(); } window.APP_ME.show({ id: o.buyer.id, name: o.buyer.name, handle: o.buyer.handle }); } }); c.appendChild(by);
    var box = el('div', 'dn-lines flat'); box.hidden = T; o.lines.forEach(function (l) { var r = el('div', 'dn-line'); r.appendChild(el('span', 'dn-q', l.qty + ' ×')); var t = el('span', 'dn-lt'); t.appendChild(el('b', '', l.title)); if (l.portion) { t.appendChild(el('span', '', l.portion)); } r.appendChild(t); if (l.price) { r.appendChild(el('strong', '', num(l.price * l.qty) + ' ' + cur(l.cur))); } box.appendChild(r); }); c.appendChild(box);
    var tt = el('div', 'dn-total'); tt.hidden = T; tt.appendChild(el('span', '', 'Итого')); tt.appendChild(el('strong', '', total(o.lines) || '—')); c.appendChild(tt);
    if (o.zone) { var zl = el('p', 'dn-zone-line'); zl.appendChild(el('i', 'dn-zone', o.zone)); c.appendChild(zl); }
    var sn = splitNote(o.note); if (sn.t) { h.insertBefore(el('i', 'dn-tno', 'Стол ' + sn.t), h.children[1]); } if (sn.text) { c.appendChild(el('p', 'dn-note', '«' + sn.text + '»')); }
    if (o.stars) { var rb = el('div', 'od-rate dn-rate'); rb.appendChild(el('b', '', 'Оценка гостя')); rb.appendChild(starsRow(o.stars)); if (o.rate_note) { rb.appendChild(el('span', 'od-rate-note', o.rate_note)); } c.appendChild(rb); }
    if (o.status === 'declined' && o.why) { c.appendChild(el('p', 'dn-note', 'Причина отказа: ' + o.why)); }
    var bs = el('div', 'dn-acts');
    var mk = function (text, cls, fn) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', function () { fn(b); }); bs.appendChild(b); return b; };
    if (shopState.decl === o.id) {
      c.appendChild(el('p', 'mf-l', 'Почему не можете принять? Гость увидит причину.')); var rs = el('div', 'mf-chips');
      REASONS.forEach(function (r) { var b = el('button', 'mf-chip', r); b.type = 'button'; b.addEventListener('click', function () { act(o, 'declined', r, b); }); rs.appendChild(b); }); c.appendChild(rs);
      mk('Не отклонять', 'pf-ghost', function () { shopState.decl = null; drawShop(); });
    } else if (T && o.status === 'new') { mk('Подтвердить', 'pf-main dn-yes', function (b) { act(o, 'accepted', '', b); }); mk('Отклонить', 'pf-ghost dn-no', function () { shopState.decl = o.id; drawShop(); }); }
    else if (T && o.status === 'accepted') { mk('Гости пришли', 'pf-main dn-yes', function (b) { act(o, 'done', '', b); }); mk('Не пришли', 'pf-ghost dn-no', function (b) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = 'Точно не пришли?'; return; } act(o, 'noshow', '', b); }); var cb = el('button', 'dn-link', 'Отменить бронь'); cb.type = 'button'; cb.addEventListener('click', function () { shopState.decl = o.id; drawShop(); }); bs.appendChild(cb); }
    else if (o.status === 'new') { mk('Принять', 'pf-main dn-yes', function (b) { act(o, 'accepted', '', b); }); mk('Отклонить', 'pf-ghost dn-no', function () { shopState.decl = o.id; drawShop(); }); }
    else if (o.status === 'accepted') { mk('Заказ готов', 'pf-main dn-yes', function (b) { act(o, 'ready', '', b); }); mk('Отменить', 'pf-ghost dn-no', function () { shopState.decl = o.id; drawShop(); }); }
    else if (o.status === 'ready') { mk('Выдан', 'pf-main dn-yes', function (b) { act(o, 'done', '', b); }); mk('Гость не пришёл', 'pf-ghost dn-no', function (b) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = 'Точно не пришёл?'; return; } act(o, 'noshow', '', b); }); }
    if (bs.children.length) { c.appendChild(bs); }
    return c;
  }
  function drawShop() {
    var d = shopState.data, b = shopP._body, y = b.scrollTop; if (!d) { return; } b.textContent = ''; shopP._title.textContent = 'Заказы';
    var sw = el('button', 'pv-row dn-accept' + (d.accept ? ' on' : '')); sw.type = 'button'; sw.id = 'dnAccept'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', d.accept ? 'true' : 'false');
    var st = el('span', 'pv-txt'); st.appendChild(el('b', '', d.accept ? 'Принимаем заказы по меню' : 'Заказы по меню выключены')); st.appendChild(el('span', '', d.accept ? 'Гости видят «+» в меню. Выключайте, когда закрыты или не успеваете.' : 'Гости видят меню, но заказать не могут. Включите, когда готовы отвечать за 10 минут.')); sw.appendChild(st); sw.appendChild(el('i', 'pv-sw'));
    sw.addEventListener('click', function () { sw.disabled = true; SRV.dineAccept(shopState.shop.id, !d.accept).then(function () { toast(d.accept ? 'Приём заказов выключен' : 'Приём заказов включён'); loadShop(); }, function (e) { sw.disabled = false; toast(err(e)); }); });
    var sb = el('button', 'pv-row dn-accept' + (d.book ? ' on' : '')); sb.type = 'button'; sb.id = 'dnBookSw'; sb.setAttribute('role', 'switch'); sb.setAttribute('aria-checked', d.book ? 'true' : 'false');
    var sbt = el('span', 'pv-txt'); sbt.appendChild(el('b', '', d.book ? 'Принимаем бронь столиков' : 'Бронь столиков выключена')); sbt.appendChild(el('span', '', d.book ? 'Гости видят кнопку «Забронировать столик» на вашей странице.' : 'Включите — и гости смогут бронировать столик на день и время.')); sb.appendChild(sbt); sb.appendChild(el('i', 'pv-sw'));
    sb.addEventListener('click', function () { sb.disabled = true; SRV.dineBookAccept(shopState.shop.id, !d.book).then(function () { toast(d.book ? 'Бронь столиков выключена' : 'Бронь столиков включена'); loadShop(); }, function (e) { sb.disabled = false; toast(e && e.noFn ? 'Бронь появится после обновления базы.' : err(e)); }); });
    var wrap = el('div', 'pv-card'); wrap.appendChild(sw); if (SRV.dineBookAccept && d.book !== undefined) { wrap.appendChild(sb); } b.appendChild(wrap);
    if (d.book && d.zones && SRV.dineZones) {
      var zb = el('div', 'dn-zbox'); zb.id = 'dnZoneBox'; zb.appendChild(el('b', '', 'Зоны зала')); zb.appendChild(el('span', '', d.zones.length ? 'Гость выбирает зону при брони. Коснитесь зоны, чтобы убрать.' : 'Есть терраса, кабинки или зона для курящих? Добавьте — гость выберет зону при брони.'));
      var setZ = function (list) { SRV.dineZones(shopState.shop.id, list).then(function () { loadShop(); }, function (e) { toast(err(e)); }); };
      var cur0 = el('div', 'mf-chips'); d.zones.forEach(function (z) { var x = el('button', 'mf-chip on', z + '  ×'); x.type = 'button'; x.setAttribute('aria-label', 'Убрать зону: ' + z); x.addEventListener('click', function () { setZ(d.zones.filter(function (q) { return q !== z; })); }); cur0.appendChild(x); }); if (d.zones.length) { zb.appendChild(cur0); }
      if (d.zones.length < 8) {
        var add0 = el('div', 'mf-chips'); ZONES.filter(function (z) { return d.zones.map(function (q) { return q.toLowerCase(); }).indexOf(z.toLowerCase()) < 0; }).forEach(function (z) { var x = el('button', 'mf-chip', '+ ' + z); x.type = 'button'; x.addEventListener('click', function () { setZ(d.zones.concat([z])); }); add0.appendChild(x); }); zb.appendChild(add0);
        var zrow = el('div', 'dn-zadd'), zi = el('input'); zi.type = 'text'; zi.id = 'dnZoneIn'; zi.maxLength = 30; zi.placeholder = 'Своя зона: «Второй этаж»'; zi.setAttribute('aria-label', 'Название зоны'); var zok = el('button', 'me-ok', 'Добавить'); zok.type = 'button'; zok.id = 'dnZoneAdd';
        var addZ = function () { var v = zi.value.replace(/\s+/g, ' ').trim(); if (v) { setZ(d.zones.concat([v])); } }; zok.addEventListener('click', addZ); zi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { addZ(); } }); zrow.appendChild(zi); zrow.appendChild(zok); zb.appendChild(zrow);
      }
      b.appendChild(zb);
    }
    var L = d.list || [], groups = { 'new': L.filter(function (o) { return o.status === 'new'; }).reverse(), work: L.filter(function (o) { return o.status === 'accepted' || o.status === 'ready'; }).reverse(), past: L.filter(function (o) { return !LIVE[o.status]; }) };
    if (shopState.tab === 'new' && !groups['new'].length && groups.work.length && !shopState.touched) { shopState.tab = 'work'; }
    var tabs = el('div', 'dn-tabs'); [['new', 'Новые'], ['work', 'В работе'], ['past', 'История']].forEach(function (t) { var n = groups[t[0]].length, x = el('button', 'dn-tab' + (shopState.tab === t[0] ? ' on' : '')); x.type = 'button'; x.setAttribute('data-tab', t[0]); x.appendChild(document.createTextNode(t[1])); if (n && t[0] !== 'past') { x.appendChild(el('i', t[0] === 'new' ? 'hot' : '', String(n))); } x.addEventListener('click', function () { shopState.tab = t[0]; shopState.touched = true; shopState.decl = null; drawShop(); }); tabs.appendChild(x); }); b.appendChild(tabs);
    var list = groups[shopState.tab];
    if (!list.length) { b.appendChild(el('p', 'ppl-wait', shopState.tab === 'new' ? (d.accept || d.book ? 'Новых заказов и броней нет. Когда гость отправит заказ или бронь, они появятся здесь, и у вас будет 10 минут на ответ.' : 'Включите приём заказов или бронь столиков — и гости смогут обращаться к вам прямо со страницы.') : (shopState.tab === 'work' ? 'В работе заказов нет.' : 'История пока пуста.'))); }
    list.forEach(function (o) { b.appendChild(card(o)); }); b.scrollTop = y; tickShop();
  }
  function tickShop() { if (!shopP) { return; } Array.prototype.forEach.call(shopP.querySelectorAll('.dn-timer'), function (t) { var l = Math.max(0, Math.floor((new Date(t.getAttribute('data-exp')).getTime() - now()) / 1000)); t.textContent = l ? 'ответьте за ' + mmss(l) : 'время вышло'; t.classList.toggle('hot', l < 180); }); }
  /* строка «Заказы» в управлении страницей */
  function syncBtn(d) { var b = $('bvDineBtn'); if (!b || !page || !own) { return; } var fresh = d ? (d.list ? d.list.filter(function (o) { return o.status === 'new'; }).length : Number(d.fresh || 0)) : 0, on = d && (d.accept || d.book); $('bvDineV').textContent = !on ? 'выключены' : (fresh ? many(fresh, 'новый', 'новых', 'новых') : 'новых нет'); b.classList.toggle('hot', !!(on && fresh)); }

  /* ---------- QR-меню на стол: картинка для печати ---------- */
  var qrS = null, qrLib = null, qr = { shop: null, t: 0, light: false, blob: null };
  function needQr() { return window.qrcode ? Promise.resolve() : (qrLib || (qrLib = new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = 'js/vendor/qrcode.js'; s.onload = ok; s.onerror = function () { qrLib = null; bad(); }; document.head.appendChild(s); }))); }
  function linkOf(shop, t) { return window.location.origin + window.location.pathname + '?m=' + shop + (t ? '&t=' + t : ''); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function paintQr(cv) {
    var g = cv.getContext('2d'), W = cv.width, H = cv.height, L = qr.light, F = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', name = qr.shop.name || '', i;
    if (L) { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H); g.lineWidth = 6; g.strokeStyle = '#E8A317'; rr(g, 30, 30, W - 60, H - 60, 56); g.stroke(); }
    else {
      var bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#05081C'); bg.addColorStop(0.55, '#0B1238'); bg.addColorStop(1, '#22123F'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      var glow = g.createRadialGradient(W / 2, 300, 10, W / 2, 300, W * 0.8); glow.addColorStop(0, 'rgba(251,191,36,0.30)'); glow.addColorStop(1, 'rgba(251,191,36,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
      var seed = 11, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (i = 0; i < 170; i += 1) { g.fillStyle = 'rgba(255,255,255,' + (0.2 + rnd() * 0.6) + ')'; g.beginPath(); g.arc(rnd() * W, rnd() * H, 0.8 + rnd() * 2.1, 0, 6.3); g.fill(); }
      g.lineWidth = 3; g.strokeStyle = 'rgba(251,191,36,0.55)'; rr(g, 36, 36, W - 72, H - 72, 60); g.stroke();
    }
    g.textAlign = 'center'; g.fillStyle = L ? '#B45309' : '#FBBF24'; g.font = '700 40px ' + F; g.fillText('М Е Н Ю   И   З А К А З', W / 2, 150);
    g.fillStyle = L ? '#0B1026' : '#FFFFFF'; var fs = 92; g.font = '800 ' + fs + 'px ' + F; while (fs > 48 && g.measureText(name).width > W - 160) { fs -= 4; g.font = '800 ' + fs + 'px ' + F; } var nm = name; while (nm.length > 3 && g.measureText(nm).width > W - 160) { nm = nm.slice(0, -2); } g.fillText(nm === name ? nm : nm + '…', W / 2, 270);
    var Q = 640, qx = (W - Q) / 2, qy = 350;
    if (!L) { g.save(); g.shadowColor = 'rgba(251,191,36,0.55)'; g.shadowBlur = 70; g.fillStyle = '#FFFDF5'; rr(g, qx, qy, Q, Q, 56); g.fill(); g.restore(); } else { g.fillStyle = '#FFFFFF'; rr(g, qx, qy, Q, Q, 56); g.fill(); g.lineWidth = 4; g.strokeStyle = '#0B1026'; rr(g, qx, qy, Q, Q, 56); g.stroke(); }
    var q = window.qrcode(0, 'M'); q.addData(linkOf(qr.shop.id, qr.t)); q.make(); var n = q.getModuleCount(), cell = Q / (n + 8), ox = qx + cell * 4, oy = qy + cell * 4, r, c;   /* поля в 4 клетки: так код читает любая камера */
    g.fillStyle = '#0B1026'; for (r = 0; r < n; r += 1) { for (c = 0; c < n; c += 1) { if (q.isDark(r, c)) { g.fillRect(ox + c * cell, oy + r * cell, cell + 0.6, cell + 0.6); } } }
    var y = qy + Q + 96;
    if (qr.t) { var tw = 360, th = 104, tx = (W - tw) / 2; var pg = g.createLinearGradient(tx, y - 70, tx + tw, y + 34); pg.addColorStop(0, '#FBBF24'); pg.addColorStop(1, '#F97316'); g.fillStyle = pg; rr(g, tx, y - 70, tw, th, 52); g.fill(); g.fillStyle = '#1C1002'; g.font = '800 60px ' + F; g.fillText('СТОЛ ' + qr.t, W / 2, y + 4); y += 130; }
    g.fillStyle = L ? '#0B1026' : '#F8FAFC'; g.font = '700 52px ' + F; g.fillText('Наведите камеру телефона', W / 2, y);
    g.fillStyle = L ? '#475569' : '#CBD5E1'; g.font = '400 38px ' + F; g.fillText(qr.t ? 'Выберите блюда — и заказ принесут к столу' : 'Смотрите меню с фото и заказывайте', W / 2, y + 66);
    g.fillStyle = L ? '#94A3B8' : '#7C8799'; g.font = '500 30px ' + F; g.fillText('приложение СЭМ', W / 2, H - 84);
  }
  function drawQr() {
    var c = qrS.firstChild; c.textContent = ''; qr.blob = null;
    head(c, 'QR-меню на стол', qr.shop.name, function () { qrS.hidden = true; });
    c.appendChild(el('p', 'dn-fine left', 'Распечатайте и поставьте на столы. Гость наводит камеру — и сразу видит ваше меню. С номером стола заказ придёт к вам с пометкой «Стол 5».'));
    var cv = el('canvas', 'dn-qrcv'); cv.id = 'dnQrCanvas'; cv.width = 1080; cv.height = 1500; c.appendChild(cv);
    var g = el('div', 'dn-guests'); g.appendChild(el('span', '', qr.t ? 'Номер стола' : 'Общий код, без стола')); var st = el('span', 'dn-step on');
    var mi = el('button', 'dn-b', '−'); mi.type = 'button'; mi.setAttribute('aria-label', 'Меньше'); mi.addEventListener('click', function () { qr.t = Math.max(0, qr.t - 1); drawQr(); });
    var pl = el('button', 'dn-b plus', '+'); pl.type = 'button'; pl.setAttribute('aria-label', 'Больше'); pl.addEventListener('click', function () { qr.t = Math.min(99, qr.t + 1); drawQr(); });
    st.appendChild(mi); var tb = el('b', '', qr.t ? String(qr.t) : '—'); tb.id = 'dnQrT'; st.appendChild(tb); st.appendChild(pl); g.appendChild(st); c.appendChild(g);
    c.appendChild(seg([['dark', 'Тёмная'], ['light', 'Светлая — для печати']], qr.light ? 'light' : 'dark', function (v) { qr.light = v === 'light'; drawQr(); }, 'two'));
    var file = function () { return qr.blob ? new File([qr.blob], 'QR-меню' + (qr.t ? ' стол ' + qr.t : '') + '.png', { type: 'image/png' }) : null; };
    var save = el('button', 'pf-main', 'Сохранить картинку'); save.type = 'button'; save.id = 'dnQrSave'; save.addEventListener('click', function () { if (!qr.blob) { return; } var a = document.createElement('a'), u = URL.createObjectURL(qr.blob); a.href = u; a.download = 'QR-меню' + (qr.t ? ' стол ' + qr.t : '') + '.png'; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(function () { URL.revokeObjectURL(u); }, 4000); toast('Картинка сохранена в загрузки'); }); c.appendChild(save);
    var sh = el('button', 'pf-ghost', 'Поделиться'); sh.type = 'button'; sh.id = 'dnQrShare'; sh.addEventListener('click', function () { var f = file(), url = linkOf(qr.shop.id, qr.t), text = 'Меню «' + qr.shop.name + '» в приложении СЭМ'; if (f && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], text: text + ' ' + url }).catch(function () { /* передумал */ }); } else if (navigator.share) { navigator.share({ title: qr.shop.name, text: text, url: url }).catch(function () { /* передумал */ }); } else if (navigator.clipboard) { navigator.clipboard.writeText(text + ' ' + url).then(function () { toast('Ссылка скопирована.'); }, function () { toast('Не получилось скопировать.'); }); } }); c.appendChild(sh);
    needQr().then(function () { paintQr(cv); cv.setAttribute('data-link', linkOf(qr.shop.id, qr.t)); try { cv.toBlob(function (b) { qr.blob = b; }, 'image/png'); } catch (e) { qr.blob = null; } }, function () { toast('QR-код не загрузился. Проверьте связь.'); });
  }
  function openQr(p) { if (!p || !p.id) { return; } if (!qrS) { qrS = sheet('dnQr'); } qr.shop = p; drawQr(); qrS.hidden = false; qrS.firstChild.scrollTop = 0; }
  /* ссылка из QR-кода: открываем страницу заведения сразу на меню */
  (function () {
    var m = /[?&]m=([A-Za-z0-9-]{6,40})(?:&|$)/.exec(window.location.search), t = /[?&]t=(\d{1,2})(?:&|$)/.exec(window.location.search), want = null;
    try { if (m) { want = { shop: m[1], t: t ? +t[1] : 0 }; window.sessionStorage.setItem('dine.open', JSON.stringify(want)); var u = new URL(window.location.href); u.searchParams.delete('m'); u.searchParams.delete('t'); window.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } else { want = JSON.parse(window.sessionStorage.getItem('dine.open') || 'null'); } } catch (e) { /* адрес не трогаем */ }
    if (!want || !SRV || !SRV.shopById || !SRV.available || !SRV.available()) { return; }
    var tries = 0, go = function () {
      tries += 1;
      SRV.myId().then(function () { return SRV.shopById(want.shop); }).then(function (s) {
        try { window.sessionStorage.removeItem('dine.open'); } catch (e) { /* закрыто */ }
        if (!s) { toast('Страница заведения не найдена.'); return; }
        if (want.t) { tbl = { shop: s.id, t: want.t }; try { window.sessionStorage.setItem('dine.tbl', JSON.stringify(tbl)); } catch (e2) { /* закрыто */ } }
        if (window.APP_BIZ && window.APP_BIZ.view) { window.APP_BIZ.view(s); }
      }, function () { if (tries < 40) { window.setTimeout(go, 1500); } });
    };
    window.setTimeout(go, 1200);
  }());

  /* ---------- уведомление поверх приложения: новый заказ заведению, ответ гостю ---------- */
  function hideAlert() { if (alertB) { alertB.hidden = true; } }
  function showAlert(text, fn) {
    if (!alertB) { alertB = el('button', 'dn-alert'); alertB.type = 'button'; alertB.id = 'dnAlert'; alertB.hidden = true; document.body.appendChild(alertB); }
    alertB.textContent = ''; alertB.appendChild(el('i', 'dn-dot')); alertB.appendChild(el('span', '', text)); alertB.appendChild(el('em', '', 'Открыть')); alertB.onclick = function () { alertB.hidden = true; fn(); }; alertB.hidden = false;
    try { if (navigator.vibrate) { navigator.vibrate([200, 100, 200]); } var AC = window.AudioContext || window.webkitAudioContext; if (AC) { var a = new AC(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(a.destination); o.start(); o.frequency.setValueAtTime(1175, a.currentTime + 0.15); o.stop(a.currentTime + 0.32); window.setTimeout(function () { a.close(); }, 600); } } catch (e) { /* звук запрещён — остаётся полоса */ }
  }
  function badge() {
    if (!OK || document.hidden) { return; }
    SRV.dineBadge().then(function (d) {
      if (!d) { return; } var first = !seen; if (first) { seen = {}; }
      (d.mine || []).forEach(function (o) { var was = seen[o.id]; seen[o.id] = o.status; if (first || was === o.status || (was === undefined && o.status === 'new')) { return; } if (shown && shown.id === o.id && statS && !statS.hidden) { refresh(); return; } if (isT(o) && page && page.id === o.shop && info && info.booking) { info.booking.status = o.status; if (o.status !== 'accepted') { info.booking = null; } drawBook(); }
        var txt = isT(o) ? { accepted: 'Бронь подтверждена', declined: 'Бронь отклонена', expired: 'Бронь: заведение не ответило' }[o.status] : { accepted: 'Заказ № ' + o.num + ' принят', ready: 'Заказ № ' + o.num + ' готов', declined: 'Заказ № ' + o.num + ' отклонён', expired: 'Заказ № ' + o.num + ': заведение не ответило', done: '' , noshow: '' }[o.status]; if (!txt) { return; }
        showAlert(txt, function () { SRV.dineMine().then(function (l) { var x = (l || []).filter(function (q) { return q.id === o.id; })[0]; if (x) { applyMine(x); openStatus(x); } }); }); if (page && page.id === o.shop) { refresh(); } });
      (d.shops || []).forEach(function (s) { var k = 'shop:' + s.shop, was = seen[k] || 0, n = Number(s.fresh); seen[k] = n; if (page && own && page.id === s.shop) { syncBtn({ accept: true, fresh: n }); } if (n > was && !(shopP && !shopP.hidden && shopState.shop && shopState.shop.id === s.shop)) { showAlert('Новый заказ или бронь · ' + s.name, function () { var pg = (window.APP_BIZ ? window.APP_BIZ.pages() : []).filter(function (x) { return x.id === s.shop; })[0] || { id: s.shop, name: s.name }; openShop(pg); }); } });
    }).catch(function (e) { if (e && e.noFn) { OK = false; window.clearInterval(badgeT); } });
  }
  if (OK && SRV.available && SRV.available() && !/[?&]demo(?:[=&]|$)/.test(window.location.search)) { window.setTimeout(badge, 4000); badgeT = window.setInterval(badge, 25000); document.addEventListener('visibilitychange', function () { if (!document.hidden) { badge(); refresh(); } }); }

  /* ---------- страницу дела открыли ---------- */
  function mount(p, isOwn, real, list, isFood) {
    page = p; own = !!isOwn; items = list || []; info = null; cart = {}; food = !!isFood; drawBar(); drawBook();
    var ob = $('bvDineBtn'); if (ob) { ob.hidden = true; }
    if (!OK || !real || !p || !p.id || (!items.length && !food)) { return; }
    readCart();
    SRV.dineInfo(p.id).then(function (r) {
      if (page !== p || !r) { return; } info = r; if (r.active) { clock(r.active); watch(); } if (r.booking) { clock(r.booking); watch(); } drawBook();
      if (own && ob) { ob.hidden = false; syncBtn(r); }
      drawBar(); if (window.APP_MENU && window.APP_MENU.redraw) { window.APP_MENU.redraw(); }
    }).catch(function (e) { if (e && e.noFn) { OK = false; } });
  }
  if ($('bvDineBtn')) { $('bvDineBtn').addEventListener('click', function () { if (page && own) { openShop(page); } }); }
  if ($('bvBook')) { $('bvBook').addEventListener('click', openBook); }
  window.APP_DINE = {
    mount: mount, ctl: ctl, items: function (list) { items = list || []; prune(); saveCart(); drawBar(); }, mine: openMine, shop: openShop,
    note: function () { return page && !own && info && info.active ? 'У вас уже есть заказ здесь — он в полосе внизу.' : (can() && tableNo() ? 'Вы за столом ' + tableNo() + '. Выберите блюда — заказ принесут к столу.' : ''); },
    back: function () { var a = [qrS, cartS, bookS, statS, shopP, mineP], i; for (i = 0; i < a.length; i += 1) { if (a[i] && !a[i].hidden) { a[i].hidden = true; return true; } } return false; },
    qr: openQr, table: tableNo,
    hide: function () { [qrS, cartS, bookS, statS, shopP].forEach(function (x) { if (x) { x.hidden = true; } }); page = null; drawBar(); drawBook(); }
  };
}());
