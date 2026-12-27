/* Сотрудники страницы дела. Хозяин добавляет человека по @имени — тот под своим аккаунтом работает на «Пульте заказов»:
   принимает и выдаёт заказы, брони и записи, ведёт клиентов. Менять страницу, настройки и состав сотрудников может только хозяин. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, OK = !!(SRV && SRV.shopStaffList && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  if (!OK) { return; }
  var sheet = null, cur = null, list = null;
  function el(t, c, x) { var e = document.createElement(t); if (c) { e.className = c; } if (x !== undefined) { e.textContent = x; } return e; }
  function toast(x) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(x); } }
  function err(e) { return e && e.noFn ? 'Сотрудники появятся после обновления базы: нужен файл «76 - сотрудники страницы».' : (e && e.message && !/fetch|network/i.test(e.message) ? e.message : 'Нет связи. Проверьте интернет.'); }
  function draw() {
    var c = sheet.firstChild, p = cur; c.textContent = '';
    var h = el('div', 'mf-head'), t = el('div', 'dn-h'); t.appendChild(el('h2', '', 'Сотрудники')); t.appendChild(el('span', '', p.name)); h.appendChild(t); var x = el('button', 'mn-x in', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', function () { sheet.hidden = true; }); h.appendChild(x); c.appendChild(h);
    c.appendChild(el('p', 'dn-fine left', 'Сотрудник входит под своим аккаунтом. Ваш пароль ему не нужен — никому его не давайте.'));
    var can = el('div', 'st-can'), a = el('div', 'st-col yes'), b = el('div', 'st-col no'); a.appendChild(el('b', '', 'Может')); ['принимать и выдавать заказы', 'отвечать на брони и записи', 'вести клиентов и календарь'].forEach(function (s) { a.appendChild(el('span', '', s)); });
    b.appendChild(el('b', '', 'Не может')); ['менять и удалять страницу', 'включать и выключать приём', 'добавлять сотрудников'].forEach(function (s) { b.appendChild(el('span', '', s)); }); can.appendChild(a); can.appendChild(b); c.appendChild(can);
    var box = el('div', 'st-list'); box.id = 'stList'; c.appendChild(box);
    if (list === null) { box.appendChild(el('p', 'ppl-wait', 'Загружаю…')); }
    else if (list === false) { box.appendChild(el('p', 'mf-note', 'Сотрудники появятся после обновления базы: нужен файл «76 - сотрудники страницы».')); return; }
    else if (!list.length) { box.appendChild(el('p', 'st-none', 'Сотрудников пока нет. Заказы принимаете только вы.')); }
    else { list.forEach(function (m) {
      var r = el('div', 'st-row'), av = el('span', 'st-ava'); if (m.photo) { var im = el('img'); im.alt = ''; im.src = m.photo; av.appendChild(im); } else { av.textContent = (m.name || '?').charAt(0).toUpperCase(); } r.appendChild(av);
      var tx = el('span', 'st-tx'); tx.appendChild(el('b', '', m.name || 'Без имени')); tx.appendChild(el('small', '', '@' + m.handle)); r.appendChild(tx);
      var rm = el('button', 'st-del', 'Убрать'); rm.type = 'button'; rm.setAttribute('data-id', m.id); rm.addEventListener('click', function () { if (rm.getAttribute('data-sure') !== '1') { rm.setAttribute('data-sure', '1'); rm.textContent = 'Точно убрать?'; rm.classList.add('sure'); return; } rm.disabled = true; SRV.shopStaffDel(p.id, m.id).then(function () { list = list.filter(function (q) { return q.id !== m.id; }); toast((m.name || 'Сотрудник') + ' больше не сотрудник. Доступ закрыт.'); draw(); }, function (e) { rm.disabled = false; toast(err(e)); }); }); r.appendChild(rm); box.appendChild(r);
    }); }
    if (list && list.length >= 10) { c.appendChild(el('p', 'st-none', 'Сотрудников уже десять — это предел.')); return; }
    var add = el('div', 'st-add'), i = el('input'); i.type = 'text'; i.id = 'stIn'; i.maxLength = 32; i.placeholder = '@имя сотрудника'; i.setAttribute('aria-label', '@имя сотрудника'); i.autocapitalize = 'off'; i.autocomplete = 'off'; add.appendChild(i);
    var go = el('button', 'me-ok', 'Добавить'); go.type = 'button'; go.id = 'stAdd'; add.appendChild(go); c.appendChild(add);
    var nt = el('p', 'mf-note'); nt.id = 'stErr'; nt.hidden = true; c.appendChild(nt);
    c.appendChild(el('p', 'dn-fine left', '@имя человек видит у себя в профиле, под своим именем. После добавления страница появится у него в «Моих заказах» — там он открывает «Пульт заказов».'));
    var send = function () { var v = i.value.trim(); if (!v) { i.focus(); return; } go.disabled = true; nt.hidden = true; SRV.shopStaffAdd(p.id, v).then(function (l) { list = l || []; toast('Сотрудник добавлен.'); draw(); }, function (e) { go.disabled = false; nt.textContent = err(e); nt.hidden = false; }); };
    go.addEventListener('click', send); i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { send(); } });
  }
  function open(p) {
    if (!p || !p.id) { return; }
    if (!sheet) { sheet = el('div', 'mn-sheet dn-sheet st-sheet'); sheet.id = 'stSheet'; sheet.hidden = true; sheet.appendChild(el('div', 'mn-card')); document.body.appendChild(sheet); sheet.addEventListener('click', function (e) { if (e.target === sheet) { sheet.hidden = true; } }); }
    cur = p; list = null; draw(); sheet.hidden = false;
    SRV.shopStaffList(p.id).then(function (l) { if (cur === p) { list = l || []; draw(); } }, function (e) { if (cur === p) { list = e && e.noFn ? false : []; draw(); if (!(e && e.noFn)) { toast(err(e)); } } });
  }
  window.APP_STAFF = { open: open, back: function () { if (sheet && !sheet.hidden) { sheet.hidden = true; return true; } return false; } };
}());
