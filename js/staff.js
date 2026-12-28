/* Сотрудники страницы дела. Хозяин приглашает человека по @имени; тот сам принимает приглашение и работает под своим аккаунтом.
   Два уровня: «Заказы» — только пульт заказов; «Вся страница» — ещё публикации, товары, меню, альбом и настройки приёма.
   Удалить и передать страницу, менять название и логотип, звать сотрудников и вносить в чёрный список может только хозяин. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, OK = !!(SRV && SRV.shopStaffList && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  if (!OK) { return; }
  var sheet = null, cur = null, box = null, newLvl = 1, tune = '';
  /* права по отдельности — как у администраторов в Telegram: хозяин включает только нужное */
  var RT = [['orders', 'Заказы', 'Принимать и выдавать заказы, брони, записи; вести клиентов'], ['chat', 'Переписка с клиентами', 'Отвечать клиентам от имени страницы в «Чатах клиентов»'], ['posts', 'Публикации и товары', 'Новости, объявления, товары, фото и видео в альбоме'], ['menu', 'Меню и цены', 'Блюда меню, услуги и цены на странице'], ['setup', 'Настройки приёма', 'Что принимаете, расписание, зоны зала'], ['coupons', 'Купоны', 'Гасить купоны клиентов']];
  var PRE = { 1: ['orders', 'coupons'], 2: ['orders', 'chat', 'posts', 'menu', 'setup', 'coupons'] };
  function rightsOf(m) { return Array.isArray(m.rights) ? m.rights : PRE[m.lvl === 2 ? 2 : 1].slice(); }
  function preset(m) { var r = rightsOf(m).slice().sort().join(); return r === PRE[1].slice().sort().join() ? 1 : (r === PRE[2].slice().sort().join() ? 2 : 0); }
  var LV = { 1: ['Заказы', 'принимает и выдаёт заказы, брони и записи, ведёт клиентов'], 2: ['Вся страница', 'ещё переписка с клиентами, публикации, товары, меню и настройки приёма'] };
  function el(t, c, x) { var e = document.createElement(t); if (c) { e.className = c; } if (x !== undefined) { e.textContent = x; } return e; }
  function toast(x) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(x); } }
  function err(e) { return e && e.noFn ? 'Нужно обновление базы: файлы «77» и «78 - сотрудники - права по отдельности».' : (e && e.message && !/fetch|network/i.test(e.message) ? e.message : 'Нет связи. Проверьте интернет.'); }
  /* переключатель уровня: две кнопки рядом, выбранная подсвечена */
  function seg(val, on, id) {
    var s = el('div', 'st-seg'); if (id) { s.id = id; } s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Что может сотрудник');
    [1, 2].forEach(function (l) { var b = el('button', l === val ? 'on' : '', LV[l][0]); b.type = 'button'; b.setAttribute('data-l', String(l)); b.setAttribute('aria-pressed', l === val ? 'true' : 'false'); b.addEventListener('click', function () { if (l !== val) { on(l, b); } }); s.appendChild(b); });
    return s;
  }
  function draw() {
    var c = sheet.firstChild, p = cur; c.textContent = '';
    var h = el('div', 'mf-head'), t = el('div', 'dn-h'); t.appendChild(el('h2', '', 'Сотрудники')); t.appendChild(el('span', '', p.name)); h.appendChild(t); var x = el('button', 'mn-x in', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', function () { sheet.hidden = true; }); h.appendChild(x); c.appendChild(h);
    c.appendChild(el('p', 'dn-fine left', 'Сотрудник входит под своим аккаунтом. Ваш пароль ему не нужен — никому его не давайте.'));
    var list = el('div', 'st-list'); list.id = 'stList'; c.appendChild(list);
    if (box === null) { list.appendChild(el('p', 'ppl-wait', 'Загружаю…')); return; }
    if (box === false) { list.appendChild(el('p', 'mf-note', 'Сотрудники появятся после обновления базы: нужен файл «76 - сотрудники страницы».')); return; }
    var L = box.list;
    if (!L.length) { list.appendChild(el('p', 'st-none', 'Сотрудников пока нет. Со страницей работаете только вы.')); }
    L.forEach(function (m) {
      var r = el('div', 'st-card' + (m.ok ? '' : ' wait')), top = el('div', 'st-row'), av = el('span', 'st-ava'); if (m.photo) { var im = el('img'); im.alt = ''; im.src = m.photo; av.appendChild(im); } else { av.textContent = (m.name || '?').charAt(0).toUpperCase(); } top.appendChild(av);
      var tx = el('span', 'st-tx'); tx.appendChild(el('b', '', m.name || 'Без имени')); tx.appendChild(el('small', m.ok ? '' : 'st-wait', m.ok ? '@' + m.handle : 'Ждём ответа · @' + m.handle)); top.appendChild(tx);
      var rm = el('button', 'st-del', m.ok ? 'Убрать' : 'Отменить'); rm.type = 'button'; rm.setAttribute('data-id', m.id);
      var back = null;
      rm.addEventListener('click', function () { if (rm.getAttribute('data-sure') !== '1') { rm.setAttribute('data-sure', '1'); rm.textContent = m.ok ? 'Да, убрать' : 'Да, отменить'; rm.classList.add('sure'); back = el('button', 'st-keep', m.ok ? 'Оставить' : 'Не отменять'); back.type = 'button'; back.addEventListener('click', function () { rm.removeAttribute('data-sure'); rm.classList.remove('sure'); rm.textContent = m.ok ? 'Убрать' : 'Отменить'; back.remove(); back = null; }); top.insertBefore(back, rm); return; } rm.disabled = true; if (back) { back.disabled = true; } SRV.shopStaffDel(p.id, m.id).then(function () { box.list = box.list.filter(function (q) { return q.id !== m.id; }); toast(m.ok ? (m.name || 'Сотрудник') + ' больше не сотрудник. Доступ закрыт.' : 'Приглашение отменено.'); draw(); }, function (e) { rm.disabled = false; toast(err(e)); }); });
      top.appendChild(rm); r.appendChild(top);
      if (!box.old) {
        var cur0 = preset(m), mine = rightsOf(m);
        r.appendChild(seg(cur0, function (l, b) { b.disabled = true; SRV.shopStaffLevel(p.id, m.id, l).then(function (d) { box = d; toast((m.name || 'Сотрудник') + ': ' + LV[l][0].toLowerCase() + '.'); draw(); }, function (e) { b.disabled = false; toast(err(e)); }); }));
        var names = RT.filter(function (x) { return mine.indexOf(x[0]) >= 0; }).map(function (x) { return x[1].toLowerCase(); });
        r.appendChild(el('small', 'st-hint', cur0 ? LV[cur0][1].charAt(0).toUpperCase() + LV[cur0][1].slice(1) + '.' : 'Свои права: ' + names.join(', ') + '.'));
        if (box.list[0] && Array.isArray(box.list[0].rights)) {
          var tb = el('button', 'st-tune', tune === m.id ? 'Свернуть' : 'Настроить права'); tb.type = 'button'; tb.setAttribute('data-id', m.id); tb.setAttribute('aria-expanded', tune === m.id ? 'true' : 'false'); tb.addEventListener('click', function () { tune = tune === m.id ? '' : m.id; draw(); }); r.appendChild(tb);
          if (tune === m.id) {
            var pan = el('div', 'st-rights'); pan.id = 'stRights';
            RT.forEach(function (x) {
              var on = mine.indexOf(x[0]) >= 0, sw = el('button', 'st-right' + (on ? ' on' : '')); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', on ? 'true' : 'false'); sw.setAttribute('data-r', x[0]);
              var tt = el('span', 'st-right-t'); tt.appendChild(el('b', '', x[1])); tt.appendChild(el('small', '', x[2])); sw.appendChild(tt); var k = el('i', 'st-sw'); k.appendChild(el('b')); sw.appendChild(k);
              sw.addEventListener('click', function () {
                var next = on ? mine.filter(function (q) { return q !== x[0]; }) : mine.concat([x[0]]);
                if (!next.length) { toast('Оставьте хотя бы одно право — или уберите сотрудника.'); return; }
                sw.disabled = true; SRV.shopStaffRights(p.id, m.id, next).then(function (d) { box = d; draw(); }, function (e) { sw.disabled = false; toast(err(e)); });
              });
              pan.appendChild(sw);
            });
            r.appendChild(pan);
          }
        }
      }
      list.appendChild(r);
    });
    var cnt = el('p', 'st-cnt', 'Сотрудников: ' + L.length + ' из ' + box.cap); cnt.id = 'stCnt'; c.appendChild(cnt);
    if (L.length >= box.cap) { var full = el('p', 'st-full', 'Это предел для страницы: ' + box.cap + '.'); full.id = 'stFull'; c.appendChild(full); }
    else {
      c.appendChild(el('h3', 'st-h', 'Пригласить'));
      var add = el('div', 'st-add'), i = el('input'); i.type = 'text'; i.id = 'stIn'; i.maxLength = 32; i.placeholder = '@имя сотрудника'; i.setAttribute('aria-label', '@имя сотрудника'); i.autocapitalize = 'off'; i.autocomplete = 'off'; add.appendChild(i);
      var go = el('button', 'me-ok', 'Пригласить'); go.type = 'button'; go.id = 'stAdd'; add.appendChild(go); c.appendChild(add);
      if (!box.old) { var hint = el('small', 'st-hint', ''); hint.id = 'stNewHint'; var paint = function () { hint.textContent = LV[newLvl][0] + ': ' + LV[newLvl][1] + '.'; }; var sg = seg(newLvl, function (l) { newLvl = l; var v = i.value; draw(); document.getElementById('stIn').value = v; }, 'stNewLvl'); c.appendChild(sg); paint(); c.appendChild(hint); }
      var nt = el('p', 'mf-note'); nt.id = 'stErr'; nt.hidden = true; c.appendChild(nt);
      c.appendChild(el('p', 'dn-fine left', '@имя человек видит у себя в профиле, под своим именем. Он получит приглашение на своей странице и сам решит: принять или отказаться.'));
      var send = function () { var v = i.value.trim(); if (!v) { i.focus(); return; } go.disabled = true; nt.hidden = true; SRV.shopStaffAdd(p.id, v, newLvl).then(function (d) { box = d; toast(d.old ? 'Сотрудник добавлен.' : 'Приглашение отправлено.'); draw(); }, function (e) { go.disabled = false; nt.textContent = err(e); nt.hidden = false; }); };
      go.addEventListener('click', send); i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { send(); } });
    }
    var no = el('p', 'st-never'); no.appendChild(el('b', '', 'Только вы, хозяин: ')); no.appendChild(document.createTextNode('удалить, скрыть или передать страницу, менять название, фото, логотип, описание, часы работы, вид дела и адрес, звать сотрудников, вносить клиентов в чёрный список.')); c.appendChild(no);
  }
  function open(p) {
    if (!p || !p.id) { return; }
    if (!sheet) { sheet = el('div', 'mn-sheet dn-sheet st-sheet'); sheet.id = 'stSheet'; sheet.hidden = true; sheet.appendChild(el('div', 'mn-card')); document.body.appendChild(sheet); sheet.addEventListener('click', function (e) { if (e.target === sheet) { sheet.hidden = true; } }); }
    cur = p; box = null; newLvl = 1; tune = ''; draw(); sheet.hidden = false;
    SRV.shopStaffList(p.id).then(function (d) { if (cur === p) { box = d; draw(); } }, function (e) { if (cur === p) { box = e && e.noFn ? false : { cap: 2, old: false, list: [] }; draw(); if (!(e && e.noFn)) { toast(err(e)); } } });
  }
  window.APP_STAFF = { open: open, back: function () { if (sheet && !sheet.hidden) { sheet.hidden = true; return true; } return false; } };
}());
