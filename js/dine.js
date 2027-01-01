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
  var bk = { day: 0, time: '', guests: 2, note: '', zone: '' }, evS = null, evq = { event: '', date: '', time: '18:00', guests: '', outside: false, addr: '', budget: '', cur: 'TMT', note: '' }, evVenue = null, vsS = null, vq = { title: '', own: '', day: 0, time: '', outside: false, addr: '', note: '' };
  var ZONES = ['Общий зал', 'Для курящих', 'Для некурящих', 'Терраса', 'VIP-кабинка', 'Детская зона'];
  var form = { kind: 'pickup', when: 'asap', time: '', guests: 2 }, busy = false, tickT = null, pollT = null, badgeT = null, seen = null;
  var shopState = { shop: null, tab: 'new', data: null, decl: null };
  function toast(t) { if (window.APP_SAM) { window.APP_SAM.toast(t); } }
  function err(e) { return (e && e.message) || 'Не получилось. Проверьте связь и попробуйте ещё раз.'; }
  function many(n, a, b, c) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? c : (k === 1 ? a : (k > 1 && k < 5 ? b : c))); }
  function cur(c) { return window.APP_REGION.sign(c); }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  /* сумма: если в заказе цены в разных валютах, считаем каждую отдельно */
  function total(lines) { var s = {}, out = []; lines.forEach(function (l) { if (l.price) { s[l.cur || 'TMT'] = (s[l.cur || 'TMT'] || 0) + l.price * l.qty; } }); Object.keys(s).forEach(function (c) { out.push(num(s[c]) + ' ' + cur(c)); }); return out.join(' + '); }
  function hm(d) { d = new Date(d); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function dayWord(d) { d = new Date(d); var a = new Date(), b = new Date(Date.now() + 864e5); if (d.toDateString() === a.toDateString()) { return ''; } if (d.toDateString() === b.toDateString()) { return 'завтра '; } return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ' '; }
  function whenText(o) { return isT(o) ? dayFull(o.want_at) + ' в ' + hm(o.want_at) : (o.want_at ? 'к ' + dayWord(o.want_at) + hm(o.want_at) : 'как можно скорее'); }
  function isE(o) { return !!o && o.kind === 'event'; }
  function isV(o) { return !!o && o.kind === 'appt'; }   /* запись на услугу */
  function isT(o) { return !!o && (o.kind === 'table' || o.kind === 'event' || o.kind === 'appt'); }   /* бронь столика или заявка на мероприятие: без блюд */
  function evName(o) { var c = o && o.ev && o.ev.event; return (c && window.APP_VENUE && window.APP_VENUE.label('events', c)) || 'Мероприятие'; }
  function hours(s) { var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? h + ' ч ' + m + ' мин' : (m ? m + ' мин' : 'меньше минуты'); }
  var WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  function dayFull(d) { d = new Date(d); var a = new Date(), b = new Date(Date.now() + 864e5); return d.toDateString() === a.toDateString() ? 'сегодня' : (d.toDateString() === b.toDateString() ? 'завтра' : WD[d.getDay()] + ', ' + d.getDate() + ' ' + MON[d.getMonth()]); }
  function kindText(o) { return isV(o) ? 'Запись · ' + ((o.ev && o.ev.title) || 'услуга') : isE(o) ? evName(o) + ' · ' + many(o.guests, 'гость', 'гостя', 'гостей') : isT(o) ? 'Столик · ' + many(o.guests, 'гость', 'гостя', 'гостей') : (o.kind === 'hall' ? 'В зале · ' + many(o.guests, 'гость', 'гостя', 'гостей') : (o.kind === 'delivery' ? 'Доставка' : 'Заберу сам')); }
  var STAT_V = { 'new': 'Ждём подтверждения', accepted: 'Запись подтверждена', done: 'Услуга оказана', declined: 'Запись отклонена', cancelled: 'Отменена вами', expired: 'Страница не ответила', noshow: 'Клиент не пришёл' };
  function what(o) { return (isV(o) ? 'Запись № ' : isE(o) ? 'Заявка № ' : (isT(o) ? 'Бронь № ' : 'Заказ № ')) + o.num; }
  var STAT_E = { 'new': 'Ждём ответа заведения', accepted: 'Заведение готово принять', done: 'Мероприятие состоялось', declined: 'Заявка отклонена', cancelled: 'Отменена вами', expired: 'Заведение не ответило', noshow: 'Не состоялось' };
  var STAT_T = { 'new': 'Ждём подтверждения', accepted: 'Бронь подтверждена', done: 'Бронь состоялась', declined: 'Бронь отклонена', cancelled: 'Отменена вами', expired: 'Заведение не ответило', noshow: 'Гости не пришли' };
  var STAT_D = { accepted: 'Принят, готовится', ready: 'Курьер в пути', done: 'Доставлен', noshow: 'Покупателя не застали' };
  function stat(o) { if (o && o.kind === 'delivery' && STAT_D[o.status]) { return STAT_D[o.status]; } return (isV(o) ? STAT_V[o.status] : isE(o) ? STAT_E[o.status] : (isT(o) ? STAT_T[o.status] : STAT[o.status])) || STAT[o.status]; }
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
  function slots(day, from, to) { var out = [], h, m, lim = Date.now() + 30 * 60000, d; for (h = from || 9; h < (to || 24); h += 1) { for (m = 0; m < 60; m += 30) { d = new Date(); d.setDate(d.getDate() + day); d.setHours(h, m, 0, 0); if (d.getTime() >= lim) { out.push(('0' + h).slice(-2) + ':' + ('0' + m).slice(-2)); } } } return out; }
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

  /* ---------- запись на услугу: кнопка на странице и окно ---------- */
  function drawVisit() {
    var b = $('bvVisit'); if (!b) { return; } var o = info && info.visit; b.textContent = ''; b.className = 'dn-bookbtn vs' + (o ? ' has st-' + o.status : '');
    if (!page || own || !info || (!info.appt && !o)) { b.hidden = true; return; }
    b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
    var t = el('span', 'dn-bar-t'); if (o) { t.appendChild(el('b', '', 'Ваша запись · ' + whenText(o))); t.appendChild(el('span', '', stat(o) + (o.ev && o.ev.title ? ' · ' + o.ev.title : ''))); } else { t.appendChild(el('b', '', 'Записаться')); t.appendChild(el('span', '', 'Выберите услугу, день и время')); }
    b.appendChild(t); b.appendChild(el('em', '', '›')); b.hidden = false;
  }
  /* расписание мастера и занятые окошки. Время считаем по часам мастера: tz — его сдвиг от всемирного времени в минутах */
  var vsSl = null;
  function vsTz() { return vsSl && vsSl.sched ? vsSl.sched.tz : -new Date().getTimezoneOffset(); }
  function vsDay(n) { var s = new Date(Date.now() + vsTz() * 60000 + n * 864e5), sc = vsSl && vsSl.sched; return { y: s.getUTCFullYear(), m: s.getUTCMonth(), d: s.getUTCDate(), dow: s.getUTCDay(), off: !!(sc && sc.days.indexOf(s.getUTCDay()) < 0) }; }
  function vsDate(n, hhmm) { var m = /^(\d\d):(\d\d)$/.exec(hhmm), di = vsDay(n); return m ? new Date(Date.UTC(di.y, di.m, di.d, +m[1], +m[2]) - vsTz() * 60000) : null; }
  function durText(m) { m = Number(m) || 0; var h = Math.floor(m / 60), r = m % 60; return (h ? h + ' ч' : '') + (h && r ? ' ' : '') + (r ? r + ' мин' : ''); }
  /* сколько длится выбранная услуга: своя длительность из расписания мастера, иначе обычный приём */
  function vsDur(title) { var sc = vsSl && vsSl.sched; return sc ? ((sc.dur && title && sc.dur[title]) || sc.step) : 0; }
  function vsGrid(sc) { var d = sc.dur || {}, ks = Object.keys(d); if (!ks.length) { return sc.step; } return sc.step % 60 === 0 && ks.every(function (k) { return d[k] % 60 === 0; }) ? 60 : 30; }
  function vsSlots(n) {
    var sc = vsSl && vsSl.sched, out = [], di = vsDay(n), lim = Date.now() + 30 * 60000, from = 480, to = 1320, step = 30, cap = 0, dur = 30, mins, t0, at, a0, a1, k;
    if (di.off) { return out; } if (sc) { from = +sc.from.slice(0, 2) * 60 + +sc.from.slice(3); to = +sc.to.slice(0, 2) * 60 + +sc.to.slice(3); step = vsGrid(sc); cap = sc.cap; dur = vsDur(vq.title); }
    for (mins = from; (sc ? mins + dur <= to : mins < to); mins += step) {
      t0 = ('0' + Math.floor(mins / 60)).slice(-2) + ':' + ('0' + (mins % 60)).slice(-2); at = vsDate(n, t0); if (at.getTime() < lim) { continue; }
      k = 0; if (cap) { a0 = at.getTime(); a1 = a0 + dur * 60000; vsSl.busy.forEach(function (b) { if (b.t < a1 && b.t + b.dur * 60000 > a0) { k += b.n; } }); }
      out.push({ t: t0, busy: !!(cap && k >= cap) });
    }
    return out;
  }
  function vsLoad(p) { return SRV.dineSlots ? SRV.dineSlots(p.id).then(function (r) { var sc = (r && r.sched) || null, b = ((r && r.busy) || []).map(function (x) { return { t: new Date(x.at).getTime(), n: Number(x.n) || 1, dur: Number(x.dur) || (sc ? sc.step : 60) }; }); return { sched: sc, busy: b }; }).catch(function () { return null; }) : Promise.resolve(null); }
  function vsFirst() { var n; for (n = 0; n < 14; n += 1) { if (vsSlots(n).some(function (x) { return !x.busy; })) { return n; } } return 0; }
  /* сменили услугу — длительность другая: выбранное время могло перестать подходить */
  function vsFix() { if (vq.time && !vsSlots(vq.day).some(function (x) { return x.t === vq.time && !x.busy; })) { vq.time = ''; } }
  function vsAt() { return vq.time ? vsDate(vq.day, vq.time) : null; }
  function openVisit() {
    if (!page || own || !info) { return; } if (info.visit) { openStatus(info.visit); return; } if (!info.appt) { return; }
    if (!vsS) { vsS = sheet('dnVisit'); } vsSl = null; vq.time = ''; vq.day = vsFirst(); vq.outside = page.mode === 'visit';
    var p0 = page; vsLoad(p0).then(function (r) { if (page !== p0 || !vsS || vsS.hidden || !r) { return; } vsSl = r; vq.time = ''; vq.day = vsFirst(); drawVisitSheet(); });
    if (vq.title && !(page.items || []).some(function (x) { return x.t === vq.title; })) { vq.title = ''; }
    drawVisitSheet(); vsS.hidden = false; vsS.firstChild.scrollTop = 0;
  }
  function drawVisitSheet() {
    var c = vsS.firstChild, y = c.scrollTop, i, dx = $('dnVsDays') ? $('dnVsDays').scrollLeft : 0, its = page.items || []; c.textContent = '';
    head(c, 'Запись', page.name, function () { vsS.hidden = true; });
    c.appendChild(el('p', 'mf-l', 'Услуга'));
    var list = el('div', 'dn-lines dn-svc'); list.id = 'dnVsList';
    its.forEach(function (x) { var r = el('button', 'dn-line dn-pick' + (vq.title === x.t ? ' on' : '')); r.type = 'button'; r.setAttribute('aria-pressed', vq.title === x.t ? 'true' : 'false'); r.appendChild(el('i', 'dn-radio')); var tt = el('span', 'dn-lt'); tt.appendChild(el('b', '', x.t)); if (vsSl && vsSl.sched) { var dm = el('i', 'dn-dur', durText(vsDur(x.t))); tt.appendChild(dm); } r.appendChild(tt); if (x.p && window.APP_BIZ && window.APP_BIZ.price) { r.appendChild(el('strong', '', window.APP_BIZ.price(x))); } r.addEventListener('click', function () { vq.title = x.t; vsFix(); drawVisitSheet(); }); list.appendChild(r); });
    var ro = el('button', 'dn-line dn-pick' + (!vq.title ? ' on' : '')); ro.type = 'button'; ro.id = 'dnVsOther'; ro.appendChild(el('i', 'dn-radio')); var ot = el('span', 'dn-lt'); ot.appendChild(el('b', '', its.length ? 'Другое — напишу сам' : 'Напишу, что нужно')); ro.appendChild(ot); ro.addEventListener('click', function () { vq.title = ''; vsFix(); drawVisitSheet(); }); list.appendChild(ro);
    c.appendChild(list);
    if (!vq.title) { var oi = el('input'); oi.type = 'text'; oi.id = 'dnVsOwn'; oi.maxLength = 60; oi.placeholder = 'Что нужно сделать'; oi.value = vq.own; oi.setAttribute('aria-label', 'Услуга своими словами'); oi.addEventListener('input', function () { vq.own = oi.value; }); c.appendChild(oi); }
    c.appendChild(el('p', 'mf-l', 'День'));
    var days = el('div', 'dn-days'); days.id = 'dnVsDays';
    for (i = 0; i < 14; i += 1) { (function (n) { var di = vsDay(n), sl = vsSlots(n), free = sl.filter(function (x) { return !x.busy; }).length; if (!n && !sl.length && !di.off) { return; } var b = el('button', 'dn-day' + (vq.day === n ? ' on' : '') + (di.off ? ' off' : (!free ? ' full' : ''))); b.type = 'button'; b.setAttribute('data-d', n); b.disabled = di.off || !free; b.appendChild(el('span', '', n === 0 ? 'сегодня' : (n === 1 ? 'завтра' : WD[di.dow]))); b.appendChild(el('b', '', String(di.d))); b.appendChild(el('i', '', di.off ? 'выходной' : (!free ? 'занято' : MON[di.m]))); b.addEventListener('click', function () { vq.day = n; if (!vsSlots(n).some(function (x) { return x.t === vq.time && !x.busy; })) { vq.time = ''; } drawVisitSheet(); }); days.appendChild(b); }(i)); }
    c.appendChild(days); days.scrollLeft = dx;
    c.appendChild(el('p', 'mf-l', 'Время'));
    var tm = el('div', 'dn-times'); tm.id = 'dnVsTimes'; var ts = vsSlots(vq.day); ts.forEach(function (s) { var b = el('button', 'dn-time' + (vq.time === s.t ? ' on' : '') + (s.busy ? ' busy' : ''), s.t); b.type = 'button'; b.disabled = s.busy; if (s.busy) { b.setAttribute('aria-label', s.t + ' — занято'); } b.addEventListener('click', function () { vq.time = s.t; drawVisitSheet(); }); tm.appendChild(b); }); c.appendChild(tm);
    if (!ts.length) { c.appendChild(el('p', 'dn-hint', 'В этот день свободного времени нет. Выберите другой день.')); }
    if (vsSl && vsSl.sched && vsSl.sched.tz !== -new Date().getTimezoneOffset()) { c.appendChild(el('p', 'dn-hint', 'Время указано по часам мастера.')); }
    if (page.mode === 'both') { c.appendChild(el('p', 'mf-l', 'Где')); var pr = seg([['in', 'Приду сам'], ['out', 'Нужен выезд ко мне']], vq.outside ? 'out' : 'in', function (v) { vq.outside = v === 'out'; drawVisitSheet(); }, 'two'); pr.id = 'dnVsPlace'; c.appendChild(pr); }
    if (vq.outside) { if (page.mode === 'visit') { c.appendChild(el('p', 'mf-l', 'Куда приехать')); } var ai = el('input'); ai.type = 'text'; ai.id = 'dnVsAddr'; ai.maxLength = 120; ai.placeholder = 'Адрес или ориентир: улица, дом, подъезд'; ai.value = vq.addr; ai.setAttribute('aria-label', 'Адрес'); ai.addEventListener('input', function () { vq.addr = ai.value; if ($('dnVsErr')) { $('dnVsErr').hidden = true; } }); c.appendChild(ai); }
    var lab = el('label', 'mf-l', 'Пожелания'); lab.setAttribute('for', 'dnVsNote'); c.appendChild(lab);
    var ta = el('textarea'); ta.id = 'dnVsNote'; ta.maxLength = 200; ta.rows = 2; ta.placeholder = 'Марка машины, длина волос, что болит…'; ta.value = vq.note; ta.addEventListener('input', function () { vq.note = ta.value; }); c.appendChild(ta);
    var nt = el('p', 'mf-note'); nt.id = 'dnVsErr'; nt.hidden = true; c.appendChild(nt);
    c.appendChild(el('p', 'dn-fine', 'Запись подтвердят в течение часа — вы увидите это здесь. Передумаете — запись можно отменить. Оплата — напрямую мастеру.'));
    var at = vsAt(), vd = vsDur(vq.title), go = el('button', 'pf-main', at ? 'Записаться · ' + dayFull(at) + ', ' + hm(at) + (vd ? '–' + hm(new Date(at.getTime() + vd * 60000)) : '') : 'Выберите время'); go.type = 'button'; go.id = 'dnVsSend'; go.disabled = !at; go.addEventListener('click', sendVisit); c.appendChild(go);
    c.scrollTop = y;
  }
  function sendVisit() {
    var at = vsAt(), go = $('dnVsSend'), nt = $('dnVsErr'), p = page, title = vq.title || vq.own.replace(/\s+/g, ' ').trim(), bad = ''; if (busy || !at) { return; }
    if (!title) { bad = 'Выберите услугу или напишите, что нужно.'; } else if (vq.outside && vq.addr.trim().length < 3) { bad = 'Укажите адрес или ориентир.'; }
    if (bad) { nt.textContent = bad; nt.hidden = false; return; }
    busy = true; go.disabled = true; go.textContent = 'Отправляю…'; nt.hidden = true;
    SRV.dineAppt(p.id, { want: at.toISOString(), note: vq.note, title: title, outside: vq.outside, addr: vq.outside ? vq.addr : '' }).then(function (o) {
      busy = false; clock(o); vq.note = ''; vq.time = ''; vq.own = ''; if (info) { info.visit = o; } vsS.hidden = true; if (seen) { seen[o.id] = o.status; }
      if (SRV.dineNotify) { SRV.dineNotify(o.id); } drawVisit(); openStatus(o);
    }, function (e) { busy = false; go.disabled = false; go.textContent = 'Записаться'; var msg = err(e); if (/заняли|выходной|вне рабочих|из списка|не успеет/.test(msg)) { vsLoad(p).then(function (r) { if (r && vsS && !vsS.hidden) { vsSl = r; vq.time = ''; drawVisitSheet(); var n2 = $('dnVsErr'); if (n2) { n2.textContent = msg; n2.hidden = false; } } }); } nt.textContent = msg; nt.hidden = false; });
  }

  /* ---------- заявка на мероприятие: кнопка на странице и окно ---------- */
  function drawEvent() {
    var b = $('bvEvent'); if (!b) { return; } var o = info && info.event; b.textContent = ''; b.className = 'dn-bookbtn ev' + (o ? ' has st-' + o.status : '');
    if (!page || own || !info || (!info.evt && !o)) { b.hidden = true; return; }
    b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.6 5.6 6 .7-4.5 4.2 1.2 6L12 16.6 6.7 19.5l1.2-6L3.4 9.3l6-.7z"/></svg>';
    var t = el('span', 'dn-bar-t'); if (o) { t.appendChild(el('b', '', 'Ваша заявка · ' + evName(o).toLowerCase() + ' · ' + dayFull(o.want_at))); t.appendChild(el('span', '', stat(o) + ' · ' + many(o.guests, 'гость', 'гостя', 'гостей'))); } else { t.appendChild(el('b', '', 'Заявка на мероприятие')); t.appendChild(el('span', '', 'Свадьба, юбилей, поминки, выездной банкет')); }
    b.appendChild(t); b.appendChild(el('em', '', '›')); b.hidden = false;
  }
  function evAt() { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(evq.date), h = /^(\d\d):(\d\d)$/.exec(evq.time); if (!m || !h) { return null; } return new Date(+m[1], +m[2] - 1, +m[3], +h[1], +h[2], 0, 0); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function openEvent() {
    if (!page || own || !info) { return; } if (info.event) { openStatus(info.event); return; } if (!info.evt) { return; }
    if (!evS) { evS = sheet('dnEvent'); } evVenue = null; evBusy = []; if (!evq.date) { evq.date = ymd(new Date(Date.now() + 7 * 864e5)); } try { evq.cur = window.localStorage.getItem('biz.cur') || window.APP_REGION.cur(); } catch (e) { evq.cur = window.APP_REGION.cur(); }
    drawEventSheet(); evS.hidden = false; evS.firstChild.scrollTop = 0;
    var p = page; if (SRV.shopBusyList) { SRV.shopBusyList(p.id).then(function (l) { if (page === p && evS && !evS.hidden) { evBusy = l || []; evBusyNote(); } }).catch(function () { /* без файла 73 — без предупреждения */ }); }
    if (SRV.shopVenue) { SRV.shopVenue(p.id).then(function (v) { if (page === p && evS && !evS.hidden) { evVenue = v || {}; if (!(evVenue.extra || []).length || evVenue.extra.indexOf('outside') < 0) { evq.outside = false; } drawEventSheet(); } }).catch(function () { /* без сведений — общий список событий */ }); }
  }
  var evBusy = [];
  function evBusyNote() { var n = $('dnEvBusy'); if (!n) { return; } var on = evBusy.indexOf(evq.date) >= 0; n.hidden = !on; n.textContent = on ? 'Заведение отметило этот день занятым. Заявку отправить можно, но лучше выберите другой день.' : ''; }
  function drawEventSheet() {
    var c = evS.firstChild, y = c.scrollTop; c.textContent = '';
    head(c, 'Заявка на мероприятие', page.name, function () { evS.hidden = true; });
    var all = (window.APP_VENUE ? window.APP_VENUE.sets.events.list : []), own0 = evVenue && (evVenue.events || []).length ? all.filter(function (x) { return evVenue.events.indexOf(x[0]) >= 0; }) : all;
    c.appendChild(el('p', 'mf-l', 'Событие'));
    var er = seg(own0.concat([['', 'Другое']]), evq.event, function (v) { evq.event = v; drawEventSheet(); }); er.id = 'dnEvKinds'; c.appendChild(er);
    var two = el('div', 'mf-two'), d1 = el('div', ''), d2 = el('div', '');
    var l1 = el('label', 'mf-l', 'День'); l1.setAttribute('for', 'dnEvDate'); var di = el('input'); di.type = 'date'; di.id = 'dnEvDate'; di.min = ymd(new Date()); di.max = ymd(new Date(Date.now() + 365 * 864e5)); di.value = evq.date; di.addEventListener('input', function () { evq.date = di.value; evBtn(); evBusyNote(); }); d1.appendChild(l1); d1.appendChild(di);
    var l2 = el('label', 'mf-l', 'Время'); l2.setAttribute('for', 'dnEvTime'); var ti = el('input'); ti.type = 'time'; ti.id = 'dnEvTime'; ti.value = evq.time; ti.addEventListener('input', function () { evq.time = ti.value; evBtn(); }); d2.appendChild(l2); d2.appendChild(ti);
    two.appendChild(d1); two.appendChild(d2); c.appendChild(two);
    var bn = el('p', 'dn-hint warn'); bn.id = 'dnEvBusy'; bn.hidden = true; c.appendChild(bn); evBusyNote();
    var l3 = el('label', 'mf-l', 'Сколько гостей'); l3.setAttribute('for', 'dnEvGuests'); c.appendChild(l3);
    var gi = el('input'); gi.type = 'text'; gi.id = 'dnEvGuests'; gi.inputMode = 'numeric'; gi.maxLength = 4; gi.placeholder = '150'; gi.value = evq.guests; gi.addEventListener('input', function () { var v = gi.value.replace(/[^0-9]/g, '').slice(0, 4); if (v !== gi.value) { gi.value = v; } evq.guests = v; evBtn(); if ($('dnEvErr')) { $('dnEvErr').hidden = true; } }); c.appendChild(gi);
    var cap = evVenue ? Math.max(evVenue.seats || 0, evVenue.banquet || 0) : 0; if (cap) { var ch = el('p', 'dn-hint'); ch.id = 'dnEvCap'; ch.textContent = 'Заведение принимает до ' + cap + ' гостей.'; c.appendChild(ch); }
    if (evVenue && (evVenue.extra || []).indexOf('outside') >= 0) {
      c.appendChild(el('p', 'mf-l', 'Где проводим'));
      var pr = seg([['hall', 'В заведении'], ['out', 'Выездной банкет — у меня']], evq.outside ? 'out' : 'hall', function (v) { evq.outside = v === 'out'; drawEventSheet(); }, 'two'); pr.id = 'dnEvPlace'; c.appendChild(pr);
      if (evq.outside) { var ai = el('input'); ai.type = 'text'; ai.id = 'dnEvAddr'; ai.maxLength = 120; ai.placeholder = 'Адрес или ориентир: улица, дом, двор'; ai.value = evq.addr; ai.setAttribute('aria-label', 'Адрес выездного банкета'); ai.addEventListener('input', function () { evq.addr = ai.value; if ($('dnEvErr')) { $('dnEvErr').hidden = true; } }); c.appendChild(ai); }
    }
    var l4 = el('label', 'mf-l', 'Бюджет на одного гостя — по желанию'); l4.setAttribute('for', 'dnEvBudget'); c.appendChild(l4);
    var br = el('div', 'mf-price'), bi = el('input'); bi.type = 'text'; bi.id = 'dnEvBudget'; bi.inputMode = 'numeric'; bi.maxLength = 7; bi.placeholder = '150'; bi.value = evq.budget; bi.addEventListener('input', function () { var v = bi.value.replace(/[^0-9]/g, '').slice(0, 7); if (v !== bi.value) { bi.value = v; } evq.budget = v; });
    var bs = el('select'); bs.id = 'dnEvCur'; bs.setAttribute('aria-label', 'Валюта'); window.APP_REGION.curs(evq.cur).forEach(function (x) { var o = document.createElement('option'); o.value = x; o.textContent = x; bs.appendChild(o); }); bs.value = evq.cur; if (bs.value !== evq.cur) { bs.value = 'TMT'; } bs.addEventListener('change', function () { evq.cur = bs.value; }); br.appendChild(bi); br.appendChild(bs); c.appendChild(br);
    var l5 = el('label', 'mf-l', 'Пожелания'); l5.setAttribute('for', 'dnEvNote'); c.appendChild(l5);
    var ta = el('textarea'); ta.id = 'dnEvNote'; ta.maxLength = 200; ta.rows = 2; ta.placeholder = 'Нужны сцена и тамада, отдельный стол для детей…'; ta.value = evq.note; ta.addEventListener('input', function () { evq.note = ta.value; }); c.appendChild(ta);
    var nt = el('p', 'mf-note'); nt.id = 'dnEvErr'; nt.hidden = true; c.appendChild(nt);
    c.appendChild(el('p', 'dn-fine', 'Заведение ответит в течение суток — вы увидите ответ здесь. Цену и детали обсудите в переписке или по звонку. Оплата — напрямую заведению.'));
    var go = el('button', 'pf-main', ''); go.type = 'button'; go.id = 'dnEvSend'; go.addEventListener('click', sendEvent); c.appendChild(go); evBtn();
    c.scrollTop = y;
  }
  function evBtn() { var go = $('dnEvSend'); if (!go) { return; } var at = evAt(), g = parseInt(evq.guests, 10) || 0; go.textContent = at && g ? 'Отправить заявку · ' + dayFull(at) + ', ' + many(g, 'гость', 'гостя', 'гостей') : 'Отправить заявку'; }
  function sendEvent() {
    var at = evAt(), g = parseInt(evq.guests, 10) || 0, go = $('dnEvSend'), nt = $('dnEvErr'), p = page, bad = ''; if (busy) { return; }
    if (!at) { bad = 'Укажите день и время.'; } else if (at.getTime() < Date.now() + 3 * 36e5) { bad = 'Выберите время не раньше чем через 3 часа.'; } else if (!g) { bad = 'Укажите, сколько будет гостей.'; } else if (evq.outside && evq.addr.trim().length < 3) { bad = 'Для выездного банкета укажите адрес или ориентир.'; }
    if (bad) { nt.textContent = bad; nt.hidden = false; return; }
    busy = true; go.disabled = true; go.textContent = 'Отправляю…'; nt.hidden = true;
    SRV.dineEvent(p.id, { want: at.toISOString(), guests: g, note: evq.note, event: evq.event, outside: evq.outside, addr: evq.outside ? evq.addr : '', budget: parseInt(evq.budget, 10) || 0, cur: evq.cur }).then(function (o) {
      busy = false; clock(o); evq.note = ''; evq.addr = ''; if (info) { info.event = o; } evS.hidden = true; if (seen) { seen[o.id] = o.status; }
      if (SRV.dineNotify) { SRV.dineNotify(o.id); } drawEvent(); openStatus(o);
    }, function (e) { busy = false; go.disabled = false; evBtn(); nt.textContent = err(e); nt.hidden = false; });
  }

  /* ---------- оформление ---------- */
  function sheet(id) { var s = el('div', 'mn-sheet dn-sheet'); s.id = id; s.hidden = true; var c = el('div', 'mn-card'); s.appendChild(c); document.body.appendChild(s); s.addEventListener('click', function (e) { if (e.target === s) { s.hidden = true; } }); return s; }
  function head(c, title, sub, close) { var h = el('div', 'mf-head'), t = el('div', 'dn-h'); t.appendChild(el('h2', '', title)); if (sub) { t.appendChild(el('span', '', sub)); } h.appendChild(t); var x = el('button', 'mn-x in', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', close); h.appendChild(x); c.appendChild(h); }
  function seg(list, val, pick, cls) { var w = el('div', 'dn-seg' + (cls ? ' ' + cls : '')); list.forEach(function (o) { var b = el('button', 'dn-opt' + (o[0] === val ? ' on' : ''), o[1]); b.type = 'button'; b.setAttribute('data-v', o[0]); b.setAttribute('aria-pressed', o[0] === val ? 'true' : 'false'); b.addEventListener('click', function () { pick(o[0]); }); w.appendChild(b); }); return w; }
  function wantAt() {
    if (form.when === 'asap') { return null; } if (form.when === '30') { return new Date(now() + 30 * 60000); } if (form.when === '60') { return new Date(now() + 60 * 60000); }
    var m = /^(\d\d):(\d\d)$/.exec(form.time); if (!m) { return undefined; } var d = new Date(); d.setHours(+m[1], +m[2], 0, 0); if (d.getTime() < Date.now() + 5 * 60000) { d = new Date(d.getTime() + 864e5); } return d;
  }
  var dlvOn = false, DL = window.APP_DELIVERY;
  function openCart() { if (!can() || !count()) { return; } if (!cartS) { cartS = sheet('dnCart'); }
    /* доставка есть, только если продавец включил хотя бы одну зону */
    if (DL && DL.on()) { var pg0 = page; DL.of(pg0.id).then(function (d) { var v = DL.has(d); if (page === pg0 && v !== dlvOn) { dlvOn = v; if (!v && form.kind === 'delivery') { form.kind = 'pickup'; } if (cartS && !cartS.hidden) { drawCart(); } } }); } else { dlvOn = false; } if (!dlvOn && form.kind === 'delivery') { form.kind = 'pickup'; } if (tableNo() && !form.tblSeen) { form.tblSeen = true; form.kind = 'hall'; form.when = 'asap'; } drawCart(); cartS.hidden = false; cartS.firstChild.scrollTop = 0; }
  function drawCart() {
    var c = cartS.firstChild, y = c.scrollTop, ls = lines(); c.textContent = ''; if (!ls.length) { cartS.hidden = true; return; }
    head(c, 'Ваш заказ', page.name, function () { cartS.hidden = true; });
    var box = el('div', 'dn-lines'); ls.forEach(function (l) { var r = el('div', 'dn-line'), t = el('span', 'dn-lt'); t.appendChild(el('b', '', l.title)); t.appendChild(el('span', '', [l.price ? num(l.price * l.qty) + ' ' + cur(l.cur) : '', l.portion].filter(Boolean).join(' · '))); r.appendChild(t); r.appendChild(step(l)); box.appendChild(r); }); c.appendChild(box);
    var tt = el('div', 'dn-total'); tt.appendChild(el('span', '', 'Итого')); tt.appendChild(el('strong', '', total(ls) || '—')); c.appendChild(tt);
    if (tableNo()) { var tb = el('div', 'dn-tbl'); tb.id = 'dnTbl'; tb.appendChild(el('b', '', 'Стол ' + tableNo())); tb.appendChild(el('span', '', 'Заказ принесут к вашему столу')); var tx = el('button', '', 'Я не за столом'); tx.type = 'button'; tx.addEventListener('click', function () { tbl = null; try { window.sessionStorage.removeItem('dine.tbl'); } catch (e) { /* закрыто */ } drawCart(); }); tb.appendChild(tx); c.appendChild(tb); }
    c.appendChild(el('p', 'mf-l', 'Как получите'));
    c.appendChild(seg(dlvOn && !tableNo() ? [['pickup', 'Заберу сам'], ['hall', 'В зале'], ['delivery', 'Доставка']] : [['pickup', 'Заберу сам'], ['hall', 'В зале']], form.kind, function (v) { form.kind = v; drawCart(); }, dlvOn && !tableNo() ? 'three' : 'two'));
    if (form.kind === 'delivery') {
      c.appendChild(el('p', 'mf-l', 'Куда привезти')); var db = el('div'); db.id = 'dnDlv'; c.appendChild(db);
      DL.form(db, page, function (q) { var go2 = $('dnSend'), dr = $('dnDlvSum'); if (dr) { dr.hidden = !(q && q.zone); if (q && q.zone) { dr.lastChild.textContent = DL.money(q.price, q.cur); } } if (go2) { go2.disabled = !(q && q.zone); go2.textContent = 'Отправить заказ' + (total(ls) ? ' · ' + total(ls) : '') + (q && q.zone && Number(q.price) > 0 ? ' + доставка ' + DL.money(q.price, q.cur) : ''); } }, function () { return ls.reduce(function (a, l) { return a + (Number(l.price) || 0) * l.qty; }, 0); });
    }
    if (form.kind === 'hall') {
      var g = el('div', 'dn-guests'); g.appendChild(el('span', '', 'Сколько гостей')); var st = el('span', 'dn-step on');
      var mi = el('button', 'dn-b', '−'); mi.type = 'button'; mi.setAttribute('aria-label', 'Меньше гостей'); mi.addEventListener('click', function () { form.guests = Math.max(1, form.guests - 1); drawCart(); });
      var pl = el('button', 'dn-b plus', '+'); pl.type = 'button'; pl.setAttribute('aria-label', 'Больше гостей'); pl.addEventListener('click', function () { form.guests = Math.min(30, form.guests + 1); drawCart(); });
      st.appendChild(mi); var gb = el('b', '', String(form.guests)); gb.id = 'dnGuests'; st.appendChild(gb); st.appendChild(pl); g.appendChild(st); c.appendChild(g);
    }
    c.appendChild(el('p', 'mf-l', form.kind === 'hall' ? 'Когда придёте' : (form.kind === 'delivery' ? 'Когда привезти' : 'Когда заберёте')));
    c.appendChild(seg([['asap', 'Как можно скорее'], ['30', 'Через 30 мин'], ['60', 'Через час'], ['time', 'Ко времени']], form.when, function (v) { form.when = v; drawCart(); if (v === 'time' && $('dnTime')) { $('dnTime').focus(); } }));
    if (form.when === 'time') { var ti = el('input'); ti.type = 'time'; ti.id = 'dnTime'; ti.value = form.time; ti.setAttribute('aria-label', 'Время'); var hint = el('p', 'dn-hint'); hint.id = 'dnTimeHint'; var ht = function () { var d = wantAt(); hint.textContent = d ? 'Заказ ' + whenText({ want_at: d }) : 'Укажите время'; }; ti.addEventListener('input', function () { form.time = ti.value; ht(); if ($('dnErr')) { $('dnErr').hidden = true; } }); c.appendChild(ti); c.appendChild(hint); ht(); }
    var lab = el('label', 'mf-l', 'Пожелания'); lab.setAttribute('for', 'dnNote'); c.appendChild(lab);
    var ta = el('textarea'); ta.id = 'dnNote'; ta.maxLength = 200; ta.rows = 2; ta.placeholder = 'Без лука, детский стул, столик у окна…'; ta.value = form.note || ''; ta.addEventListener('input', function () { form.note = ta.value; }); c.appendChild(ta);
    var nt = el('p', 'mf-note'); nt.id = 'dnErr'; nt.hidden = true; c.appendChild(nt);
    if (form.kind === 'delivery') { var ds = el('div', 'dn-total dn-dlvsum'); ds.id = 'dnDlvSum'; ds.hidden = true; ds.appendChild(el('span', '', 'Доставка')); ds.appendChild(el('strong', '', '')); c.appendChild(ds); }
    c.appendChild(el('p', 'dn-fine', form.kind === 'delivery' ? 'Продавец ответит в течение 10 минут — вы увидите это здесь. Заказ и доставку оплачиваете при получении.' : 'Заведение ответит в течение 10 минут — вы увидите это здесь. Оплата — в заведении.'));
    var go = el('button', 'pf-main', 'Отправить заказ' + (total(ls) ? ' · ' + total(ls) : '')); go.type = 'button'; go.id = 'dnSend'; go.addEventListener('click', send); if (form.kind === 'delivery') { go.disabled = true; } c.appendChild(go);
    c.scrollTop = y;
  }
  function send() {
    if (busy) { return; } var w = wantAt(), nt = $('dnErr'), go = $('dnSend');
    if (w === undefined) { nt.textContent = 'Укажите время, к которому нужен заказ.'; nt.hidden = false; return; }
    var dq = form.kind === 'delivery' ? DL.quote() : null; if (form.kind === 'delivery' && !(dq && dq.zone)) { nt.textContent = (dq && dq.why) || 'Укажите, куда привезти заказ.'; nt.hidden = false; return; }
    busy = true; go.disabled = true; go.textContent = 'Отправляю…'; nt.hidden = true; var p = page;
    (form.kind === 'delivery' ? SRV.dineDeliver(p.id, { want: w ? w.toISOString() : null, note: (form.note || '').slice(0, 185), lines: lines().map(function (l) { return { id: l.id, qty: l.qty }; }), addr: DL.addr() }) : SRV.dineSend(p.id, { kind: form.kind, want: w ? w.toISOString() : null, guests: form.kind === 'hall' ? form.guests : 0, note: (tableNo() && form.kind === 'hall' ? 'Стол ' + tableNo() + '. ' : '') + (form.note || '').slice(0, 185), lines: lines().map(function (l) { return { id: l.id, qty: l.qty }; }) })).then(function (o) {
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
    var sub = { 'new': '', accepted: o.kind === 'hall' ? 'Вас ждут ' + whenText(o) + '.' : (o.kind === 'delivery' ? 'Заказ готовят. Сообщим, когда курьер выедет.' : 'Сообщим, когда заказ будет готов.'), ready: o.kind === 'hall' ? 'Всё готово к вашему приходу.' : (o.kind === 'delivery' ? 'Будьте на связи: курьер может позвонить или написать.' : 'Можно забирать.'), done: 'Приятного аппетита!', declined: o.why ? 'Причина: ' + o.why : 'Заведение не может принять этот заказ.', cancelled: 'Заказ отменён, заведение об этом знает.', expired: 'За 10 минут ответа не было, заказ отменён сам. Вы никому ничего не должны.', noshow: 'Заведение отметило, что заказ не забрали.' }[o.status];
    var E = isE(o), V = isV(o); if (V) { sub = { 'new': '', accepted: (o.why ? 'Ответ: ' + o.why + (/[.!?…]$/.test(o.why) ? ' ' : '. ') : '') + 'Вас ждут ' + whenText(o) + '.', done: 'Спасибо, что выбрали нас!', declined: o.why ? 'Причина: ' + o.why : 'Записать на это время не получится.', cancelled: 'Запись отменена, мастер об этом знает.', expired: 'За час ответа не было, запись отменена сама. Выберите другое время или позвоните.', noshow: 'Отмечено, что клиент не пришёл.' }[o.status]; }
    else if (E) { sub = { 'new': '', accepted: o.why ? 'Ответ заведения: ' + o.why : 'Обсудите цену и детали: напишите или позвоните заведению.', done: 'Надеемся, всё прошло отлично!', declined: o.why ? 'Причина: ' + o.why : 'Заведение не может принять эту заявку.', cancelled: 'Заявка отменена, заведение об этом знает.', expired: 'За сутки ответа не было, заявка отменена сама. Отправьте заявку другому заведению.', noshow: 'Заведение отметило, что мероприятие не состоялось.' }[o.status]; }
    else if (T) { sub = { 'new': '', accepted: 'Вас ждут ' + whenText(o) + '. Гостей: ' + o.guests + '.', done: 'Спасибо, что пришли!', declined: o.why ? 'Причина: ' + o.why : 'Заведение не может принять бронь на это время.', cancelled: 'Бронь отменена, заведение об этом знает.', expired: 'За 10 минут ответа не было, бронь отменена сама. Попробуйте другое время или позвоните.', noshow: 'Заведение отметило, что гости не пришли.' }[o.status]; }
    var sp = el('span', '', sub); sp.id = 'dnStSub'; ht.appendChild(sp); hero.appendChild(ht); c.appendChild(hero);
    if (LIVE[o.status] || o.status === 'done') { var steps = V ? [['new', 'Отправлена'], ['accepted', 'Подтверждена'], ['done', 'Оказана']] : E ? [['new', 'Отправлена'], ['accepted', 'Принята'], ['done', 'Состоялось']] : T ? [['new', 'Отправлена'], ['accepted', 'Подтверждена'], ['done', 'Визит']] : (o.kind === 'delivery' ? [['new', 'Отправлен'], ['accepted', 'Готовят'], ['ready', 'В пути'], ['done', 'Доставлен']] : [['new', 'Отправлен'], ['accepted', 'Принят'], ['ready', 'Готов'], ['done', 'Выдан']]), tr = el('div', 'dn-track' + (T ? ' three' : '')), at = steps.map(function (s) { return s[0]; }).indexOf(o.status); steps.forEach(function (s, i) { var d = el('span', 'dn-tp' + (i < at ? ' was' : (i === at ? ' now' : ''))); d.appendChild(el('i', '')); d.appendChild(el('em', '', s[1])); tr.appendChild(d); }); c.appendChild(tr); }
    var meta = el('p', 'dn-meta', kindText(o) + ' · ' + whenText(o)); c.appendChild(meta);
    if (T) { var big = el('div', 'dn-ticket'); var d0 = new Date(o.want_at); var l1 = el('div', ''); l1.appendChild(el('span', '', WD[d0.getDay()])); l1.appendChild(el('b', '', String(d0.getDate()))); l1.appendChild(el('i', '', MON[d0.getMonth()])); big.appendChild(l1); var l2 = el('div', ''); l2.appendChild(el('span', '', 'время')); l2.appendChild(el('b', '', hm(o.want_at))); big.appendChild(l2); var l3 = el('div', ''); if (isV(o)) { var pv = o.ev && Number(o.ev.price); l3.appendChild(el('span', '', 'цена')); l3.appendChild(el('b', pv ? 'sm' : '', pv ? 'от ' + num(pv) : '—')); if (pv) { l3.appendChild(el('i', '', cur(o.ev.cur))); } } else { l3.appendChild(el('span', '', 'гостей')); l3.appendChild(el('b', '', String(o.guests))); } big.appendChild(l3); c.appendChild(big); meta.hidden = true; if (V) { var vz = el('p', 'dn-zone-line'); vz.appendChild(el('i', 'dn-tno', (o.ev && o.ev.title) || 'Услуга')); vz.appendChild(el('i', 'dn-zone', o.ev && o.ev.outside ? 'Выезд: ' + (o.ev.addr || '') : 'У мастера')); c.appendChild(vz); } if (E) { var ez = el('p', 'dn-zone-line'); ez.appendChild(el('i', 'dn-tno', evName(o))); var where = el('i', 'dn-zone', o.ev && o.ev.outside ? 'Выезд: ' + (o.ev.addr || '') : 'В заведении'); ez.appendChild(document.createTextNode(' ')); ez.appendChild(where); c.appendChild(ez); if (o.ev && o.ev.budget) { c.appendChild(el('p', 'dn-meta ev', 'Бюджет: до ' + num(o.ev.budget) + ' ' + cur(o.ev.cur) + ' на гостя')); } } if (o.zone) { var zz = el('p', 'dn-zone-line'); zz.appendChild(el('i', 'dn-zone', o.zone)); c.appendChild(zz); } }
    var box = el('div', 'dn-lines flat'); box.hidden = T; o.lines.forEach(function (l) { var r = el('div', 'dn-line'); r.appendChild(el('span', 'dn-q', l.qty + ' ×')); var t = el('span', 'dn-lt'); t.appendChild(el('b', '', l.title)); r.appendChild(t); if (l.price) { r.appendChild(el('strong', '', num(l.price * l.qty) + ' ' + cur(l.cur))); } box.appendChild(r); }); c.appendChild(box);
    var tt = el('div', 'dn-total'); tt.hidden = T; tt.appendChild(el('span', '', 'Итого')); tt.appendChild(el('strong', '', total(o.lines) || '—')); c.appendChild(tt);
    if (DL && o.deliv) { c.appendChild(DL.where(o, false)); }
    if (o.note) { c.appendChild(el('p', 'dn-note', '«' + o.note + '»')); }
    if (o.status === 'done' && SRV.dineRate) { c.appendChild(rateBox(o)); }
    var nt = el('p', 'mf-note'); nt.id = 'dnStErr'; nt.hidden = true; c.appendChild(nt);
    if (o.status === 'new' || (T && o.status === 'accepted')) {
      var cxw = V ? 'запись' : E ? 'заявку' : (T ? 'бронь' : 'заказ'), cx = el('button', 'pf-ghost', 'Отменить ' + cxw); cx.type = 'button'; cx.id = 'dnCancel';
      /* отмена только с причиной из списка: заведение видит её в истории, а своих слов здесь нет — значит, нет и грубости */
      var wb = el('div', 'dn-why'); wb.id = 'dnWhy'; wb.hidden = true; var picked = '';
      wb.appendChild(el('b', '', 'Почему отменяете?')); wb.appendChild(el('span', '', 'Заведение готовилось вас принять. Выберите причину — оно получит её вместе с вашими извинениями.'));
      var wr = el('div', 'mf-chips'), pv = el('p', 'dn-why-pv'), go2 = el('button', 'pf-main dn-why-go', 'Отменить ' + cxw); go2.type = 'button'; go2.id = 'dnWhyGo'; go2.disabled = true; pv.hidden = true;
      WHY.forEach(function (x) { var b = el('button', 'mf-chip', x[1]); b.type = 'button'; b.setAttribute('data-w', x[0]); b.addEventListener('click', function () { picked = x[0]; Array.prototype.forEach.call(wr.children, function (q) { q.classList.toggle('on', q === b); }); pv.textContent = 'Заведение получит: «Приношу извинения, отменяю ' + cxw + ': ' + x[2] + '».'; pv.hidden = false; go2.disabled = false; }); wr.appendChild(b); });
      wb.appendChild(wr); wb.appendChild(pv); wb.appendChild(go2);
      var keep = el('button', 'dn-link', 'Не отменять'); keep.type = 'button'; keep.id = 'dnWhyNo'; keep.addEventListener('click', function () { wb.hidden = true; cx.hidden = false; }); wb.appendChild(keep);
      cx.addEventListener('click', function () { cx.hidden = true; wb.hidden = false; wb.scrollIntoView({ block: 'nearest' }); });
      go2.addEventListener('click', function () { if (!picked) { return; } go2.disabled = true; SRV.dineCancel(o.id, picked).then(function (r) { applyMine(r); toast(V ? 'Запись отменена' : E ? 'Заявка отменена' : (T ? 'Бронь отменена' : 'Заказ отменён')); if (SRV.dineNotify) { SRV.dineNotify(o.id); } }, function (e) { go2.disabled = false; nt.textContent = err(e); nt.hidden = false; refresh(); }); });
      c.appendChild(cx); c.appendChild(wb); }
    if ((E || V) && o.status === 'accepted' && page && page.id === o.shop && window.APP_CALL && window.APP_CALL.write) { var wr = el('button', 'pf-main', V ? 'Написать мастеру' : 'Написать заведению'); wr.type = 'button'; wr.id = 'dnWrite'; wr.addEventListener('click', function () { statS.hidden = true; var bw = document.getElementById('bvWrite'); if (bw) { bw.click(); } }); c.appendChild(wr); }
    if (LIVE[o.status] && o.status !== 'new' && window.APP_CALL && window.APP_CALL.able && window.APP_CALL.able()) { var cl = el('button', 'pf-ghost', isV(o) ? 'Позвонить мастеру' : 'Позвонить в заведение'); cl.type = 'button'; cl.id = 'dnCall'; cl.addEventListener('click', function () { statS.hidden = true; window.APP_CALL.to({ shop: { id: o.shop, name: o.shop_name || (page && page.name) || '', photo: '' } }, false); }); c.appendChild(cl); }
    if (!T && !LIVE[o.status] && page && page.id === o.shop && !own) { var ag = el('button', 'pf-main', 'Повторить заказ'); ag.type = 'button'; ag.id = 'dnAgain'; ag.addEventListener('click', function () { cart = {}; o.lines.forEach(function (l) { cart[l.id] = l.qty; }); prune(); saveCart(); statS.hidden = true; drawBar(); if (window.APP_MENU.redraw) { window.APP_MENU.redraw(); } if (count()) { openCart(); } else { toast('Этих блюд сейчас нет в меню'); } }); c.appendChild(ag); }
    var all = el('button', 'dn-link', 'Все мои заказы'); all.type = 'button'; all.id = 'dnAll'; all.addEventListener('click', function () { statS.hidden = true; openMine(); }); c.appendChild(all);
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
  function tickStatus() { var o = shown, s = $('dnStSub'); if (!o || !s || o.status !== 'new') { return; } var l = left(o); if (isE(o)) { s.textContent = l ? 'Ответ придёт до ' + dayWord(o.expires_at) + hm(o.expires_at) + ' · осталось ' + hours(l) : 'Проверяю ответ…'; return; } s.textContent = l ? 'Ответ придёт до ' + hm(o.expires_at) + ' · осталось ' + mmss(l) : 'Проверяю ответ…'; }
  /* заказ изменился: обновляем полосу, меню и открытое окно */
  function applyMine(o) {
    clock(o); if (shown && shown.id === o.id) { shown = o; if (statS && !statS.hidden) { drawStatus(); } }
    if (page && info && o.shop === page.id && isV(o)) { info.visit = (o.status === 'new' || o.status === 'accepted') ? o : null; drawVisit(); }
    else if (page && info && o.shop === page.id && isE(o)) { info.event = (o.status === 'new' || o.status === 'accepted') ? o : null; drawEvent(); }
    else if (page && info && o.shop === page.id && isT(o)) { info.booking = (o.status === 'new' || o.status === 'accepted') ? o : null; drawBook(); }
    else if (page && info && o.shop === page.id) { info.active = LIVE[o.status] ? o : null; drawBar(); if (window.APP_MENU && window.APP_MENU.redraw) { window.APP_MENU.redraw(); } }
    if (seen) { seen[o.id] = o.status; } loadMine();
  }
  function refresh() {
    if (!OK) { return; }
    if (shown && statS && !statS.hidden) { SRV.dineMine().then(function (list) { var o = (list || []).filter(function (x) { return shown && x.id === shown.id; })[0]; if (o && (o.status !== shown.status || shown.status === 'new')) { var ch = o.status !== shown.status; clock(o); if (ch) { applyMine(o); } } }).catch(function () {}); }
    else if (page && !own && info && (info.active || (info.booking && info.booking.status === 'new') || (info.event && info.event.status === 'new') || (info.visit && info.visit.status === 'new')) && $('bizView') && !$('bizView').hidden) { var p = page; SRV.dineInfo(p.id).then(function (r) { if (page !== p || !r) { return; } var was = info.active; info = r; if (r.active) { clock(r.active); } drawBook(); drawEvent(); drawVisit(); if ((!r.active && was) || (r.active && (!was || r.active.status !== was.status))) { drawBar(); if (window.APP_MENU && window.APP_MENU.redraw) { window.APP_MENU.redraw(); } } }).catch(function () {}); }
    if (shopP && !shopP.hidden) { loadShop(true); }
  }
  function watch() {
    /* секундный счётчик работает только пока открыто окно заказа или страница заказов */
    if (!tickT) { tickT = window.setInterval(function () { var a = statS && !statS.hidden, b = shopP && !shopP.hidden; if (a) { tickStatus(); } if (b) { tickShop(); } if (!b) { wideOff(); } if (!a && !b) { window.clearInterval(tickT); tickT = null; } }, 1000); }
    if (!pollT) { pollT = window.setInterval(function () { if (document.hidden && !wideOn()) { return; } var need = (statS && !statS.hidden) || (shopP && !shopP.hidden) || (window.APP_ORDERS && window.APP_ORDERS.shown && window.APP_ORDERS.shown()) || (page && !own && info && (info.active || (info.booking && info.booking.status === 'new') || (info.event && info.event.status === 'new'))); if (!need) { window.clearInterval(pollT); pollT = null; return; } refresh(); }, 5000); }
  }

  /* ---------- мои заказы ---------- */
  function fullPage(id, title) { var s = el('section', 'ppl pv dn-page'); s.id = id; s.hidden = true; var h = el('header', 'ppl-head'), b = el('button', 'ppl-back', '‹'); b.type = 'button'; b.setAttribute('aria-label', 'Назад'); b.addEventListener('click', function () { s.hidden = true; }); var t = el('b', 'ppl-title', title); h.appendChild(b); h.appendChild(t); h.appendChild(el('span', 'ppl-gap')); s.appendChild(h); var body = el('div', 'ppl-body'); s.appendChild(body); document.body.appendChild(s); s._title = t; s._body = body; return s; }
  /* «Мои заказы» — один общий раздел в orders.js; отсюда в него идут строки еды, броней, заявок и записей */
  function openMine() { if (window.APP_ORDERS && window.APP_ORDERS.open) { window.APP_ORDERS.open('buy'); return; } toast('Заказы появятся после обновления.'); }
  function loadMine() { if (window.APP_ORDERS && window.APP_ORDERS.redraw) { window.APP_ORDERS.redraw(); } }
  function mineRow(o) {
    clock(o); var r = el('button', 'dn-row st-' + o.status + (LIVE[o.status] ? ' live' : '')); r.type = 'button'; r.setAttribute('data-dine', o.id);
    var ic = el('i', 'dn-row-i', isV(o) ? '🗓' : isE(o) ? '🎉' : isT(o) ? '🪑' : '🍽'); ic.setAttribute('aria-hidden', 'true'); r.appendChild(ic);
    var t = el('span', 'dn-row-t'); t.appendChild(el('b', '', o.shop_name || 'Заведение')); t.appendChild(el('span', '', isV(o) ? ((o.ev && o.ev.title) || 'Запись') + ' · ' + whenText(o) : isE(o) ? evName(o) + ' · ' + whenText(o) + ' · ' + many(o.guests, 'гость', 'гостя', 'гостей') : isT(o) ? 'Столик · ' + whenText(o) + ' · ' + many(o.guests, 'гость', 'гостя', 'гостей') + (o.zone ? ' · ' + o.zone : '') : '№ ' + o.num + ' · ' + o.lines.map(function (l) { return l.title; }).slice(0, 3).join(', ') + (o.lines.length > 3 ? '…' : ''))); t.appendChild(el('span', 'dn-row-w', dayWord(o.created_at) + hm(o.created_at) + (total(o.lines) ? ' · ' + total(o.lines) : ''))); r.appendChild(t);
    r.appendChild(el('em', 'dn-badge', stat(o))); r.addEventListener('click', function () { openStatus(o); });
    return r;
  }
  /* строки для общего списка: at — когда создан, live — ещё в работе, kind — food (еда) или book (бронь, заявка, запись) */
  function mineRows() {
    if (!OK || !SRV.dineMine) { return Promise.resolve([]); }
    return SRV.dineMine().then(function (list) { var any = false, out = (list || []).map(function (o) { var r = mineRow(o); any = any || !!LIVE[o.status]; return { at: o.created_at, live: !!LIVE[o.status], kind: isT(o) || isE(o) || isV(o) ? 'book' : 'food', node: r }; }); if (any) { watch(); } return out; }, function () { return []; });
  }
  /* входящие по моим страницам дела: строка на страницу, с числом новых */
  function LIVE_NEW(o) { return o.status === 'new'; }
  function shopRows() {
    var pgs = window.APP_BIZ && window.APP_BIZ.pages ? window.APP_BIZ.pages().filter(function (p) { return p.id; }) : []; if (!OK) { return Promise.resolve([]); }
    /* свои страницы и страницы, где человек — сотрудник: у тех и других отсюда открывается «Пульт заказов» */
    var staff = SRV.myStaffShops ? SRV.myStaffShops().then(function (l) { return l || []; }, function () { return []; }) : Promise.resolve([]);
    return staff.then(function (st) {
      if (!pgs.length && !st.length) { return []; }
      return (SRV.dineBadge ? SRV.dineBadge().then(function (d) { return (d && d.shops) || []; }, function () { return []; }) : Promise.resolve([])).then(function (sh) {
        var mk = function (p, isStaff, n0) { var n = n0 || 0; sh.forEach(function (s) { if (s.shop === p.id) { n = Number(s.fresh) || 0; } });
          var r = el('button', 'dn-row' + (n ? ' live' : '')); r.type = 'button'; r.setAttribute('data-shop', p.id); var ic = el('i', 'dn-row-i', isStaff ? '🎧' : '🏪'); ic.setAttribute('aria-hidden', 'true'); r.appendChild(ic);
          var t = el('span', 'dn-row-t'); t.appendChild(el('b', '', p.name || 'Страница дела')); t.appendChild(el('span', '', isStaff ? 'Вы сотрудник · Пульт заказов' : 'Пульт заказов: заказы, брони и записи')); r.appendChild(t);
          r.appendChild(el('em', 'dn-badge', n ? many(n, 'новый', 'новых', 'новых') : 'открыть')); r.addEventListener('click', function () { if (window.APP_WEB && window.APP_WEB.on()) { window.APP_WEB.pult(p.id); return; } openShop(p); }); return { fresh: n, node: r }; };
        return pgs.map(function (p) { return mk(p, false); }).concat(st.filter(function (s) { return !pgs.some(function (p) { return p.id === s.id; }); }).map(function (s) { return mk({ id: s.id, name: s.name, kind: s.kind, items: [] }, true, Number(s.fresh) || 0); }));
      });
    });
  }
  var REASONS = ['Не успеем к этому времени', 'Блюдо закончилось', 'Мы закрыты', 'Нет свободных мест'];
  function openShop(p, view) { if (!OK || !p) { return; } if (!shopP) { shopP = fullPage('dnShop', 'Заказы'); } shopState = { shop: p, view: ['set', 'clients', 'hand'].indexOf(view) >= 0 ? view : 'pult', tab: 'new', data: null, decl: null, sched: undefined, sd: null, sec: view === 'clients' ? 'clients' : 'orders', client: null, ids: null }; shopP._body.textContent = ''; shopP._body.appendChild(el('p', 'ppl-wait', 'Загружаю…')); shopP.hidden = false; hideAlert(); loadShop(); watch(); }
  /* короткий двойной сигнал о новом заказе. Звук разрешён после первого касания экрана — на пульте оно всегда было */
  var actx = null;
  function chime() { if (wideOn() && !sndOn()) { return; } rang = Date.now(); try { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) { return; } actx = actx || new AC(); if (actx.state === 'suspended') { actx.resume(); } [[880, 0], [1175, 0.16]].forEach(function (n) { var o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + n[1]; o.type = 'sine'; o.frequency.value = n[0]; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32); o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + 0.34); }); if (navigator.vibrate) { navigator.vibrate([120, 60, 120]); } } catch (e) { /* без звука */ } }
  function loadShop(quiet) { var p = shopState.shop; if (!p) { return; } var gq = SRV.shopGoods ? SRV.shopGoods(p.id).then(function (l) { return l || []; }, function () { return []; }) : Promise.resolve([]); Promise.all([SRV.dineList(p.id), gq]).then(function (rr) { var d = rr[0]; d.goods = rr[1]; (d.goods || []).forEach(function (g) { g.g = true; }); var g0 = shopState.gids, g1 = {}, gf = 0; d.goods.forEach(function (g) { g1[g.id] = 1; if (g0 && !g0[g.id] && g.status === 'new') { gf += 1; } }); shopState.gids = g1; if (gf) { chime(); toast(gf === 1 ? 'Новый заказ товаров' : 'Новых заказов товаров: ' + gf); if (shopState.view === 'pult' && !wideOn()) { shopState.sec = 'orders'; shopState.tab = 'new'; shopState.sig = ''; } } if (shopState.shop !== p) { return; } (d.list || []).forEach(clock); var was = {}; ((shopState.data && shopState.data.list) || []).forEach(function (o) { was[o.id] = o.status; }); (d.list || []).forEach(function (o) { if (o.status === 'cancelled' && was[o.id] && LIVE[was[o.id]]) { toast('Гость отменил № ' + o.num + (o.why ? ': ' + o.why : '')); } }); var ids0 = shopState.ids, ids1 = {}, fresh1 = 0; (d.list || []).forEach(function (o) { ids1[o.id] = 1; if (ids0 && !ids0[o.id] && o.status === 'new') { fresh1 += 1; } }); shopState.ids = ids1; if (fresh1) { chime(); toast(fresh1 === 1 ? 'Новый заказ' : 'Новых заказов: ' + fresh1); if (shopState.view === 'pult' && !wideOn()) { shopState.sec = 'orders'; shopState.tab = 'new'; shopState.sig = ''; } }
    var sig = JSON.stringify((d.list || []).map(function (o) { return [o.id, o.status, o.stars || 0, o.buyer && o.buyer.blocked ? 1 : 0]; })) + d.accept + d.book + d.evt + d.appt + (d.zones || []).join('|') + JSON.stringify((d.goods || []).map(function (g) { return [g.id, g.status]; })); if (quiet && shopState.sig === sig) { return; } shopState.data = d; shopState.sig = sig; drawShop(); syncBtn(d); if (wideOn() && window.APP_WEB.count) { window.APP_WEB.count(); } }, function (e) { if (!quiet) { shopP._body.textContent = ''; shopP._body.appendChild(el('p', 'ppl-wait', err(e))); } }); }
  function act(o, st, why, btn) { if (btn) { btn.disabled = true; } SRV.dineSet(o.id, st, why || '').then(function () { if (SRV.dineNotify) { SRV.dineNotify(o.id); } shopState.decl = null; toast(isV(o) ? { accepted: 'Запись подтверждена', declined: 'Запись отклонена', done: 'Отмечено: услуга оказана', noshow: 'Отмечено: клиент не пришёл' }[st] : isE(o) ? { accepted: 'Заявка принята — гость увидит ваш ответ', declined: 'Заявка отклонена', done: 'Отмечено: состоялось', noshow: 'Отмечено: не состоялось' }[st] : isT(o) ? { accepted: 'Бронь подтверждена', declined: 'Бронь отклонена', done: 'Отмечено: гости пришли', noshow: 'Отмечено: гости не пришли' }[st] : { accepted: 'Заказ принят', declined: 'Заказ отклонён', ready: 'Гость узнает, что заказ готов', done: 'Заказ выдан', noshow: 'Отмечено: гость не пришёл' }[st]); if (st === 'accepted') { shopState.tab = 'work'; } shopState.moved = o.id; if (shopState.reply) { delete shopState.reply[o.id]; } loadShop(); }, function (e) { if (btn) { btn.disabled = false; } toast(err(e)); loadShop(); }); }
  /* причины отмены для гостя: код для сервера, кнопка, слова для заведения (файл 70) */
  var WHY = [['plans', 'Изменились планы', 'изменились планы'], ['late', 'Не успеваю', 'не успеваю ко времени'], ['sick', 'Плохо себя чувствую', 'плохо себя чувствую'], ['guests', 'Изменилось число гостей', 'изменилось число гостей'], ['place', 'Выбрали другое место', 'выбрали другое место'], ['mistake', 'Ошибся при оформлении', 'ошибся при оформлении'], ['other', 'Личные обстоятельства', 'личные обстоятельства']];
  /* какие отмены хозяин уже видел: по ним — красная цифра на вкладке «История» */
  function seenKey() { return 'dine.seenx.' + (shopState.shop ? shopState.shop.id : ''); }
  function seenGet() { try { return JSON.parse(window.localStorage.getItem(seenKey()) || '[]') || []; } catch (e) { return []; } }
  function seenAdd(ids) { try { var a = seenGet().concat(ids).filter(function (v, i, s) { return s.indexOf(v) === i; }).slice(-300); window.localStorage.setItem(seenKey(), JSON.stringify(a)); } catch (e) { /* без памяти цифра просто останется */ } }
  function gapText(o) { if (!o.want_at || !o.status_at) { return ''; } var m = Math.round((new Date(o.want_at).getTime() - new Date(o.status_at).getTime()) / 60000); if (m <= 0) { return 'уже после назначенного времени'; } return 'за ' + (m >= 1440 ? many(Math.round(m / 1440), 'день', 'дня', 'дней') : m >= 60 ? many(Math.round(m / 60), 'час', 'часа', 'часов') : many(m, 'минуту', 'минуты', 'минут')) + ' до времени'; }
  /* ---------- заказ товаров из корзины на пульте (файл 84) ---------- */
  var ASK = { sale: 'скидка', ship: 'доставка', fit: 'примерка', stock: 'наличие' }, GSAY = { ok: '✅ Заказ подтверждён', no: '❌ Нет в наличии', done: '🎉 Заказ выполнен' }, GST = { 'new': 'Новый', offer: 'Ждём решения покупателя', ok: 'Подтверждён', no: 'Нет в наличии', done: 'Выполнен', cancel: 'Отменён покупателем' };
  function gMoney(n, cu) { return String(Math.round(n * 100) / 100).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + (cu || ''); }
  function gSum(items) { var by = {}, n = 0; (items || []).forEach(function (x) { n += x.q || 1; if (typeof x.price === 'number') { by[x.cur] = (by[x.cur] || 0) + x.price * (x.q || 1); } }); return { n: n, text: Object.keys(by).map(function (k) { return gMoney(by[k], k); }).join(' + ') || 'цена по договорённости' }; }
  function gAct(o, st, btn) {
    if (btn) { btn.disabled = true; }
    SRV.orderSet(o.id, st, null).then(function () { return SRV.sendMessage(o.chat_id, GSAY[st] + '\n‹oreply:' + o.id + '.' + st + '›').catch(function () { return null; }); })
      .then(function () { toast({ ok: 'Заказ подтверждён', no: 'Отмечено: нет в наличии', done: 'Заказ выполнен' }[st]); shopState.moved = 'g' + o.id; shopState.sig = ''; loadShop(true); if (window.APP_ORDERS && window.APP_ORDERS.refresh) { window.APP_ORDERS.refresh(o.id); } },
        function (e) { if (btn) { btn.disabled = false; } toast(/нельзя/.test(String(e && e.message)) ? 'Заказ уже изменился. Обновляем.' : 'Не получилось. Проверьте связь.'); shopState.sig = ''; loadShop(true); });
  }
  function goodsCard(o) {
    var c = el('div', 'dn-card goods st-g' + o.status); c.setAttribute('data-id', 'g' + o.id); c.setAttribute('data-goods', o.id);
    var h = el('div', 'dn-card-h'); h.appendChild(el('b', '', 'Товары')); h.appendChild(el('span', '', 'заказ из корзины')); if (o.status !== 'new') { h.appendChild(el('em', 'dn-badge', GST[o.status] || '')); } c.appendChild(h);
    c.appendChild(el('p', 'dn-when', 'Заказан ' + dayWord(o.created_at) + hm(o.created_at)));
    var p = o.person || { id: o.buyer, name: 'Покупатель' }, by = el('div', 'dn-by plain'); by.appendChild(el('b', '', p.name || 'Покупатель')); by.appendChild(el('span', '', p.handle ? '@' + p.handle : '')); c.appendChild(by);
    /* товаров может быть много: сверху — сколько и на какую сумму, ниже первые три, остальные — по касанию */
    var items = o.items || [], s = gSum(items), open = !!(shopState.gopen && shopState.gopen[o.id]);
    var tot = el('p', 'dn-gsum'); tot.appendChild(el('b', '', many(s.n, 'товар', 'товара', 'товаров'))); tot.appendChild(el('span', '', s.text)); c.appendChild(tot);
    var ul = el('div', 'dn-lines');
    (open ? items : items.slice(0, 3)).forEach(function (x, i) { var r = el('div', 'dn-line'); r.appendChild(el('i', 'dn-gn', String(i + 1))); var nm = el('span', '', x.t || 'Товар'); if (x.note) { nm.appendChild(el('small', '', x.note)); } r.appendChild(nm); r.appendChild(el('b', '', '× ' + (x.q || 1))); r.appendChild(el('em', '', typeof x.price === 'number' ? gMoney(x.price * (x.q || 1), x.cur) : '')); ul.appendChild(r); });
    c.appendChild(ul);
    if (items.length > 3) { var more = el('button', 'dn-link', open ? 'Свернуть' : 'Показать все · ещё ' + (items.length - 3)); more.type = 'button'; more.setAttribute('data-more', '1'); more.addEventListener('click', function () { shopState.gopen = shopState.gopen || {}; shopState.gopen[o.id] = !open; drawShop(); }); c.appendChild(more); }
    if ((o.asks || []).length) { c.appendChild(el('p', 'dn-note', 'Спрашивает: ' + o.asks.map(function (k) { return ASK[k] || k; }).join(', ') + '. Ответить можно в чате.')); }
    if (o.by_name && o.status !== 'new') { c.appendChild(el('p', 'dn-byline', 'Ответил: ' + o.by_name)); }
    var acts = el('div', 'dn-acts');
    if (o.status === 'new') {
      var yes = el('button', 'pf-main', 'Подтвердить'); yes.type = 'button'; yes.addEventListener('click', function () { gAct(o, 'ok', yes); }); acts.appendChild(yes);
      var no = el('button', 'pf-ghost', 'Нет в наличии'); no.type = 'button'; no.addEventListener('click', function () { if (no.getAttribute('data-sure') !== '1') { no.setAttribute('data-sure', '1'); no.textContent = 'Точно нет? Нажмите ещё раз'; return; } gAct(o, 'no', no); }); acts.appendChild(no);
    } else if (o.status === 'ok') { var dn = el('button', 'pf-main', 'Выдан'); dn.type = 'button'; dn.addEventListener('click', function () { gAct(o, 'done', dn); }); acts.appendChild(dn); }
    var sp = shopState.shop;
    if (window.APP_CHAT && window.APP_CHAT.openTeam && window.APP_BIZ && window.APP_BIZ.has && window.APP_BIZ.has(sp, 'chat')) { var ch = el('button', 'pf-ghost', 'Чат с покупателем'); ch.type = 'button'; ch.setAttribute('data-chat', '1'); ch.addEventListener('click', function () { if (shopP) { shopP.hidden = true; } if (window.APP_BIZ.hide) { window.APP_BIZ.hide(); } window.APP_CHAT.openTeam(o.chat_id, p, sp); }); acts.appendChild(ch); }
    if (acts.firstChild) { c.appendChild(acts); }
    return c;
  }
  function card(o) {
    var T = isT(o), E = isE(o), V = isV(o), c = el('div', 'dn-card st-' + o.status + (T ? ' table' : '') + (E ? ' event' : '') + (V ? ' appt' : '') + (T && o.status === 'accepted' && new Date(o.want_at).getTime() - now() > 12 * 36e5 ? ' far' : '')); c.setAttribute('data-id', o.id);
    var h = el('div', 'dn-card-h'); h.appendChild(el('b', '', '№ ' + o.num)); h.appendChild(el('span', '', kindText(o).replace('Заберу сам', 'Заберёт сам'))); var tm = el('em', 'dn-timer'); tm.setAttribute('data-exp', o.expires_at); if (o.status === 'new') { h.appendChild(tm); if (wideOn()) { var tb = el('span', 'dn-tbar'); tb.setAttribute('data-exp', o.expires_at); tb.setAttribute('data-from', o.created_at); tb.appendChild(el('i')); c.appendChild(tb); } } else if (wideOn() && LIVE[o.status]) { var ag = el('em', 'dn-age'), due = o.want_at && o.status === 'accepted'; ag.setAttribute('data-k', T ? 'visit' : due ? 'due' : o.status === 'ready' ? 'ready' : 'run'); ag.setAttribute('data-at', due ? o.want_at : (o.status_at || o.created_at)); h.appendChild(ag); } else if (!LIVE[o.status]) { h.appendChild(el('em', 'dn-badge', stat(o).replace('Отменён вами', 'Отменён гостем').replace('Отменена вами', 'Отменена гостем').replace('Заведение не ответило', 'Вы не ответили'))); } c.appendChild(h);
    if (V) { var pl = el('p', 'dn-zone-line'); pl.appendChild(el('i', 'dn-zone', o.ev && o.ev.outside ? 'Выезд: ' + (o.ev.addr || '') : 'Клиент придёт сам')); if (o.ev && Number(o.ev.price)) { pl.appendChild(el('i', 'dn-zone gold', 'от ' + num(Number(o.ev.price)) + ' ' + cur(o.ev.cur))); } }
    else if (E) { pl = el('p', 'dn-zone-line'); pl.appendChild(el('i', 'dn-zone', o.ev && o.ev.outside ? 'Выезд: ' + (o.ev.addr || '') : 'В заведении')); if (o.ev && o.ev.budget) { pl.appendChild(document.createTextNode(' ')); pl.appendChild(el('i', 'dn-zone gold', 'до ' + num(o.ev.budget) + ' ' + cur(o.ev.cur) + ' на гостя')); } }
    c.appendChild(el('p', 'dn-when' + (T ? ' big' : ''), T ? 'На ' + whenText(o) : (o.want_at ? 'Нужен ' + whenText(o) + ' · ' : wideOn() ? '' : 'Нужен как можно скорее · ') + (wideOn() && !o.want_at ? 'Заказан в ' : 'заказан в ') + dayWord(o.created_at) + hm(o.created_at)));
    var by = el('button', 'dn-by'); by.type = 'button'; by.appendChild(el('b', '', o.buyer.name)); var bd = Number(o.buyer.done), bn = Number(o.buyer.noshow); var bc = Number(o.buyer.cancel) || 0; by.appendChild(el('span', bn || bc >= 3 ? 'warn' : '', bd || bn || bc ? 'выполнено: ' + bd + (bc ? ' · отмен: ' + bc : '') + (bn ? ' · не пришёл: ' + bn : '') : wideOn() ? (V ? 'первая запись' : 'первый заказ') : 'первый заказ в приложении')); if (o.buyer.blocked) { by.appendChild(el('i', 'dn-blk', 'не принимаем')); } if (o.buyer.by && !LIVE_NEW(o)) { by.appendChild(el('small', 'dn-byname', 'Ответил: ' + o.buyer.by)); }
    by.addEventListener('click', function () { if (window.APP_ME && window.APP_ME.show && o.buyer.handle) { shopP.hidden = true; if (window.APP_BIZ) { window.APP_BIZ.hide(); } window.APP_ME.show({ id: o.buyer.id, name: o.buyer.name, handle: o.buyer.handle }); } }); c.appendChild(by);
    var box = el('div', 'dn-lines flat'); box.hidden = T; o.lines.forEach(function (l) { var r = el('div', 'dn-line'); r.appendChild(el('span', 'dn-q', l.qty + ' ×')); var t = el('span', 'dn-lt'); t.appendChild(el('b', '', l.title)); if (l.portion) { t.appendChild(el('span', '', l.portion)); } r.appendChild(t); if (l.price) { r.appendChild(el('strong', '', num(l.price * l.qty) + ' ' + cur(l.cur))); } box.appendChild(r); }); c.appendChild(box);
    var tt = el('div', 'dn-total'); tt.hidden = T; tt.appendChild(el('span', '', 'Итого')); tt.appendChild(el('strong', '', total(o.lines) || '—')); c.appendChild(tt);
    if (o.zone) { var zl = el('p', 'dn-zone-line'); zl.appendChild(el('i', 'dn-zone', o.zone)); c.appendChild(zl); }
    if ((E || V) && pl) { c.appendChild(pl); } if ((E || V) && o.why && o.status !== 'declined') { c.appendChild(el('p', 'dn-note', 'Ваш ответ: ' + o.why)); }
    if (DL && o.deliv) { c.appendChild(DL.where(o, true)); }
    var sn = splitNote(o.note); if (sn.t) { h.insertBefore(el('i', 'dn-tno', 'Стол ' + sn.t), h.children[1]); } if (sn.text) { c.appendChild(el('p', 'dn-note', '«' + sn.text + '»')); }
    if (o.stars) { var rb = el('div', 'od-rate dn-rate'); rb.appendChild(el('b', '', 'Оценка гостя')); rb.appendChild(starsRow(o.stars)); if (o.rate_note) { rb.appendChild(el('span', 'od-rate-note', o.rate_note)); } c.appendChild(rb); }
    if (o.status === 'declined' && o.why) { c.appendChild(el('p', 'dn-note', 'Причина отказа: ' + o.why)); }
    if (o.status === 'cancelled') { var g0 = gapText(o); c.appendChild(el('p', 'dn-note dn-cx', (o.why ? 'Гость отменил и извинился: ' + o.why : 'Гость отменил, причину не указал') + (g0 ? ' · ' + g0 : '') + '.')); }
    if (!LIVE[o.status] && SRV.dineBlockSet && !staffHere() && o.buyer.blocked !== undefined && (o.buyer.blocked || o.status === 'cancelled' || o.status === 'noshow')) {
      var bb = el('button', 'dn-link' + (o.buyer.blocked ? '' : ' red'), o.buyer.blocked ? 'Снова принимать заказы от этого клиента' : 'Не принимать заказы от этого клиента'); bb.type = 'button'; bb.className += ' dn-blkbtn';
      bb.addEventListener('click', function () { if (!o.buyer.blocked && !bb.getAttribute('data-sure')) { bb.setAttribute('data-sure', '1'); bb.textContent = 'Точно не принимать? Он получит вежливый отказ'; return; } bb.disabled = true; SRV.dineBlockSet(shopState.shop.id, o.buyer.id, !o.buyer.blocked).then(function (v) { toast(v ? 'Заказы и брони от ' + o.buyer.name + ' больше не принимаются' : 'Снова принимаете заказы от ' + o.buyer.name); shopState.sig = ''; loadShop(); }, function (e) { bb.disabled = false; toast(err(e)); }); });
      c.appendChild(bb);
    }
    var bs = el('div', 'dn-acts');
    var mk = function (text, cls, fn) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', function () { fn(b); }); bs.appendChild(b); return b; };
    if (shopState.decl === o.id) {
      c.appendChild(el('p', 'mf-l', 'Почему не можете принять? ' + (V ? 'Клиент' : 'Гость') + ' увидит причину.')); var rs = el('div', 'mf-chips');
      (V ? ['Это время занято', 'Не оказываем эту услугу', 'В этот день не работаем', 'Не выезжаем по этому адресу'] : isE(o) ? ['Эта дата занята', 'Не подходит число гостей', 'Не проводим такие мероприятия', 'В этот день закрыты'] : isT(o) ? ['Нет свободных мест', 'В это время закрыты', 'Зал занят под мероприятие'] : REASONS).forEach(function (r) { var b = el('button', 'mf-chip', r); b.type = 'button'; b.addEventListener('click', function () { act(o, 'declined', r, b); }); rs.appendChild(b); }); c.appendChild(rs);
      mk('Не отклонять', 'pf-ghost', function () { shopState.decl = null; drawShop(); });
    } else if (V && o.status === 'new') {
      var rv = el('textarea'); rv.className = 'dn-reply'; rv.maxLength = 200; rv.rows = 2; rv.placeholder = 'Ответ клиенту — по желанию: «приходите к 15:10», «возьмите документы»'; rv.setAttribute('aria-label', 'Ответ клиенту'); draft(rv, o); c.appendChild(rv);
      mk('Подтвердить', 'pf-main dn-yes', function (b) { act(o, 'accepted', rv.value, b); }); mk('Отклонить', 'pf-ghost dn-no', function () { shopState.decl = o.id; drawShop(); }); }
    else if (V && o.status === 'accepted') { mk('Услуга оказана', 'pf-main dn-yes', function (b) { act(o, 'done', '', b); }); mk('Не пришёл', 'pf-ghost dn-no', function (b) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = 'Точно не пришёл?'; return; } act(o, 'noshow', '', b); }); var cv2 = el('button', 'dn-link', 'Отменить запись'); cv2.type = 'button'; cv2.addEventListener('click', function () { shopState.decl = o.id; drawShop(); }); bs.appendChild(cv2); }
    else if (E && o.status === 'new') {
      var ri = el('textarea'); ri.className = 'dn-reply'; ri.maxLength = 200; ri.rows = 2; ri.placeholder = 'Ответ гостю — по желанию: цена на гостя, условия, предоплата'; ri.setAttribute('aria-label', 'Ответ гостю'); draft(ri, o); c.appendChild(ri);
      mk('Принять заявку', 'pf-main dn-yes', function (b) { act(o, 'accepted', ri.value, b); }); mk('Отклонить', 'pf-ghost dn-no', function () { shopState.decl = o.id; drawShop(); }); }
    else if (E && o.status === 'accepted') { mk('Состоялось', 'pf-main dn-yes', function (b) { act(o, 'done', '', b); }); mk('Не состоялось', 'pf-ghost dn-no', function (b) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = 'Точно не состоялось?'; return; } act(o, 'noshow', '', b); }); var ce = el('button', 'dn-link', 'Отказаться от заявки'); ce.type = 'button'; ce.addEventListener('click', function () { shopState.decl = o.id; drawShop(); }); bs.appendChild(ce); }
    else if (T && o.status === 'new') { mk('Подтвердить', 'pf-main dn-yes', function (b) { act(o, 'accepted', '', b); }); mk('Отклонить', 'pf-ghost dn-no', function () { shopState.decl = o.id; drawShop(); }); }
    else if (T && o.status === 'accepted') { mk('Гости пришли', 'pf-main dn-yes', function (b) { act(o, 'done', '', b); }); mk('Не пришли', 'pf-ghost dn-no', function (b) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = 'Точно не пришли?'; return; } act(o, 'noshow', '', b); }); var cb = el('button', 'dn-link', 'Отменить бронь'); cb.type = 'button'; cb.addEventListener('click', function () { shopState.decl = o.id; drawShop(); }); bs.appendChild(cb); }
    else if (o.status === 'new') { mk('Принять', 'pf-main dn-yes', function (b) { act(o, 'accepted', '', b); }); mk('Отклонить', 'pf-ghost dn-no', function () { shopState.decl = o.id; drawShop(); }); }
    else if (o.status === 'accepted') { mk(o.kind === 'delivery' ? 'Передал курьеру' : 'Заказ готов', 'pf-main dn-yes', function (b) { act(o, 'ready', '', b); }); mk('Отменить', 'pf-ghost dn-no', function () { shopState.decl = o.id; drawShop(); }); }
    else if (o.status === 'ready') { var DV = o.kind === 'delivery'; mk(DV ? 'Доставлен' : 'Выдан', 'pf-main dn-yes', function (b) { act(o, 'done', '', b); }); mk(DV ? 'Не застали' : (wideOn() ? 'Не пришёл' : 'Гость не пришёл'), 'pf-ghost dn-no', function (b) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = DV ? 'Точно не застали?' : 'Точно не пришёл?'; return; } act(o, 'noshow', '', b); }); }
    if (bs.children.length) { c.appendChild(bs); }
    return c;
  }
  /* набранный ответ гостю живёт, пока заказ не закрыт: новый заказ рядом его не стирает */
  function draft(t, o) { var m = shopState.reply = shopState.reply || {}; t.value = m[o.id] || ''; t.setAttribute('data-draft', o.id); t.addEventListener('input', function () { m[o.id] = t.value; }); }
  function drawShop() {
    var k = {}, a = document.activeElement, in0 = a && shopP.contains(a) && /^(TEXTAREA|INPUT)$/.test(a.tagName) ? a : null, f = in0 && (in0.id || in0.getAttribute('data-draft')) ? { id: in0.id, d: in0.getAttribute('data-draft'), v: in0.value, s: null, e: null } : null;
    if (f) { try { f.s = in0.selectionStart; f.e = in0.selectionEnd; } catch (e) { /* у даты нет выделения */ } }
    Array.prototype.forEach.call(shopP.querySelectorAll('[data-sc]'), function (n) { k[n.getAttribute('data-sc')] = n.scrollTop; });
    paintShop();
    Array.prototype.forEach.call(shopP.querySelectorAll('[data-sc]'), function (n) { n.scrollTop = k[n.getAttribute('data-sc')] || 0; });
    if (f) { var n = f.d ? shopP.querySelector('[data-draft="' + f.d + '"]') : $(f.id); if (n && shopP.contains(n)) { if (!f.d) { n.value = f.v; } n.focus({ preventScroll: true }); try { if (f.s !== null) { n.setSelectionRange(f.s, f.e); } } catch (e2) { /* не страшно */ } } }
    if (shopState.moved && wideOn()) { var mv = shopP.querySelector('.dn-card[data-id="' + shopState.moved + '"]'); if (mv) { mv.classList.add('flash'); mv.scrollIntoView({ block: 'nearest' }); } } shopState.moved = null;
    tickShop();
  }
  function paintShop() {
    var d = shopState.data, b = shopP._body, y = b.scrollTop, wide = wideOn(); shopP.classList.toggle('dn-wide', wide); if (!wide && shopState.sec === 'past') { shopState.sec = 'orders'; shopState.tab = 'past'; } if (!d) { return; } b.textContent = ''; var setView = shopState.view === 'set'; shopP._title.textContent = setView ? 'Приём заказов' : 'Пульт заказов';
    var inWin = !!(shopP.closest && shopP.closest('#webSet'));   /* внутри окна настроек: ссылка и передача страницы там отдельными строками */
    var setBox = el('div', 'dn-setbox'); setBox.id = 'dnSetBox';
    var sw = el('button', 'pv-row dn-accept' + (d.accept ? ' on' : '')); sw.type = 'button'; sw.id = 'dnAccept'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', d.accept ? 'true' : 'false');
    var st = el('span', 'pv-txt'); st.appendChild(el('b', '', d.accept ? 'Принимаем заказы по меню' : 'Заказы по меню выключены')); st.appendChild(el('span', '', d.accept ? 'Гости видят «+» в меню. Выключайте, когда закрыты или не успеваете.' : 'Гости видят меню, но заказать не могут. Включите, когда готовы отвечать за 10 минут.')); sw.appendChild(st); sw.appendChild(el('i', 'pv-sw'));
    sw.addEventListener('click', function () { sw.disabled = true; SRV.dineAccept(shopState.shop.id, !d.accept).then(function () { toast(d.accept ? 'Приём заказов выключен' : 'Приём заказов включён'); loadShop(); }, function (e) { sw.disabled = false; toast(err(e)); if (wideOn() && /блюда/.test(err(e)) && window.APP_WEB.settings) { window.APP_WEB.settings(shopState.shop.id, 'menu'); } }); });   /* на ноутбуке сразу открываем меню, которое нужно заполнить */
    var sb = el('button', 'pv-row dn-accept' + (d.book ? ' on' : '')); sb.type = 'button'; sb.id = 'dnBookSw'; sb.setAttribute('role', 'switch'); sb.setAttribute('aria-checked', d.book ? 'true' : 'false');
    var sbt = el('span', 'pv-txt'); sbt.appendChild(el('b', '', d.book ? 'Принимаем бронь столиков' : 'Бронь столиков выключена')); sbt.appendChild(el('span', '', d.book ? 'Гости видят кнопку «Забронировать столик» на вашей странице.' : 'Включите — и гости смогут бронировать столик на день и время.')); sb.appendChild(sbt); sb.appendChild(el('i', 'pv-sw'));
    sb.addEventListener('click', function () { sb.disabled = true; SRV.dineBookAccept(shopState.shop.id, !d.book).then(function () { toast(d.book ? 'Бронь столиков выключена' : 'Бронь столиков включена'); loadShop(); }, function (e) { sb.disabled = false; toast(e && e.noFn ? 'Бронь появится после обновления базы.' : err(e)); }); });
    var se = el('button', 'pv-row dn-accept' + (d.evt ? ' on' : '')); se.type = 'button'; se.id = 'dnEvtSw'; se.setAttribute('role', 'switch'); se.setAttribute('aria-checked', d.evt ? 'true' : 'false');
    var set0 = el('span', 'pv-txt'); set0.appendChild(el('b', '', d.evt ? 'Принимаем заявки на мероприятия' : 'Заявки на мероприятия выключены')); set0.appendChild(el('span', '', d.evt ? 'Гости видят кнопку «Заявка на мероприятие». На ответ — сутки.' : 'Свадьбы, юбилеи, поминки, выездные банкеты: включите — и гости смогут отправлять заявки.')); se.appendChild(set0); se.appendChild(el('i', 'pv-sw'));
    se.addEventListener('click', function () { se.disabled = true; SRV.dineEvtAccept(shopState.shop.id, !d.evt).then(function () { toast(d.evt ? 'Заявки на мероприятия выключены' : 'Заявки на мероприятия включены'); loadShop(); }, function (e) { se.disabled = false; toast(e && e.noFn ? 'Заявки появятся после обновления базы.' : err(e)); }); });
    var sa = el('button', 'pv-row dn-accept' + (d.appt ? ' on' : '')); sa.type = 'button'; sa.id = 'dnApptSw'; sa.setAttribute('role', 'switch'); sa.setAttribute('aria-checked', d.appt ? 'true' : 'false');
    var sat = el('span', 'pv-txt'); sat.appendChild(el('b', '', d.appt ? 'Принимаем записи' : 'Запись выключена')); sat.appendChild(el('span', '', d.appt ? 'Клиенты видят кнопку «Записаться» и выбирают услугу из вашего прайса. На ответ — час.' : 'Включите — и клиенты смогут записываться на день и время прямо со страницы.')); sa.appendChild(sat); sa.appendChild(el('i', 'pv-sw'));
    sa.addEventListener('click', function () { sa.disabled = true; SRV.dineApptAccept(shopState.shop.id, !d.appt).then(function () { toast(d.appt ? 'Запись выключена' : 'Запись включена'); loadShop(); }, function (e) { sa.disabled = false; toast(e && e.noFn ? 'Запись появится после обновления базы.' : err(e)); }); });
    /* заведениям с едой — заказы, бронь и мероприятия; остальным — запись на услугу */
    var isFoodPg = (page && shopState.shop.id === page.id ? food : false) || d.accept || d.book || d.evt, showAppt = SRV.dineApptAccept && d.appt !== undefined && (!isFoodPg || d.appt);
    var schedBox = null; if (showAppt && d.appt && SRV.dineSchedSet) { schedBox = drawSched(); }
    var wrap = el('div', 'pv-card'); if (isFoodPg || !showAppt) { wrap.appendChild(sw); if (SRV.dineBookAccept && d.book !== undefined) { wrap.appendChild(sb); } if (SRV.dineEvtAccept && d.evt !== undefined) { wrap.appendChild(se); } } if (showAppt) { wrap.appendChild(sa); } setBox.appendChild(wrap);
    if (schedBox) { setBox.appendChild(schedBox); }
    if (d.book && d.zones && SRV.dineZones) {
      var zb = el('div', 'dn-zbox'); zb.id = 'dnZoneBox'; zb.appendChild(el('b', '', 'Зоны зала')); zb.appendChild(el('span', '', d.zones.length ? 'Гость выбирает зону при брони. Коснитесь зоны, чтобы убрать.' : 'Есть терраса, кабинки или зона для курящих? Добавьте — гость выберет зону при брони.'));
      var setZ = function (list) { SRV.dineZones(shopState.shop.id, list).then(function () { loadShop(); }, function (e) { toast(err(e)); }); };
      var cur0 = el('div', 'mf-chips'); d.zones.forEach(function (z) { var x = el('button', 'mf-chip on', z + '  ×'); x.type = 'button'; x.setAttribute('aria-label', 'Убрать зону: ' + z); x.addEventListener('click', function () { setZ(d.zones.filter(function (q) { return q !== z; })); }); cur0.appendChild(x); }); if (d.zones.length) { zb.appendChild(cur0); }
      if (d.zones.length < 8) {
        var add0 = el('div', 'mf-chips'); ZONES.filter(function (z) { return d.zones.map(function (q) { return q.toLowerCase(); }).indexOf(z.toLowerCase()) < 0; }).forEach(function (z) { var x = el('button', 'mf-chip', '+ ' + z); x.type = 'button'; x.addEventListener('click', function () { setZ(d.zones.concat([z])); }); add0.appendChild(x); }); zb.appendChild(add0);
        var zrow = el('div', 'dn-zadd'), zi = el('input'); zi.type = 'text'; zi.id = 'dnZoneIn'; zi.maxLength = 30; zi.placeholder = 'Своя зона: «Второй этаж»'; zi.setAttribute('aria-label', 'Название зоны'); var zok = el('button', 'me-ok', 'Добавить'); zok.type = 'button'; zok.id = 'dnZoneAdd';
        var addZ = function () { var v = zi.value.replace(/\s+/g, ' ').trim(); if (v) { setZ(d.zones.concat([v])); } }; zok.addEventListener('click', addZ); zi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { addZ(); } }); zrow.appendChild(zi); zrow.appendChild(zok); zb.appendChild(zrow);
      }
      setBox.appendChild(zb);
    }
    var L = d.list || [], groups = { 'new': L.filter(function (o) { return o.status === 'new'; }).reverse(), work: L.filter(function (o) { return o.status === 'accepted' || o.status === 'ready'; }).reverse(), past: L.filter(function (o) { return !LIVE[o.status]; }) };
    /* заказы товаров из корзины — в тех же вкладках */
    var G = d.goods || []; groups['new'] = groups['new'].concat(G.filter(function (g) { return g.status === 'new'; }).reverse()); groups.work = groups.work.concat(G.filter(function (g) { return g.status === 'ok' || g.status === 'offer'; }).reverse()); groups.past = groups.past.concat(G.filter(function (g) { return g.status === 'no' || g.status === 'done' || g.status === 'cancel'; })).sort(function (x, y) { return (y.status_at || y.updated_at || y.created_at || '') > (x.status_at || x.updated_at || x.created_at || '') ? 1 : -1; });
    if (shopState.tab === 'new' && !groups['new'].length && groups.work.length && !shopState.touched) { shopState.tab = 'work'; }
    var seen0 = seenGet(), unseen = groups.past.filter(function (o) { return o.status === 'cancelled' && seen0.indexOf(o.id) < 0; }); if (shopState.tab === 'past' && unseen.length) { seenAdd(unseen.map(function (o) { return o.id; })); }
    /* кабинет: три раздела. Настройки приёма стоят под заказами; пока ничего не включено — сверху, чтобы с них начать */
    var anyOn = !!(d.accept || d.book || d.evt || d.appt), sec = shopState.sec || 'orders', nav = el('div', 'dn-nav'); nav.id = 'dnNav';
    [['orders', isFoodPg ? 'Заказы' : 'Записи', groups['new'].length], ['cal', 'Календарь', 0], ['clients', 'Клиенты', 0]].forEach(function (s) {
      var nb = el('button', 'dn-navb' + (sec === s[0] ? ' on' : '')); nb.type = 'button'; nb.setAttribute('data-sec', s[0]); nb.setAttribute('aria-pressed', sec === s[0] ? 'true' : 'false'); nb.appendChild(document.createTextNode(s[1])); if (s[2] && sec !== s[0]) { nb.appendChild(el('i', 'hot', String(s[2]))); }
      nb.addEventListener('click', function () { shopState.sec = s[0]; b.scrollTop = 0; drawShop(); }); nav.appendChild(nb); });
    /* настройки приёма — отдельный экран под шестерёнкой: что принимаем, расписание, зоны, ссылка, передача страницы */
    if (shopState.view === 'hand') {
      var hb1 = SRV.shopHandoverState && !staffHere() ? drawHand(isFoodPg) : null; b.appendChild(hb1 || el('p', 'ppl-wait', shopState.hand === false || !SRV.shopHandoverState ? 'Передача страницы сейчас недоступна. Проверьте связь и откройте снова.' : 'Загружаю…')); b.scrollTop = y; return;
    }
    if (setView) {
      b.appendChild(el('p', 'dn-setlead', 'Что принимает страница и как. Заказы и брони приходят в «Пульт заказов».'));
      b.appendChild(setBox);
      /* в окне настроек: часы работы рядом с приёмом заказов, хотя хранятся они на странице */
      if (inWin && window.APP_BIZ && window.APP_BIZ.top) {
        var bp = window.APP_BIZ.pages().filter(function (x) { return x.id === shopState.shop.id; })[0];
        if (bp) { var hr = el('button', 'dn-tool'); hr.type = 'button'; hr.id = 'dnHoursGo'; hr.appendChild(el('i', '', '🕘')); var hrt = el('span'); hrt.appendChild(el('b', '', 'Часы работы')); hrt.appendChild(el('small', '', bp.hours ? bp.hours.charAt(0).toUpperCase() + bp.hours.slice(1) : 'Не указаны: клиенты не знают, когда вы открыты')); hr.appendChild(hrt); hr.appendChild(el('em', '', bp.hours ? 'Изменить' : 'Указать')); hr.addEventListener('click', function () { window.APP_WEBSET.part('about'); }); b.appendChild(hr); }
      }
      if (anyOn && !inWin) { var lk = el('button', 'dn-tool'); lk.type = 'button'; lk.id = 'dnLinkBtn'; lk.appendChild(el('i', '', '🔗')); var lkt = el('span'); lkt.appendChild(el('b', '', 'Ссылка и QR для Instagram')); lkt.appendChild(el('small', '', isFoodPg ? 'Гости бронируют и смотрят меню без звонка' : 'Клиенты записываются сами, без звонка')); lk.appendChild(lkt); lk.appendChild(el('em', '', '›')); lk.addEventListener('click', function () { qrShow(shopState.shop, 'link', isFoodPg); }); b.appendChild(lk); }
      if (!inWin && SRV.shopHandoverState && !staffHere()) { var hb = drawHand(isFoodPg); if (hb) { b.appendChild(hb); } }
      b.scrollTop = y; return;
    }
    if (wide) { paintWide(b, d, groups, wrap, anyOn, isFoodPg); return; }
    if (shopState.view !== 'clients') { b.appendChild(nav); }
    if (sec === 'cal') { b.appendChild(drawCal(L, isFoodPg)); b.scrollTop = y; return; }
    if (sec === 'clients') { b.appendChild(drawClients()); b.scrollTop = y; return; }
    /* пульт — только работа. Пока приём выключен, одна понятная кнопка ведёт в настройки */
    if (!anyOn) { var off = el('div', 'dn-offcard'); off.id = 'dnOff'; off.appendChild(el('b', '', 'Приём пока выключен')); off.appendChild(el('span', '', 'Включите заказы, бронь или запись — и они начнут приходить сюда.')); var ob2 = el('button', 'pf-main', 'Включить приём'); ob2.type = 'button'; ob2.id = 'dnOffGo'; ob2.addEventListener('click', function () { openShop(shopState.shop, 'set'); }); off.appendChild(ob2); b.appendChild(off); if (!groups['new'].length && !groups.work.length && !groups.past.length) { b.scrollTop = y; return; } }
    var tabs = el('div', 'dn-tabs'); [['new', 'Новые'], ['work', 'В работе'], ['past', 'История']].forEach(function (t) { var n = groups[t[0]].length, x = el('button', 'dn-tab' + (shopState.tab === t[0] ? ' on' : '')); x.type = 'button'; x.setAttribute('data-tab', t[0]); x.appendChild(document.createTextNode(t[1])); if (n && t[0] !== 'past') { x.appendChild(el('i', t[0] === 'new' ? 'hot' : '', String(n))); } if (t[0] === 'past' && unseen.length && shopState.tab !== 'past') { var ub = el('i', 'hot', String(unseen.length)); ub.id = 'dnPastN'; x.appendChild(ub); } x.addEventListener('click', function () { shopState.tab = t[0]; shopState.touched = true; shopState.decl = null; drawShop(); }); tabs.appendChild(x); }); b.appendChild(tabs);
    var list = groups[shopState.tab];
    if (!list.length) { b.appendChild(el('p', 'ppl-wait', shopState.tab === 'new' ? (d.appt && !d.accept && !d.book && !d.evt ? 'Новых записей нет. Когда клиент запишется, запись появится здесь, и у вас будет час на ответ.' : d.accept || d.book || d.evt ? 'Новых заказов и броней нет. Когда гость отправит заказ или бронь, они появятся здесь, и у вас будет 10 минут на ответ.' : (showAppt && !isFoodPg ? 'Включите запись — и клиенты смогут записываться к вам прямо со страницы.' : 'Включите приём заказов или бронь столиков — и гости смогут обращаться к вам прямо со страницы.')) : (shopState.tab === 'work' ? 'В работе заказов нет.' : 'История пока пуста.'))); }
    list.forEach(function (o) { b.appendChild(o.g ? goodsCard(o) : card(o)); });
    b.scrollTop = y; tickShop();
  }
  /* ================= пульт на ноутбуке: все заказы сразу, столбцами ================= */
  var rang = 0, TITLE0 = '', wake = null, rootEl = document.documentElement;
  function wideOn() { return !!(rootEl.classList.contains('web') && shopP && !shopP.hidden && shopState.view === 'pult' && !shopP.closest('#webSet')); }
  function sndOn() { try { return window.localStorage.getItem('dine.snd') !== '0'; } catch (e) { return true; } }
  /* заказ и бронь столика ждут ответа 10 минут: пока не ответили, сигнал повторяется каждые полминуты */
  function ring() { var L = (shopState.data && shopState.data.list) || []; if (Date.now() - rang > 30000 && L.some(function (o) { return o.status === 'new' && !isE(o) && !isV(o) && left(o) > 0; })) { chime(); } }
  function freshN() { var d = shopState.data || {}; return (d.list || []).concat(d.goods || []).filter(function (o) { return o.status === 'new'; }).length; }
  /* новые заказы видно и на ярлыке вкладки браузера, когда открыта другая вкладка */
  function titleSet() { if (rootEl.classList.contains('in-call')) { return; } if (!TITLE0) { TITLE0 = document.title; } var n = freshN(), t = n ? '(' + n + ') ' + (n === 1 ? 'Новый заказ' : 'Новые заказы') + ' · DaiFu' : TITLE0; if (document.title !== t) { document.title = t; } }
  function wideOff() { if (TITLE0 && !rootEl.classList.contains('in-call') && document.title !== TITLE0) { document.title = TITLE0; } if (rootEl.classList.contains('dn-full')) { full(false); } }
  function full(on) {
    rootEl.classList.toggle('dn-full', on);
    try { if (on) { rootEl.requestFullscreen().catch(function () { /* останется просто широкий вид */ }); } else if (document.fullscreenElement) { document.exitFullscreen(); } } catch (e) { /* браузер не умеет */ }
    /* на весь экран пульт обычно держат весь день: экран не гаснет */
    if (on && navigator.wakeLock) { navigator.wakeLock.request('screen').then(function (w) { wake = w; }, function () { /* не разрешили */ }); } else if (!on && wake) { wake.release().catch(function () { /* уже отпущен */ }); wake = null; }
    if (shopP && !shopP.hidden && shopState.data) { drawShop(); }
  }
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && rootEl.classList.contains('dn-full')) { full(false); } });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && rootEl.classList.contains('dn-full') && navigator.wakeLock) { navigator.wakeLock.request('screen').then(function (w) { wake = w; }, function () { /* не разрешили */ }); } });
  document.addEventListener('click', function (e) { if (shopState.pop && wideOn() && !(e.target.closest && e.target.closest('.dn-pop, #dnRecv'))) { shopState.pop = false; drawShop(); } });
  var DI = { bell: '<path d="M6 16V11a6 6 0 0112 0v5l1.500 2h-15zM10 20a2 2 0 004 0"/>', off: '<path d="M8.300 6.200A6 6 0 0118 11v3.500M19.500 18H4.500L6 16v-5c0-.700.100-1.400.300-2M10 20a2 2 0 004 0M3.500 3.500l17 17"/>', full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', small: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>' };
  function tool(id, icon, text, title, fn) { var b = el('button', 'dn-tl'); b.type = 'button'; b.id = id; b.title = title; if (icon) { b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + DI[icon] + '</svg>'; } b.appendChild(el('span', '', text)); b.addEventListener('click', fn); return b; }
  /* итог дня: только то, что действительно выполнено сегодня. Сервер отдаёт последние 40 закрытых, поэтому дальше пишем «40+» */
  function dayDone(past) {
    var t = new Date().toDateString(), l = past.filter(function (o) { return o.status === 'done' && new Date(o.status_at || o.updated_at || o.created_at).toDateString() === t; }); if (!l.length) { return ''; }
    var ln = []; l.forEach(function (o) { if (o.g) { (o.items || []).forEach(function (x) { if (typeof x.price === 'number') { ln.push({ price: x.price, qty: x.q || 1, cur: x.cur }); } }); } else if (!isT(o)) { ln = ln.concat(o.lines || []); } });
    var closed = past.filter(function (o) { return !o.g; }), more = closed.length >= 40 && new Date(closed[closed.length - 1].status_at || 0).toDateString() === t, sum = total(ln);
    return 'За сегодня: ' + l.length + (more ? '+' : '') + (sum && !more ? ' · ' + sum : '');
  }
  function by(k, k2) { return function (a, b) { var x = a[k] || a[k2] || '', y = b[k] || b[k2] || ''; return x < y ? -1 : x > y ? 1 : 0; }; }
  function columns(d) {
    var L = d.list || [], G = d.goods || [], on = function (s) { return function (o) { return o.status === s; }; };
    var meals = L.filter(function (o) { return !isT(o); }), vis = L.filter(function (o) { return isT(o) && o.status === 'accepted'; }).sort(by('want_at')), gl = G.filter(function (g) { return g.status === 'ok' || g.status === 'offer'; }).sort(by('created_at'));
    var cook = meals.filter(on('accepted')).sort(by('want_at', 'status_at')), done = meals.filter(on('ready')).sort(by('status_at')), hasMeal = d.accept || cook.length || done.length || meals.some(on('new')), hasGoods = gl.length || G.some(on('new')), hasVis = d.book || d.evt || d.appt || vis.length;
    var out = [{ k: 'new', t: 'Новые', l: L.filter(on('new')).sort(by('expires_at', 'created_at')).concat(G.filter(on('new')).sort(by('created_at'))), e: 'Новых нет. Придёт заказ — прозвучит сигнал.' }];
    if (hasMeal || hasGoods) { out.push({ k: 'cook', t: 'В работе', l: cook.concat(gl), e: 'Примите заказ, и он встанет сюда.' }); }
    if (hasMeal) { out.push({ k: 'ready', t: 'Готовы', l: done, e: 'Нажмите «Заказ готов»: гость узнает сразу.' }); }
    if (hasVis) {
      var end = new Date(); end.setHours(23, 59, 59, 999); var tdy = vis.filter(function (o) { return new Date(o.want_at) <= end; }), ltr = vis.filter(function (o) { return new Date(o.want_at) > end; }), who = d.book || d.evt ? 'гостей' : 'клиентов';
      if (out.length > 1) { out.push({ k: 'wait', t: 'Ждём ' + who, l: vis, days: true, e: 'Подтверждённых броней и записей нет.' }); }
      else { out.push({ k: 'wait', t: 'Сегодня', l: tdy, e: 'На сегодня никого.' }); out.push({ k: 'later', t: 'Дальше', l: ltr, days: true, e: 'Следующие записи встанут сюда по дням.' }); }
    }
    return out;
  }
  function paintWide(b, d, groups, wrap, anyOn, isFoodPg) {
    var sec = shopState.sec || 'orders', seen0 = seenGet(), miss = groups.past.filter(function (o) { return !o.g && (o.status === 'cancelled' || o.status === 'expired') && seen0.indexOf(o.id) < 0 && Date.now() - new Date(o.status_at || o.created_at).getTime() < 7 * 864e5; });
    if (sec === 'past' && miss.length) { seenAdd(miss.map(function (o) { return o.id; })); miss = []; }
    var top = el('div', 'dn-top'), nav = el('div', 'dn-nav'); nav.id = 'dnNav';
    [['orders', isFoodPg || d.accept ? 'Заказы' : 'Записи', groups['new'].length], ['cal', 'Календарь', 0], ['clients', 'Клиенты', 0], ['past', 'История', miss.length]].forEach(function (x) {
      var n = el('button', 'dn-navb' + (sec === x[0] ? ' on' : '')); n.type = 'button'; n.setAttribute('data-sec', x[0]); n.setAttribute('aria-pressed', sec === x[0] ? 'true' : 'false'); n.appendChild(document.createTextNode(x[1])); if (x[2] && sec !== x[0]) { var q = el('i', 'hot', String(x[2])); if (x[0] === 'past') { q.title = 'Отмены и пропущенные'; } n.appendChild(q); }
      n.addEventListener('click', function () { shopState.sec = x[0]; shopState.pop = false; drawShop(); }); nav.appendChild(n);
    });
    top.appendChild(nav); var day = dayDone(groups.past), isFull = rootEl.classList.contains('dn-full'); var mid = el('span', 'dn-daysum', (isFull ? shopState.shop.name + (day ? ' · ' : '') : '') + day); mid.id = 'dnDay'; if (day) { mid.title = 'Выполнено сегодня и на какую сумму'; } top.appendChild(mid);
    var names = [[d.accept, 'заказы'], [d.book, 'бронь'], [d.evt, 'банкеты'], [d.appt, 'запись']].filter(function (x) { return x[0]; }).map(function (x) { return x[1]; }), box = el('div', 'dn-tools');
    var rc = tool('dnRecv', '', names.length ? 'Приём: ' + names.join(', ') : 'Приём выключен', 'Включить или остановить приём', function () { shopState.pop = !shopState.pop; drawShop(); }), boss = !staffHere(); if (!boss) { rc.disabled = true; rc.title = 'Приём включает и выключает владелец'; shopState.pop = false; } rc.insertBefore(el('i', 'dn-on' + (names.length ? '' : ' no')), rc.firstChild); rc.setAttribute('aria-expanded', shopState.pop ? 'true' : 'false'); box.appendChild(rc);
    var so = sndOn(), sn = tool('dnSnd', so ? 'bell' : 'off', so ? 'Звук' : 'Без звука', so ? 'Выключить звук новых заказов' : 'Включить звук новых заказов', function () { try { window.localStorage.setItem('dine.snd', so ? '0' : '1'); } catch (e) { /* без памяти */ } if (!so) { chime(); } drawShop(); }); sn.classList.toggle('no', !so); box.appendChild(sn);
    box.appendChild(tool('dnFull', isFull ? 'small' : 'full', isFull ? 'Обычный вид' : 'На весь экран', isFull ? 'Вернуть меню' : 'Без меню: удобно держать открытым весь день', function () { full(!isFull); })); top.appendChild(box);
    if (shopState.pop) { var pop = el('div', 'dn-pop'); pop.appendChild(el('p', '', 'Что принимаете сейчас. Выключайте, когда закрыты или не успеваете.')); pop.appendChild(wrap); top.appendChild(pop); }
    b.appendChild(top);
    var main = el('div', 'dn-main sec-' + sec); b.appendChild(main);
    if (sec === 'cal') { main.setAttribute('data-sc', 'cal'); main.appendChild(drawCal(d.list || [], isFoodPg)); return; }
    if (sec === 'clients') { main.appendChild(drawClients()); return; }
    if (sec === 'past') { main.setAttribute('data-sc', 'past'); var gp = el('div', 'dn-pgrid'); groups.past.forEach(function (o) { gp.appendChild(o.g ? goodsCard(o) : card(o)); }); main.appendChild(groups.past.length ? gp : el('p', 'ppl-wait', 'История пока пуста.')); return; }
    if (!anyOn && !groups['new'].length && !groups.work.length) {
      var off = el('div', 'dn-offcard'); off.id = 'dnOff'; off.appendChild(el('b', '', 'Приём пока выключен')); off.appendChild(el('span', '', boss ? 'Включите, что принимаете, и заказы начнут приходить сюда.' : 'Включить его может владелец страницы.')); if (boss && !shopState.pop) { off.appendChild(wrap); } main.appendChild(off); return;
    }
    var cs = columns(d), grid = el('div', 'dn-cols n' + cs.length); cs.forEach(function (c) {
      var col = el('section', 'dn-col c-' + c.k); col.setAttribute('aria-label', c.t); var h = el('header'); h.appendChild(el('i')); h.appendChild(el('b', '', c.t)); h.appendChild(el('span', '', String(c.l.length))); col.appendChild(h);
      var body = el('div', 'dn-colb'); body.setAttribute('data-sc', c.k); var last = '';
      c.l.forEach(function (o) { if (c.days) { var dw = dayFull(o.want_at); if (dw !== last) { last = dw; body.appendChild(el('p', 'dn-sep', dw.charAt(0).toUpperCase() + dw.slice(1))); } } body.appendChild(o.g ? goodsCard(o) : card(o)); });
      if (!c.l.length) { body.appendChild(el('p', 'dn-none', c.e)); } col.appendChild(body); grid.appendChild(col);
    }); main.appendChild(grid);
  }
  /* ---------- кабинет: календарь ---------- */
  /* ---------- скрытая страница и передача владельцу ---------- */
  function claimUrl(tk) { return window.location.origin + window.location.pathname + '?claim=' + tk; }
  /* сотрудник на пульте или в настройках: передать страницу и закрыть клиента может только хозяин */
  function staffHere() { var sp = shopState && shopState.shop; if (!sp || !window.APP_BIZ || !window.APP_BIZ.pages) { return false; } return !window.APP_BIZ.pages().some(function (x) { return x.id === sp.id; }); }
  function drawHand(isFoodPg) {
    var sp = shopState.shop, bx = el('div', 'dn-zbox dn-hand'); bx.id = 'dnHandBox';
    if (shopState.hand === undefined) { shopState.hand = null; SRV.shopHandoverState(sp.id).then(function (r) { if (shopState.shop !== sp) { return; } shopState.hand = r || false; drawShop(); }, function () { if (shopState.shop === sp) { shopState.hand = false; } }); }
    var h = shopState.hand; if (!h) { return null; }   /* без файла 74 карточки нет */
    bx.appendChild(el('b', '', 'Передача страницы владельцу'));
    bx.appendChild(el('span', '', 'Подготовили страницу для чужого заведения? Скройте её, покажите владельцу и передайте по ссылке — хозяином станет он.'));
    var sw = el('button', 'vn-nohall' + (h.draft ? ' on' : '')); sw.type = 'button'; sw.id = 'dnDraftSw'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', h.draft ? 'true' : 'false'); sw.appendChild(el('span', '', h.draft ? 'Страница скрыта: её видите только вы и тот, кому дадите ссылку' : 'Страница открыта всем')); sw.appendChild(el('i', 'pv-sw'));
    sw.addEventListener('click', function () { sw.disabled = true; SRV.shopDraftSet(sp.id, !h.draft).then(function (v) { h.draft = !!v; toast(v ? 'Страница скрыта. Заказы и брони она пока не принимает.' : 'Страница открыта всем.'); drawShop(); }, function (e) { sw.disabled = false; toast(err(e)); }); }); bx.appendChild(sw);
    var link = function (on) { return SRV.shopHandoverLink(sp.id, on).then(function (r) { shopState.hand = r; drawShop(); return r; }); };
    if (h.token) {
      var ex = new Date(h.expires); bx.appendChild(el('span', 'dn-handinfo', 'Ссылка действует до ' + ex.getDate() + ' ' + MON[ex.getMonth()] + '. ' + (Number(h.seen) ? 'Её уже открывали: ' + h.seen + '.' : 'Её ещё никто не открывал.')));
      var show = el('button', 'pf-main', 'Показать ссылку и QR'); show.type = 'button'; show.id = 'dnHandShow'; show.addEventListener('click', function () { qrShow(sp, 'claim', isFoodPg, claimUrl(h.token)); }); bx.appendChild(show);
      var off = el('button', 'pf-ghost', 'Отозвать ссылку'); off.type = 'button'; off.id = 'dnHandOff'; off.addEventListener('click', function () { if (off.getAttribute('data-sure') !== '1') { off.setAttribute('data-sure', '1'); off.textContent = 'Нажмите ещё раз — ссылка перестанет работать'; return; } off.disabled = true; link(false).then(function () { toast('Ссылка отозвана.'); }, function (e) { off.disabled = false; toast(err(e)); }); }); bx.appendChild(off);
    } else {
      var mk = el('button', 'me-ok', 'Создать ссылку для владельца'); mk.type = 'button'; mk.id = 'dnHandMake'; mk.addEventListener('click', function () { mk.disabled = true; link(true).then(function (r) { if (r && r.token) { qrShow(sp, 'claim', isFoodPg, claimUrl(r.token)); } }, function (e) { mk.disabled = false; toast(err(e)); }); }); bx.appendChild(mk);
    }
    bx.appendChild(el('span', 'dn-handinfo', 'После передачи страница пропадёт из ваших: заказы, брони и заявки будут приходить новому хозяину. Объявления, выложенные от имени страницы, останутся вашими.'));
    return bx;
  }
  /* даты, когда зал занят: гость видит это в подборе и в заявке на мероприятие */
  function drawBusy() {
    var bx = el('div', 'dn-zbox dn-busy'); bx.id = 'dnBusyBox'; bx.appendChild(el('b', '', 'Занятые даты зала'));
    if (shopState.busy === undefined) { shopState.busy = null; var sp = shopState.shop; SRV.shopBusyList(sp.id).then(function (l) { if (shopState.shop !== sp) { return; } shopState.busy = l || []; drawShop(); }, function (e) { if (shopState.shop !== sp) { return; } shopState.busy = e && e.noFn ? false : []; drawShop(); }); }
    if (shopState.busy === null) { bx.appendChild(el('span', '', 'Загружаю…')); return bx; }
    if (shopState.busy === false) { bx.appendChild(el('span', '', 'Появится после обновления базы: нужен файл «73 - банкеты: даты и цена».')); return bx; }
    bx.appendChild(el('span', '', 'Отметьте дни, когда зал уже занят под свадьбу или банкет. Гости увидят это до заявки и не будут зря писать.'));
    var row = el('div', 'dn-busyadd'), di = el('input'); di.type = 'date'; di.id = 'dnBusyDate'; di.min = ymd(new Date()); di.max = ymd(new Date(Date.now() + 540 * 864e5)); di.setAttribute('aria-label', 'Дата'); row.appendChild(di);
    var ad = el('button', 'me-ok', 'Отметить занятой'); ad.type = 'button'; ad.id = 'dnBusyAdd'; ad.addEventListener('click', function () { if (!di.value) { toast('Выберите дату.'); di.focus(); return; } ad.disabled = true; SRV.shopBusySet(shopState.shop.id, di.value, true).then(function (l) { shopState.busy = l || []; drawShop(); }, function (e) { ad.disabled = false; toast(err(e)); }); }); row.appendChild(ad); bx.appendChild(row);
    if (shopState.busy.length) { var ch = el('div', 'mf-chips'); ch.id = 'dnBusyList'; shopState.busy.forEach(function (d0) { var q = d0.split('-'), dt = new Date(+q[0], +q[1] - 1, +q[2]), c2 = el('button', 'mf-chip on', dt.getDate() + ' ' + MON[dt.getMonth()] + (dt.getFullYear() !== new Date().getFullYear() ? ' ' + dt.getFullYear() : '') + '  ×'); c2.type = 'button'; c2.setAttribute('data-d', d0); c2.setAttribute('aria-label', 'Снять отметку: ' + d0); c2.addEventListener('click', function () { c2.disabled = true; SRV.shopBusySet(shopState.shop.id, d0, false).then(function (l) { shopState.busy = l || []; drawShop(); }, function (e) { c2.disabled = false; toast(err(e)); }); }); ch.appendChild(c2); }); bx.appendChild(ch); }
    return bx;
  }
  function drawCal(L, isFoodPg) {
    var box = el('div', 'dn-cal'); box.id = 'dnCal';
    if (isFoodPg && SRV.shopBusyList) { box.appendChild(drawBusy()); }
    var live = L.filter(function (o) { return (o.status === 'new' || o.status === 'accepted' || o.status === 'ready') && o.want_at; }).sort(function (a, c) { return String(a.want_at).localeCompare(String(c.want_at)); });
    if (!live.length) { box.appendChild(el('p', 'ppl-wait', isFoodPg ? 'Впереди пусто: подтверждённых броней, мероприятий и заказов ко времени нет. Когда появятся, они встанут здесь по дням и часам.' : 'Впереди пусто: записей нет. Когда клиент запишется, запись встанет здесь по дням и часам.')); return box; }
    var days = {}, order = []; live.forEach(function (o) { var k = new Date(o.want_at).toDateString(); if (!days[k]) { days[k] = []; order.push(k); } days[k].push(o); });
    var today = new Date().toDateString(), tom = new Date(Date.now() + 864e5).toDateString();
    order.forEach(function (k) {
      var dt = new Date(days[k][0].want_at), sec = el('section', 'dn-cday' + (k === today ? ' today' : '')), h = el('header');
      h.appendChild(el('b', '', k === today ? 'Сегодня' : k === tom ? 'Завтра' : WD[dt.getDay()].charAt(0).toUpperCase() + WD[dt.getDay()].slice(1) + ', ' + dt.getDate() + ' ' + MON[dt.getMonth()]));
      var g = 0; days[k].forEach(function (o) { g += isT(o) || isE(o) ? (Number(o.guests) || 0) : 0; }); h.appendChild(el('span', '', many(days[k].length, 'событие', 'события', 'событий') + (g ? ' · ' + many(g, 'гость', 'гостя', 'гостей') : ''))); sec.appendChild(h);
      days[k].forEach(function (o) {
        var r = el('button', 'dn-crow st-' + o.status); r.type = 'button'; r.setAttribute('data-id', o.id);
        var tmE = el('time', '', hm(o.want_at)); if (isV(o) && o.ev && Number(o.ev.dur)) { tmE.appendChild(el('small', '', 'до ' + hm(new Date(new Date(o.want_at).getTime() + Number(o.ev.dur) * 60000)))); } r.appendChild(tmE);
        var m = el('span', 'dn-cmid'); m.appendChild(el('b', '', (isV(o) ? ((o.ev && o.ev.title) || 'Запись') : isE(o) ? evName(o) : isT(o) ? 'Столик' : 'Заказ № ' + o.num) + (isT(o) || isE(o) ? ' · ' + many(o.guests, 'гость', 'гостя', 'гостей') : '') + (o.zone ? ' · ' + o.zone : '')));
        m.appendChild(el('span', '', (o.buyer ? o.buyer.name : 'Гость') + (o.note ? ' · «' + o.note + '»' : ''))); r.appendChild(m);
        r.appendChild(el('em', o.status === 'new' ? 'wait' : '', o.status === 'new' ? 'ждёт ответа' : 'подтверждено'));
        r.addEventListener('click', function () { shopState.sec = 'orders'; shopState.tab = o.status === 'new' ? 'new' : 'work'; shopState.touched = true; drawShop(); var cd = shopP._body.querySelector('.dn-card[data-id="' + o.id + '"]'); if (cd) { cd.scrollIntoView({ block: 'center' }); cd.classList.add('flash'); } });
        sec.appendChild(r);
      });
      box.appendChild(sec);
    });
    return box;
  }
  /* ---------- кабинет: клиенты ---------- */
  function drawClients() {
    var box = el('div', 'dn-cl'), st = shopState; box.id = 'dnClients';
    if (!SRV.dineClients) { box.appendChild(el('p', 'ppl-wait', 'Клиенты появятся после обновления.')); return box; }
    var duo = wideOn(); if (st.client && !duo) { return drawClient(box); }
    if (duo) {
      var outer = el('div', 'dn-duo'), rightC = el('div', 'dn-cl dn-clone'); rightC.setAttribute('data-sc', 'cl' + (st.client ? st.client.id : '')); box.setAttribute('data-sc', 'cls'); outer.appendChild(box); outer.appendChild(rightC);
      if (st.client) { drawClient(rightC); } else { var hi = el('div', 'dn-hi'); hi.appendChild(el('b', '', 'Выберите клиента слева')); hi.appendChild(el('span', '', 'Здесь будут его заказы, отмены и ваша заметка.')); rightC.appendChild(hi); }
    }
    var find = el('input', 'bz-ffind'); find.type = 'search'; find.id = 'dnClFind'; find.placeholder = 'Найти по имени или заметке'; find.maxLength = 40; find.value = st.clq || ''; find.setAttribute('aria-label', 'Найти клиента'); box.appendChild(find);
    var list = el('div', 'dn-cllist'); list.id = 'dnClList'; box.appendChild(list); var tm, seq = (st.clseq = (st.clseq || 0) + 1);
    var paint = function (r) {
      list.textContent = ''; var rows = (r && r.list) || [];
      if (!rows.length) { list.appendChild(el('p', 'ppl-wait', st.clq ? 'Никого не нашлось.' : 'Клиентов пока нет. Каждый, кто сделает у вас заказ, бронь или запись, появится здесь с историей.')); return; }
      if (!st.clq) { list.appendChild(el('p', 'dn-clsum', 'Всего клиентов: ' + r.total + '. Список видите только вы.')); }
      rows.forEach(function (c) {
        var b = el('button', 'dn-clrow' + (c.star ? ' star' : '') + (duo && st.client && st.client.id === c.id ? ' on' : '')); b.type = 'button'; b.setAttribute('data-id', c.id);
        var av = el('span', 'bz-rava'); if (c.photo) { var im = el('img'); im.alt = ''; im.loading = 'lazy'; im.src = c.photo; av.appendChild(im); } else { av.textContent = String(c.name || '•').charAt(0).toUpperCase(); } b.appendChild(av);
        var m = el('span', 'dn-cmid'); m.appendChild(el('b', '', (c.star ? '★ ' : '') + c.name)); var bits = ['был ' + dayWord(c.last).trim() + (dayWord(c.last) ? '' : 'сегодня'), 'выполнено: ' + c.done]; if (Number(c.cancel)) { bits.push('отмен: ' + c.cancel); } if (Number(c.noshow)) { bits.push('не пришёл: ' + c.noshow); }
        m.appendChild(el('span', Number(c.noshow) || Number(c.cancel) >= 3 ? 'warn' : '', bits.join(' · '))); if (c.note) { m.appendChild(el('i', '', c.note)); } b.appendChild(m);
        if (c.blocked) { b.appendChild(el('em', 'blk', 'не принимаем')); } else if (Number(c.live)) { b.appendChild(el('em', 'wait', 'в работе')); } else { b.appendChild(el('em', '', '›')); }
        b.addEventListener('click', function () { st.client = c; st.clhist = null; drawShop(); }); list.appendChild(b);
      });
    };
    var load = function () { var my = seq; SRV.dineClients(st.shop.id, st.clq || '', 0).then(function (r) { if (my !== st.clseq || st.sec !== 'clients' || (st.client && !duo)) { return; } st.cldata = r; paint(r); }, function (e) { if (my !== st.clseq) { return; } list.textContent = ''; list.appendChild(el('p', 'ppl-wait', e && e.noFn ? 'Чтобы список клиентов заработал, выполните в базе файл «71 — бизнес-кабинет».' : 'Не получилось загрузить. Проверьте связь.')); }); };
    if (st.cldata && !st.cldirty) { paint(st.cldata); } else { list.appendChild(el('p', 'ppl-wait', 'Загружаю…')); } st.cldirty = false; load();
    find.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { st.clq = find.value.trim(); st.cldata = null; seq = (st.clseq += 1); load(); }, 300); });
    return duo ? outer : box;
  }
  function drawClient(box) {
    var st = shopState, c = st.client, back = el('button', 'dn-link', '‹ Все клиенты'); back.type = 'button'; back.id = 'dnClBack'; back.addEventListener('click', function () { st.client = null; st.cldirty = true; drawShop(); }); box.appendChild(back);
    var head = el('div', 'dn-clhead'); var av = el('span', 'bz-rava big'); if (c.photo) { var im = el('img'); im.alt = ''; im.src = c.photo; av.appendChild(im); } else { av.textContent = String(c.name || '•').charAt(0).toUpperCase(); } head.appendChild(av);
    var hm2 = el('span', 'dn-cmid'); hm2.appendChild(el('b', '', c.name)); hm2.appendChild(el('span', '', (c.handle ? '@' + c.handle + ' · ' : '') + 'обращений: ' + c.n)); head.appendChild(hm2); box.appendChild(head);
    var nums = el('div', 'dn-clnums'); [['выполнено', c.done, ''], ['отмен', c.cancel, Number(c.cancel) >= 3 ? 'warn' : ''], ['не пришёл', c.noshow, Number(c.noshow) ? 'warn' : '']].forEach(function (x) { var t = el('span', x[2]); t.appendChild(el('b', '', String(x[1]))); t.appendChild(el('i', '', x[0])); nums.appendChild(t); }); box.appendChild(nums);
    var sb = el('button', 'hr-chip' + (c.star ? ' on' : ''), c.star ? '★ Постоянный клиент' : '☆ Отметить постоянным'); sb.type = 'button'; sb.id = 'dnClStar'; sb.setAttribute('aria-pressed', c.star ? 'true' : 'false'); box.appendChild(sb);
    box.appendChild(el('span', 'hr-l', 'Заметка — видите только вы'));
    var ta = el('textarea', 'dn-clnote'); ta.id = 'dnClNote'; ta.maxLength = 300; ta.rows = 3; ta.placeholder = 'Например: любит столик у окна, аллергия на орехи, звонить после шести'; ta.value = c.note || ''; box.appendChild(ta);
    var sv = el('button', 'me-ok', 'Сохранить заметку'); sv.type = 'button'; sv.id = 'dnClSave'; box.appendChild(sv);
    var put = function (note, star, okText) { return SRV.dineClientSet(st.shop.id, c.id, note, star).then(function (r) { c.note = r.note; c.star = r.star; st.cldirty = true; toast(okText); drawShop(); }, function (e) { toast(err(e)); }); };
    sb.addEventListener('click', function () { sb.disabled = true; put(ta.value, !c.star, c.star ? 'Отметка снята' : 'Отмечен постоянным'); });
    sv.addEventListener('click', function () { sv.disabled = true; put(ta.value, c.star, 'Заметка сохранена'); });
    var wr = el('button', 'pf-ghost', 'Написать клиенту'); wr.type = 'button'; wr.id = 'dnClWrite'; wr.addEventListener('click', function () { if (window.APP_CHAT && window.APP_CHAT.openWith) { shopP.hidden = true; window.APP_CHAT.openWith({ id: c.id, name: c.name, handle: c.handle, photo: c.photo }); } }); box.appendChild(wr);
    box.appendChild(el('h3', 'dn-seth', 'История'));
    var hist = el('div', 'dn-clhist'); hist.id = 'dnClHist'; box.appendChild(hist);
    var paint = function (rows) { hist.textContent = ''; rows.forEach(function (o) { hist.appendChild(card(o)); }); if (!rows.length) { hist.appendChild(el('p', 'ppl-wait', 'Истории нет.')); } };
    if (st.clhist) { paint(st.clhist); } else { hist.appendChild(el('p', 'ppl-wait', 'Загружаю…')); SRV.dineClientOrders(st.shop.id, c.id).then(function (rows) { if (st.client !== c) { return; } st.clhist = rows; paint(rows); }, function () { hist.textContent = ''; hist.appendChild(el('p', 'ppl-wait', 'Не получилось загрузить историю.')); }); }
    return box;
  }
  /* расписание записи: рабочие дни, часы, длительность приёма, сколько клиентов одновременно */
  var DAYS = [[1, 'Пн'], [2, 'Вт'], [3, 'Ср'], [4, 'Чт'], [5, 'Пт'], [6, 'Сб'], [0, 'Вс']], STEPS_M = [[30, '30 минут'], [60, '1 час'], [90, '1,5 часа'], [120, '2 часа']];
  function schedText(s) { var names = DAYS.filter(function (x) { return s.days.indexOf(x[0]) >= 0; }).map(function (x) { return x[1]; }); return (names.length === 7 ? 'Каждый день' : names.join(', ')) + ' · ' + s.from + '–' + s.to + ' · приём ' + STEPS_M.filter(function (x) { return x[0] === s.step; })[0][1] + ' · ' + many(s.cap, 'клиент', 'клиента', 'клиентов') + ' одновременно' + (s.dur && Object.keys(s.dur).length ? ' · своя длительность: ' + Object.keys(s.dur).map(function (k) { return k + ' — ' + durText(s.dur[k]); }).join(', ') : ''); }
  function drawSched() {
    var box = el('div', 'dn-zbox dn-sched'); box.id = 'dnSchedBox'; box.appendChild(el('b', '', 'Расписание записи'));
    if (shopState.sched === undefined) { shopState.sched = null; var sp = shopState.shop; SRV.dineSlots(sp.id).then(function (r) { if (shopState.shop !== sp) { return; } shopState.sched = (r && r.sched) || false; shopState.sd = null; drawShop(); }).catch(function () { shopState.sched = false; }); box.appendChild(el('span', '', 'Загружаю…')); return box; }
    var cur0 = shopState.sched;
    if (!shopState.sd) {
      box.appendChild(el('span', '', cur0 ? schedText(cur0) : 'Расписания нет: клиент может выбрать любое время с 8:00 до 22:00 в любой день. Задайте расписание — и он увидит только ваши рабочие часы и свободные окошки.'));
      var eb = el('button', 'me-ok', cur0 ? 'Изменить расписание' : 'Задать расписание'); eb.type = 'button'; eb.id = 'dnSchedEdit'; eb.addEventListener('click', function () { shopState.sd = cur0 ? JSON.parse(JSON.stringify(cur0)) : { days: [1, 2, 3, 4, 5, 6], from: '09:00', to: '19:00', step: 60, cap: 1, dur: {} }; if (!shopState.sd.dur) { shopState.sd.dur = {}; } drawShop(); }); box.appendChild(eb);
      return box;
    }
    var sd = shopState.sd;
    box.appendChild(el('span', '', 'Рабочие дни'));
    var dr = el('div', 'mf-chips'); dr.id = 'dnSchedDays'; DAYS.forEach(function (x) { var on = sd.days.indexOf(x[0]) >= 0, c2 = el('button', 'mf-chip' + (on ? ' on' : ''), x[1]); c2.type = 'button'; c2.setAttribute('data-d', x[0]); c2.setAttribute('aria-pressed', on ? 'true' : 'false'); c2.addEventListener('click', function () { var i = sd.days.indexOf(x[0]); if (i >= 0) { sd.days.splice(i, 1); } else { sd.days.push(x[0]); } drawShop(); }); dr.appendChild(c2); }); box.appendChild(dr);
    box.appendChild(el('span', '', 'Часы работы'));
    var hr = el('div', 'dn-hours'), mkSel = function (id, val) { var s = el('select'); s.id = id; var h, m, v; for (h = 0; h < 24; h += 1) { for (m = 0; m < 60; m += 30) { v = ('0' + h).slice(-2) + ':' + ('0' + m).slice(-2); var o = document.createElement('option'); o.value = v; o.textContent = v; s.appendChild(o); } } s.value = val; return s; };
    var sf = mkSel('dnSchedFrom', sd.from), st2 = mkSel('dnSchedTo', sd.to); sf.setAttribute('aria-label', 'Начало работы'); st2.setAttribute('aria-label', 'Конец работы'); sf.addEventListener('change', function () { sd.from = sf.value; }); st2.addEventListener('change', function () { sd.to = st2.value; });
    hr.appendChild(el('i', '', 'с')); hr.appendChild(sf); hr.appendChild(el('i', '', 'до')); hr.appendChild(st2); box.appendChild(hr);
    box.appendChild(el('span', '', 'Сколько длится один приём'));
    var sr = el('div', 'mf-chips'); sr.id = 'dnSchedStep'; STEPS_M.forEach(function (x) { var c3 = el('button', 'mf-chip' + (sd.step === x[0] ? ' on' : ''), x[1]); c3.type = 'button'; c3.setAttribute('data-s', x[0]); c3.addEventListener('click', function () { sd.step = x[0]; drawShop(); }); sr.appendChild(c3); }); box.appendChild(sr);
    /* своя длительность у отдельных услуг: стрижка — полчаса, окрашивание — два часа */
    var its = (shopState.shop.items || []).slice(0, 12);
    if (its.length) {
      box.appendChild(el('span', '', 'Своя длительность услуг'));
      var dl = el('div', 'dn-durs'); dl.id = 'dnSchedDur';
      its.forEach(function (it) {
        var rw = el('label', 'dn-durrow'); rw.appendChild(el('span', '', it.t)); var ds = el('select'); ds.setAttribute('data-t', it.t); ds.setAttribute('aria-label', 'Длительность: ' + it.t);
        [[0, 'как обычный приём']].concat([30, 60, 90, 120, 150, 180, 240, 300, 360, 480].map(function (m) { return [m, durText(m)]; })).forEach(function (x) { var o = document.createElement('option'); o.value = String(x[0]); o.textContent = x[1]; ds.appendChild(o); });
        ds.value = String(sd.dur[it.t] || 0); ds.addEventListener('change', function () { var v = +ds.value; if (v) { sd.dur[it.t] = v; } else { delete sd.dur[it.t]; } }); rw.appendChild(ds); dl.appendChild(rw);
      });
      box.appendChild(dl);
    }
    var g = el('div', 'dn-guests'); g.appendChild(el('span', '', 'Клиентов одновременно')); var stp = el('span', 'dn-step on');
    var mi = el('button', 'dn-b', '−'); mi.type = 'button'; mi.setAttribute('aria-label', 'Меньше'); mi.addEventListener('click', function () { sd.cap = Math.max(1, sd.cap - 1); drawShop(); });
    var pl = el('button', 'dn-b plus', '+'); pl.type = 'button'; pl.setAttribute('aria-label', 'Больше'); pl.addEventListener('click', function () { sd.cap = Math.min(20, sd.cap + 1); drawShop(); });
    stp.appendChild(mi); var cb = el('b', '', String(sd.cap)); cb.id = 'dnSchedCap'; stp.appendChild(cb); stp.appendChild(pl); g.appendChild(stp); box.appendChild(g);
    var sv = el('button', 'pf-main', 'Сохранить расписание'); sv.type = 'button'; sv.id = 'dnSchedSave'; sv.addEventListener('click', function () { sv.disabled = true; var dd = {}; Object.keys(sd.dur || {}).forEach(function (k) { if ((shopState.shop.items || []).some(function (it) { return it.t === k; })) { dd[k] = sd.dur[k]; } }); var d2 = { days: sd.days, from: sd.from, to: sd.to, step: sd.step, cap: sd.cap, tz: -new Date().getTimezoneOffset(), dur: dd }; SRV.dineSchedSet(shopState.shop.id, d2).then(function (r) { shopState.sched = r || false; shopState.sd = null; toast(Object.keys(dd).length && !(r && r.dur) ? 'Расписание сохранено. Своя длительность услуг заработает после обновления базы (файл 72).' : 'Расписание сохранено'); drawShop(); }, function (e) { sv.disabled = false; toast(err(e)); }); }); box.appendChild(sv);
    var row = el('div', 'dn-sched-row'); var cn = el('button', 'dn-link', 'Не менять'); cn.type = 'button'; cn.addEventListener('click', function () { shopState.sd = null; drawShop(); }); row.appendChild(cn);
    if (cur0) { var rm = el('button', 'dn-link red', 'Убрать расписание'); rm.type = 'button'; rm.id = 'dnSchedOff'; rm.addEventListener('click', function () { rm.disabled = true; SRV.dineSchedSet(shopState.shop.id, null).then(function () { shopState.sched = false; shopState.sd = null; toast('Расписание убрано'); drawShop(); }, function (e) { rm.disabled = false; toast(err(e)); }); }); row.appendChild(rm); }
    box.appendChild(row);
    return box;
  }
  function tickShop() {
    if (!shopP) { return; } var each = function (q, fn) { Array.prototype.forEach.call(shopP.querySelectorAll(q), fn); }, at = function (n, k) { return new Date(n.getAttribute(k)).getTime(); };
    each('.dn-timer', function (t) { var l = Math.max(0, Math.floor((at(t, 'data-exp') - now()) / 1000)); t.textContent = l ? 'ответьте за ' + (l > 3600 ? hours(l) : mmss(l)) : 'время вышло'; t.classList.toggle('hot', l < 180); });
    each('.dn-tbar', function (t) { var e = at(t, 'data-exp'), w = Math.max(0, Math.min(1, (e - now()) / Math.max(1, e - at(t, 'data-from')))); t.firstChild.style.transform = 'scaleX(' + w.toFixed(4) + ')'; t.classList.toggle('hot', e - now() < 180000); });
    each('.dn-age', function (t) {
      var k = t.getAttribute('data-k'), m = Math.round((at(t, 'data-at') - now()) / 60000), g = -m, hot = false, x;
      if (k === 'run') { x = g < 1 ? 'только что' : 'готовим ' + durText(g); hot = g >= 30; }
      else if (k === 'ready') { x = g < 1 ? 'готов' : 'ждёт ' + durText(g); hot = g >= 30; }
      else if (k === 'due') { x = m > 0 ? 'через ' + durText(m) : (g < 1 ? 'пора' : 'опоздание ' + durText(g)); hot = m < 5; }
      else { x = m >= 1440 ? '' : m > 0 ? 'через ' + durText(m) : (g < 15 ? 'сейчас' : 'ждём ' + durText(g)); hot = m <= 0; }
      if (t.textContent !== x) { t.textContent = x; } t.classList.toggle('hot', hot); t.hidden = !x;
    });
    if (wideOn()) { ring(); titleSet(); }
  }
  /* строка «Заказы» в управлении страницей */
  function syncBtn(d) { var b = $('bvDineBtn'); if (!b || !page || !own) { return; } var fresh = d ? (d.list ? d.list.filter(function (o) { return o.status === 'new'; }).length : Number(d.fresh || 0)) : 0, on = d && (d.accept || d.book || d.evt || d.appt); $('bvDineV').textContent = !on ? 'выключены' : (fresh ? many(fresh, 'новый', 'новых', 'новых') : 'новых нет'); b.classList.toggle('hot', !!(on && fresh)); }

  /* ---------- QR-меню на стол: картинка для печати ---------- */
  var qrS = null, qrLib = null, qr = { shop: null, t: 0, light: false, blob: null, mode: 'table', food: true, url: '' };
  function needQr() { return window.qrcode ? Promise.resolve() : (qrLib || (qrLib = new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = 'js/vendor/qrcode.js'; s.onload = ok; s.onerror = function () { qrLib = null; bad(); }; document.head.appendChild(s); }))); }
  function linkOf(shop, t, go) { return window.location.origin + window.location.pathname + '?m=' + shop + (t ? '&t=' + t : '') + (go ? '&a=1' : ''); }
  /* что зашито в код: стол (QR-меню), ссылка для профиля (сразу на запись или бронь) или ссылка передачи страницы */
  function qrLink() { return qr.mode === 'claim' ? qr.url : linkOf(qr.shop.id, qr.mode === 'link' ? 0 : qr.t, qr.mode === 'link'); }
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
    g.textAlign = 'center'; g.fillStyle = L ? '#B45309' : '#FBBF24'; g.font = '700 40px ' + F; g.fillText(qr.mode === 'claim' ? 'В А Ш А   С Т Р А Н И Ц А' : qr.mode === 'link' ? (qr.food ? 'Б Р О Н Ь   И   М Е Н Ю' : 'З А П И С Ь   О Н Л А Й Н') : 'М Е Н Ю   И   З А К А З', W / 2, 150);
    g.fillStyle = L ? '#0B1026' : '#FFFFFF'; var fs = 92; g.font = '800 ' + fs + 'px ' + F; while (fs > 48 && g.measureText(name).width > W - 160) { fs -= 4; g.font = '800 ' + fs + 'px ' + F; } var nm = name; while (nm.length > 3 && g.measureText(nm).width > W - 160) { nm = nm.slice(0, -2); } g.fillText(nm === name ? nm : nm + '…', W / 2, 270);
    var Q = 640, qx = (W - Q) / 2, qy = 350;
    if (!L) { g.save(); g.shadowColor = 'rgba(251,191,36,0.55)'; g.shadowBlur = 70; g.fillStyle = '#FFFDF5'; rr(g, qx, qy, Q, Q, 56); g.fill(); g.restore(); } else { g.fillStyle = '#FFFFFF'; rr(g, qx, qy, Q, Q, 56); g.fill(); g.lineWidth = 4; g.strokeStyle = '#0B1026'; rr(g, qx, qy, Q, Q, 56); g.stroke(); }
    var q = window.qrcode(0, 'M'); q.addData(qrLink()); q.make(); var n = q.getModuleCount(), cell = Q / (n + 8), ox = qx + cell * 4, oy = qy + cell * 4, r, c;   /* поля в 4 клетки: так код читает любая камера */
    g.fillStyle = '#0B1026'; for (r = 0; r < n; r += 1) { for (c = 0; c < n; c += 1) { if (q.isDark(r, c)) { g.fillRect(ox + c * cell, oy + r * cell, cell + 0.6, cell + 0.6); } } }
    var y = qy + Q + 96;
    if (qr.t && qr.mode === 'table') { var tw = 360, th = 104, tx = (W - tw) / 2; var pg = g.createLinearGradient(tx, y - 70, tx + tw, y + 34); pg.addColorStop(0, '#FBBF24'); pg.addColorStop(1, '#F97316'); g.fillStyle = pg; rr(g, tx, y - 70, tw, th, 52); g.fill(); g.fillStyle = '#1C1002'; g.font = '800 60px ' + F; g.fillText('СТОЛ ' + qr.t, W / 2, y + 4); y += 130; }
    g.fillStyle = L ? '#0B1026' : '#F8FAFC'; g.font = '700 52px ' + F; g.fillText('Наведите камеру телефона', W / 2, y);
    g.fillStyle = L ? '#475569' : '#CBD5E1'; g.font = '400 38px ' + F; g.fillText(qr.mode === 'claim' ? 'Посмотрите и заберите страницу себе' : qr.mode === 'link' ? (qr.food ? 'Меню, бронь столика и заявка на банкет' : 'Выберите услугу и удобное время') : qr.t ? 'Выберите блюда — и заказ принесут к столу' : 'Смотрите меню с фото и заказывайте', W / 2, y + 66);
    g.fillStyle = L ? '#94A3B8' : '#7C8799'; g.font = '500 30px ' + F; g.fillText('приложение DaiFu', W / 2, H - 84);
  }
  function drawQr() {
    var c = qrS.firstChild; c.textContent = ''; qr.blob = null;
    var tbl0 = qr.mode === 'table', claim = qr.mode === 'claim', url = qrLink(), fname = (tbl0 ? 'QR-меню' + (qr.t ? ' стол ' + qr.t : '') : claim ? 'QR - передача страницы' : 'QR - ' + (qr.shop.name || 'страница')).replace(/[\\/:*?"<>|]/g, '') + '.png';
    var text = tbl0 ? 'Меню «' + qr.shop.name + '» в приложении ДайФу' : claim ? 'Здравствуйте! Для «' + qr.shop.name + '» подготовлена страница в приложении ДайФу: ' + (qr.food ? 'меню, бронь столиков и заявки на банкеты' : 'услуги с ценами и запись клиентов на удобное время') + '. Посмотрите и заберите её себе — это бесплатно.' : (qr.food ? 'Меню и бронь столика' : 'Запись онлайн') + ' — «' + qr.shop.name + '»';
    head(c, tbl0 ? 'QR-меню на стол' : claim ? 'Ссылка для владельца' : 'Ссылка и QR', qr.shop.name, function () { qrS.hidden = true; });
    c.appendChild(el('p', 'dn-fine left', tbl0 ? 'Распечатайте и поставьте на столы. Гость наводит камеру — и сразу видит ваше меню. С номером стола заказ придёт к вам с пометкой «Стол 5».' : claim ? 'Отправьте эту ссылку владельцу заведения. Он откроет её, посмотрит страницу и нажмёт «Забрать страницу» — после этого хозяин он. Ссылка одноразовая и действует 30 дней.' : 'Поставьте ссылку в профиль Instagram или TikTok, отправьте клиентам в сообщении. Человек нажимает — и сразу попадает на ' + (qr.food ? 'ваше меню и бронь столика' : 'запись к вам') + '. Без звонков и переписки.'));
    if (!tbl0) {
      var lb = el('div', 'dn-linkbox'), li = el('input'); li.type = 'text'; li.readOnly = true; li.id = 'dnLinkUrl'; li.value = url; li.setAttribute('aria-label', 'Ссылка'); li.addEventListener('focus', function () { li.select(); }); lb.appendChild(li);
      var cp = el('button', 'pf-main', 'Скопировать ссылку'); cp.type = 'button'; cp.id = 'dnLinkCopy'; cp.addEventListener('click', function () { var done = function () { cp.textContent = 'Скопировано ✓'; toast('Ссылка скопирована.'); window.setTimeout(function () { cp.textContent = 'Скопировать ссылку'; }, 2500); }; if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(claim ? text + ' ' + url : url).then(done, function () { li.focus(); li.select(); toast('Выделил ссылку — скопируйте её.'); }); } else { li.focus(); li.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Выделил ссылку — скопируйте её.'); } } }); lb.appendChild(cp); c.appendChild(lb);
      if (!claim) { var how = el('ol', 'dn-how'); ['Скопируйте ссылку.', 'Instagram → «Редактировать профиль» → «Ссылки» → «Добавить внешнюю ссылку».', 'Вставьте ссылку и сохраните. Картинку с QR-кодом можно выложить в сторис или распечатать у входа.'].forEach(function (x) { how.appendChild(el('li', '', x)); }); c.appendChild(how); }
    }
    var cv = el('canvas', 'dn-qrcv'); cv.id = 'dnQrCanvas'; cv.width = 1080; cv.height = 1500; c.appendChild(cv);
    if (tbl0) {
      var g = el('div', 'dn-guests'); g.appendChild(el('span', '', qr.t ? 'Номер стола' : 'Общий код, без стола')); var st = el('span', 'dn-step on');
      var mi = el('button', 'dn-b', '−'); mi.type = 'button'; mi.setAttribute('aria-label', 'Меньше'); mi.addEventListener('click', function () { qr.t = Math.max(0, qr.t - 1); drawQr(); });
      var pl = el('button', 'dn-b plus', '+'); pl.type = 'button'; pl.setAttribute('aria-label', 'Больше'); pl.addEventListener('click', function () { qr.t = Math.min(99, qr.t + 1); drawQr(); });
      st.appendChild(mi); var tb = el('b', '', qr.t ? String(qr.t) : '—'); tb.id = 'dnQrT'; st.appendChild(tb); st.appendChild(pl); g.appendChild(st); c.appendChild(g);
    }
    c.appendChild(seg([['dark', 'Тёмная'], ['light', 'Светлая — для печати']], qr.light ? 'light' : 'dark', function (v) { qr.light = v === 'light'; drawQr(); }, 'two'));
    var file = function () { return qr.blob ? new File([qr.blob], fname, { type: 'image/png' }) : null; };
    var save = el('button', tbl0 ? 'pf-main' : 'pf-ghost', 'Сохранить картинку'); save.type = 'button'; save.id = 'dnQrSave'; save.addEventListener('click', function () { if (!qr.blob) { return; } var a = document.createElement('a'), u = URL.createObjectURL(qr.blob); a.href = u; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(function () { URL.revokeObjectURL(u); }, 4000); toast('Картинка сохранена в загрузки'); }); c.appendChild(save);
    var sh = el('button', 'pf-ghost', 'Поделиться'); sh.type = 'button'; sh.id = 'dnQrShare'; sh.addEventListener('click', function () { var f = file(); if (!claim && f && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], text: text + ' ' + url }).catch(function () { /* передумал */ }); } else if (navigator.share) { navigator.share({ title: qr.shop.name, text: text, url: url }).catch(function () { /* передумал */ }); } else if (navigator.clipboard) { navigator.clipboard.writeText(text + ' ' + url).then(function () { toast('Текст и ссылка скопированы.'); }, function () { toast('Не получилось скопировать.'); }); } }); c.appendChild(sh);
    needQr().then(function () { paintQr(cv); cv.setAttribute('data-link', url); try { cv.toBlob(function (b) { qr.blob = b; }, 'image/png'); } catch (e) { qr.blob = null; } }, function () { toast('QR-код не загрузился. Проверьте связь.'); });
  }
  function qrShow(p, mode, isFood, url) { if (!p || !p.id) { return; } if (!qrS) { qrS = sheet('dnQr'); } qr.shop = p; qr.mode = mode; qr.food = !!isFood; qr.url = url || ''; drawQr(); qrS.hidden = false; qrS.firstChild.scrollTop = 0; }
  function openQr(p) { qrShow(p, 'table', true); }
  /* ---------- человек открыл ссылку передачи: ?claim=метка ---------- */
  var claim = null, claimS = null, claimB = null;
  function claimBar() {
    var on = !!(claim && page && page.id === claim.id && !(claimS && !claimS.hidden));
    if (!on) { if (claimB) { claimB.hidden = true; } return; }
    if (!claimB) { claimB = el('div', 'dn-claimbar'); claimB.id = 'dnClaimBar'; claimB.appendChild(el('span', '', 'Это ваше заведение?')); var b0 = el('button', 'pf-main', 'Забрать страницу'); b0.type = 'button'; b0.id = 'dnClaimBarGo'; b0.addEventListener('click', function () { claimOpen(); }); claimB.appendChild(b0); ($('bizView') || document.body).appendChild(claimB); }
    claimB.hidden = false;
  }
  function claimDrop() { claim = null; try { window.sessionStorage.removeItem('shop.claim'); } catch (e) { /* закрыто */ } claimBar(); }
  function claimOpen() {
    if (!claim) { return; } if (!claimS) { claimS = sheet('dnClaim'); }
    var c = claimS.firstChild, kn = window.APP_BIZ && window.APP_BIZ.kindName ? window.APP_BIZ.kindName(claim.kind) : ''; c.textContent = '';
    head(c, 'Вам передают страницу', 'приложение DaiFu', function () { claimS.hidden = true; claimBar(); });
    var card = el('div', 'dn-claimcard'); card.appendChild(el('b', '', claim.name)); card.appendChild(el('span', '', [kn, claim.city, claim.area].filter(Boolean).join(' · '))); c.appendChild(card);
    c.appendChild(el('p', 'dn-fine left', 'Для вашего заведения подготовили страницу. Заберите её — и хозяином станете вы: сможете менять название, меню и цены, принимать заказы, брони и записи. Это бесплатно.'));
    c.appendChild(el('p', 'dn-fine left', 'Если это не ваше заведение, просто закройте окно.'));
    var nt = el('p', 'mf-note'); nt.id = 'dnClaimErr'; nt.hidden = true; c.appendChild(nt);
    if (claim.full) { nt.textContent = 'У вас уже три страницы. Удалите или скройте одну, чтобы забрать эту.'; nt.hidden = false; }
    var go = el('button', 'pf-main', 'Забрать страницу'); go.type = 'button'; go.id = 'dnClaimGo'; go.disabled = !!claim.full;
    go.addEventListener('click', function () {
      go.disabled = true; go.textContent = 'Передаю…'; nt.hidden = true; var tk = claim.token;
      SRV.shopHandoverTake(tk).then(function (id) {
        claimS.hidden = true; claimDrop(); toast('Страница теперь ваша. Откройте «Кабинет», чтобы принимать заказы.');
        var after = function () { var mine = window.APP_BIZ ? window.APP_BIZ.pages().filter(function (x) { return x.id === id; })[0] : null; if (mine) { window.APP_BIZ.hide(); window.APP_BIZ.view(mine); return null; } return SRV.shopById(id).then(function (s) { if (s && window.APP_BIZ) { window.APP_BIZ.hide(); window.APP_BIZ.view(s); } }); };
        (window.APP_BIZ && window.APP_BIZ.refresh ? Promise.resolve(window.APP_BIZ.refresh()).catch(function () {}) : Promise.resolve()).then(after, after);
      }, function (e) { go.disabled = false; go.textContent = 'Забрать страницу'; nt.textContent = err(e); nt.hidden = false; });
    }); c.appendChild(go);
    var see = el('button', 'pf-ghost', 'Сначала посмотреть страницу'); see.type = 'button'; see.id = 'dnClaimSee'; see.addEventListener('click', function () { claimS.hidden = true; if (page && page.id === claim.id) { claimBar(); return; } see.disabled = true; SRV.shopById(claim.id).then(function (s) { see.disabled = false; if (s && window.APP_BIZ) { window.APP_BIZ.view(s); } else { toast('Не получилось открыть страницу.'); } claimBar(); }, function () { see.disabled = false; toast('Не получилось открыть. Проверьте связь.'); }); }); c.appendChild(see);
    claimS.hidden = false; c.scrollTop = 0; claimBar();
  }
  (function () {
    var m = /[?&]claim=([a-z0-9]{16,40})(?:&|$)/.exec(window.location.search), tk = '';
    try { if (m) { tk = m[1]; window.sessionStorage.setItem('shop.claim', tk); var u = new URL(window.location.href); u.searchParams.delete('claim'); window.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } else { tk = window.sessionStorage.getItem('shop.claim') || ''; } } catch (e) { /* адрес не трогаем */ }
    if (!tk || !SRV || !SRV.shopHandoverInfo || !SRV.available || !SRV.available()) { return; }
    var tries = 0, go = function () {
      tries += 1;
      SRV.myId().then(function () { return SRV.shopHandoverInfo(tk); }).then(function (r) {
        if (!r) { claimDrop(); toast('Ссылка передачи больше не действует. Попросите прислать новую.'); return; }
        if (r.mine) { claimDrop(); return; }
        claim = r; claim.token = tk; claimOpen();
      }, function (e) { if (e && e.noFn) { claimDrop(); return; } if (tries < 400) { window.setTimeout(go, 1500); } });
    };
    window.setTimeout(go, 1200);
  }());
  /* ссылка из QR-кода: открываем страницу заведения сразу на меню */
  (function () {
    var m = /[?&]m=([A-Za-z0-9-]{6,40})(?:&|$)/.exec(window.location.search), t = /[?&]t=(\d{1,2})(?:&|$)/.exec(window.location.search), act = /[?&]a=1(?:&|$)/.test(window.location.search), want = null;
    try { if (m) { want = { shop: m[1], t: t ? +t[1] : 0, a: act ? 1 : 0 }; window.sessionStorage.setItem('dine.open', JSON.stringify(want)); var u = new URL(window.location.href); u.searchParams.delete('m'); u.searchParams.delete('t'); u.searchParams.delete('a'); window.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } else { want = JSON.parse(window.sessionStorage.getItem('dine.open') || 'null'); } } catch (e) { /* адрес не трогаем */ }
    if (!want || !SRV || !SRV.shopById || !SRV.available || !SRV.available()) { return; }
    var tries = 0, go = function () {
      tries += 1;
      SRV.myId().then(function () { return SRV.shopById(want.shop); }).then(function (s) {
        try { window.sessionStorage.removeItem('dine.open'); } catch (e) { /* закрыто */ }
        if (!s) { toast('Страница заведения не найдена.'); return; }
        if (want.t) { tbl = { shop: s.id, t: want.t }; try { window.sessionStorage.setItem('dine.tbl', JSON.stringify(tbl)); } catch (e2) { /* закрыто */ } }
        if (window.APP_BIZ && window.APP_BIZ.view) { window.APP_BIZ.view(s); }
        /* ссылка из профиля: сразу открываем запись или бронь, как только страница узнала, что она принимает */
        if (want.a) { var n3 = 0, act3 = function () { n3 += 1; if (page && page.id === s.id && info) { if (!own) { if (info.appt || info.visit) { openVisit(); } else if (info.book || info.booking) { openBook(); } } return; } if (n3 < 30) { window.setTimeout(act3, 400); } }; window.setTimeout(act3, 600); }
      }, function () { if (tries < 400) { window.setTimeout(go, 1500); } });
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
  /* опрос сервера: раз в 25 секунд — только если есть текущие заказы или страницы, принимающие заказы; иначе раз в 5 минут */
  var badgeEvery = 0;
  function reBadge(ms) { if (badgeEvery === ms) { return; } badgeEvery = ms; window.clearInterval(badgeT); badgeT = window.setInterval(badge, ms); }
  function badge() {
    if (!OK || document.hidden) { return; }
    SRV.dineBadge().then(function (d) {
      if (!d) { return; } var first = !seen; if (first) { seen = {}; }
      reBadge((d.shops || []).length || (d.mine || []).some(function (o) { return LIVE[o.status]; }) ? 15000 : 300000);
      (d.mine || []).forEach(function (o) { var was = seen[o.id]; seen[o.id] = o.status; if (first || was === o.status || (was === undefined && o.status === 'new')) { return; } if (shown && shown.id === o.id && statS && !statS.hidden) { refresh(); return; } if (isV(o) && page && page.id === o.shop && info && info.visit) { info.visit.status = o.status; if (o.status !== 'accepted') { info.visit = null; } drawVisit(); } else if (isE(o) && page && page.id === o.shop && info && info.event) { info.event.status = o.status; if (o.status !== 'accepted') { info.event = null; } drawEvent(); } else if (isT(o) && page && page.id === o.shop && info && info.booking) { info.booking.status = o.status; if (o.status !== 'accepted') { info.booking = null; } drawBook(); }
        var txt = isV(o) ? { accepted: 'Запись подтверждена', declined: 'Запись отклонена', expired: 'Запись: страница не ответила' }[o.status] : isE(o) ? { accepted: 'Заведение ответило на вашу заявку', declined: 'Заявка на мероприятие отклонена', expired: 'Заявка: заведение не ответило' }[o.status] : isT(o) ? { accepted: 'Бронь подтверждена', declined: 'Бронь отклонена', expired: 'Бронь: заведение не ответило' }[o.status] : { accepted: 'Заказ № ' + o.num + ' принят', ready: 'Заказ № ' + o.num + ' готов', declined: 'Заказ № ' + o.num + ' отклонён', expired: 'Заказ № ' + o.num + ': заведение не ответило', done: '' , noshow: '' }[o.status]; if (!txt) { return; }
        showAlert(txt, function () { SRV.dineMine().then(function (l) { var x = (l || []).filter(function (q) { return q.id === o.id; })[0]; if (x) { applyMine(x); openStatus(x); } }); }); if (page && page.id === o.shop) { refresh(); } });
      (d.shops || []).forEach(function (s) { var k = 'shop:' + s.shop, was = seen[k] || 0, n = Number(s.fresh); seen[k] = n; if (page && own && page.id === s.shop) { syncBtn({ accept: true, fresh: n }); } if (n > was && !(shopP && !shopP.hidden && shopState.shop && shopState.shop.id === s.shop)) { showAlert('Новый заказ или запись · ' + s.name, function () { var pg = (window.APP_BIZ ? window.APP_BIZ.pages() : []).filter(function (x) { return x.id === s.shop; })[0] || { id: s.shop, name: s.name }; openShop(pg); }); } });
    }).catch(function (e) { if (e && e.noFn) { OK = false; window.clearInterval(badgeT); } });
  }
  if (OK && SRV.available && SRV.available() && !/[?&]demo(?:[=&]|$)/.test(window.location.search)) { window.setTimeout(badge, 4000); reBadge(15000); document.addEventListener('visibilitychange', function () { if (!document.hidden) { badge(); refresh(); } }); }

  /* ---------- страницу дела открыли ---------- */
  function mount(p, isOwn, real, list, isFood) {
    page = p; own = !!isOwn; items = list || []; info = null; cart = {}; food = !!isFood; drawBar(); drawBook(); drawEvent(); drawVisit(); claimBar();
    var ob = $('bvDineBtn'); if (ob) { ob.hidden = true; }
    if (!OK || !real || !p || !p.id) { return; }
    readCart();
    SRV.dineInfo(p.id).then(function (r) {
      if (page !== p || !r) { return; } info = r; if (r.active) { clock(r.active); watch(); } if (r.booking) { clock(r.booking); watch(); } if (r.event) { clock(r.event); watch(); } if (r.visit) { clock(r.visit); watch(); } drawBook(); drawEvent(); drawVisit();
      if (own && ob && (food || items.length || r.appt !== undefined) && (!(window.APP_BIZ && window.APP_BIZ.has) || window.APP_BIZ.has(p, 'orders'))) { ob.hidden = false; syncBtn(r); }
      drawBar(); if (window.APP_MENU && window.APP_MENU.redraw) { window.APP_MENU.redraw(); }
    }).catch(function (e) { if (e && e.noFn) { OK = false; } });
  }
  window.addEventListener('resize', function () { window.setTimeout(function () { if (shopP && !shopP.hidden && shopState.data && shopP.classList.contains('dn-wide') !== wideOn()) { drawShop(); } }, 60); });
  if ($('bvDineBtn')) { $('bvDineBtn').addEventListener('click', function () { if (page && own) { openShop(page); } }); }
  if ($('bvBook')) { $('bvBook').addEventListener('click', openBook); }
  if ($('bvEvent')) { $('bvEvent').addEventListener('click', openEvent); }
  if ($('bvVisit')) { $('bvVisit').addEventListener('click', openVisit); }
  window.APP_DINE = {
    mount: mount, ctl: ctl, items: function (list) { items = list || []; prune(); saveCart(); drawBar(); }, mine: openMine, rows: mineRows, shops: shopRows, shop: openShop,
    note: function () { return page && !own && info && info.active ? 'У вас уже есть заказ здесь — он в полосе внизу.' : (can() && tableNo() ? 'Вы за столом ' + tableNo() + '. Выберите блюда — заказ принесут к столу.' : ''); },
    back: function () { if (shopP && !shopP.hidden && !(statS && !statS.hidden) && !(qrS && !qrS.hidden)) { if (shopState.client && shopState.sec === 'clients') { shopState.client = null; shopState.cldirty = true; drawShop(); return true; } if (shopState.sec && shopState.sec !== 'orders') { shopState.sec = 'orders'; drawShop(); return true; } }
      var a = [claimS, qrS, cartS, bookS, evS, vsS, statS, shopP], i; for (i = 0; i < a.length; i += 1) { if (a[i] && !a[i].hidden) { a[i].hidden = true; return true; } } return false; },
    qr: openQr, table: tableNo,
    /* принимает ли страница заказы по меню: true, false или null, пока не знаем */
    accepting: function () { return page && info ? !!info.accept : null; }, manage: function () { if (page && own) { openShop(page, 'set'); } }, settings: function (p) { openShop(p || page, 'set'); }, clients: function (p) { openShop(p, 'clients'); }, hand: function (p) { openShop(p, 'hand'); }, pult: function (p) { openShop(p || page); }, link: function (p) { var pg = p || page; if (pg) { qrShow(pg, 'link', page && pg.id === page.id ? food : false); } }, poke: function () { badge(); refresh(); }, pultOpen: function () { return !!(shopP && !shopP.hidden && shopState.view === 'pult'); },
    hide: function () { [qrS, cartS, bookS, evS, vsS, statS, shopP, claimS].forEach(function (x) { if (x) { x.hidden = true; } }); page = null; drawBar(); drawBook(); drawEvent(); drawVisit(); claimBar(); }
  };
}());
