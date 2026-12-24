/* Номер внутри приложения: 12 цифр, например 101 11 482 7355 — страна (3), регион и город (2), личный номер (7).
   По нему человека находят и звонят ему, а настоящий телефон остаётся скрытым. Жителю своего города хватает 7 личных цифр.
   Номер выдаёт сервер (файл базы 47): первые 1000 человек в каждой стране — номера основателей.
   Особые номера (будущая витрина) — короткие, 5, 6, 8 или 9 цифр, без кода страны и города.
   У страницы дела свой номер (файл базы 49): первая страница человека получает его бесплатно, табличка у неё зелёная.
   Здесь — табличка с номером для страницы человека или дела. Номера запрашиваются пачкой: один запрос на все таблички экрана. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, cache = {}, wait = [], timer = 0, off = false, myId = null;
  var scache = {}, swait = [], stimer = 0, soff = false;   // то же для страниц дел
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined && text !== null) { n.textContent = text; } return n; }
  function live() { return !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search); }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function fmt(n) {
    n = String(n || '').replace(/\D/g, '');
    if (n.length === 12) { return n.slice(0, 3) + ' ' + n.slice(3, 5) + ' ' + n.slice(5, 8) + ' ' + n.slice(8); }
    if (n.length === 7) { return n.slice(0, 3) + ' ' + n.slice(3); }
    if (n.length === 5) { return n.slice(0, 2) + ' ' + n.slice(2); }
    return n.replace(/(\d)(?=(\d{3})+$)/g, '$1 ');   // короткие особые номера: тройками
  }
  /* свой значок номера: орбита с точкой — не «+» и не телефонная трубка */
  var ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.200" fill="currentColor" stroke="none"></circle><ellipse cx="12" cy="12" rx="10" ry="4.600" transform="rotate(-28 12 12)"></ellipse><circle cx="19.600" cy="6.200" r="1.700" fill="currentColor" stroke="none"></circle></svg>';
  function fill(b, v) {
    if (!v || !v[0]) { b.hidden = true; return; }
    var shop = b.classList.contains('biz');
    b.textContent = ''; b.innerHTML = ICON; var f = fmt(v[0]), cut = v[0].length === 12 ? 6 : 0; if (cut) { b.appendChild(el('small', '', f.slice(0, cut))); } b.appendChild(el('span', '', f.slice(cut ? cut + 1 : 0)));
    b.classList.toggle('founder', v[1] === 'founder'); b.classList.toggle('gold', v[1] === 'gold'); b.hidden = false;
    b.setAttribute('data-num', v[0]); b.setAttribute('aria-label', (shop ? 'Рабочий номер страницы ' : (v[1] === 'founder' ? 'Номер основателя ' : 'Номер в приложении ')) + fmt(v[0]) + '. Нажмите, чтобы скопировать');
    if (v[1] === 'founder') { b.title = 'Номер основателя — один из первой тысячи'; }
  }
  function flush() {
    timer = 0; var list = wait; wait = []; var ids = [];
    list.forEach(function (w) { if (ids.indexOf(w.id) < 0) { ids.push(w.id); } });
    SRV.numbersOf(ids).then(function (r) { ids.forEach(function (id) { if ((r || {})[id]) { cache[id] = r[id]; } }); list.forEach(function (w) { fill(w.b, cache[w.id]); }); })   // пустой ответ не запоминаем: страницу могли создать минуту назад
      .catch(function (e) { if (e && e.noFn) { off = true; } });
  }
  function sflush() {
    stimer = 0; var list = swait; swait = []; var ids = [];
    list.forEach(function (w) { if (ids.indexOf(w.id) < 0) { ids.push(w.id); } });
    SRV.shopNumbersOf(ids).then(function (r) { ids.forEach(function (id) { if ((r || {})[id]) { scache[id] = r[id]; } }); list.forEach(function (w) { fill(w.b, scache[w.id]); if (w.done) { w.done(!!scache[w.id]); } }); })
      .catch(function (e) { if (e && e.noFn) { soff = true; } list.forEach(function (w) { if (w.done) { w.done(null); } }); });
  }
  function plate(id, kind, done) {
    var b = el('button', 'nm' + (kind === 'shop' ? ' biz' : '')); b.type = 'button'; b.hidden = true;
    b.addEventListener('click', function (e) {
      e.stopPropagation(); var n = b.getAttribute('data-num'); if (!n) { return; }
      var done = function () { toast(n.length === 12 ? 'Номер ' + fmt(n) + ' скопирован. В своём городе хватит последних 7 цифр.' : 'Номер ' + fmt(n) + ' скопирован'); };
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(fmt(n)).then(done, done); } else { done(); }
    });
    if (kind === 'shop') {
      if (!id || soff || !live() || !SRV.shopNumbersOf) { if (done) { done(null); } return b; }
      if (scache[id]) { fill(b, scache[id]); if (done) { done(true); } return b; }
      swait.push({ id: id, b: b, done: done }); if (!stimer) { stimer = window.setTimeout(sflush, 60); }
      return b;
    }
    if (!id || off || !live()) { return b; }
    if (cache[id]) { fill(b, cache[id]); return b; }
    wait.push({ id: id, b: b }); if (!timer) { timer = window.setTimeout(flush, 60); }
    return b;
  }
  /* поставить табличку в host после элемента after; id — человек, пусто = я сам */
  function place(host, id, after) {
    if (!host) { return; } var old = host.querySelector('.nm'); if (old) { old.remove(); }
    if (id === false) { return; }
    var put = function (pid) { if (!pid) { return; } var o2 = host.querySelector('.nm'); if (o2) { o2.remove(); } var b = plate(pid); if (after && after.parentNode === host) { host.insertBefore(b, after.nextSibling); } else { host.appendChild(b); } };
    if (id) { put(id); return; }
    if (!live()) { return; }
    if (myId) { put(myId); return; }
    SRV.myId().then(function (x) { myId = x; put(x); }).catch(function () {});
  }
  /* табличка страницы дела: done(true) — номер есть, done(false) — номера нет, done(null) — узнать не удалось */
  function placeShop(host, id, after, done) {
    if (!host) { return; } var old = host.querySelector('.nm'); if (old) { old.remove(); }
    if (!id) { return; }
    var b = plate(id, 'shop', done); if (after && after.parentNode === host) { host.insertBefore(b, after.nextSibling); } else { host.appendChild(b); }
  }
  window.APP_NUM = { fmt: fmt, plate: plate, place: place, placeShop: placeShop, forget: function () { cache = {}; scache = {}; } };
}());
