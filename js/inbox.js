/* «Сообщения» страницы дела: общая переписка с клиентами.
   Клиент пишет странице, а не человеку. Отвечают хозяин и сотрудники с правом «переписка»; вся история остаётся у страницы.
   Сам разговор открывается в обычном чате — с фото, голосовыми и ответами. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, OK = !!(SRV && SRV.shopInbox && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  if (!OK) { return; }
  var $ = function (id) { return document.getElementById(id); };
  var box = null, cur = null, list = null, timer = null, counts = {}, off = false;
  function el(t, c, x) { var e = document.createElement(t); if (c) { e.className = c; } if (x !== undefined) { e.textContent = x; } return e; }
  function toast(x) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(x); } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function when(iso) { var d = new Date(iso), n = new Date(); return d.toDateString() === n.toDateString() ? pad(d.getHours()) + ':' + pad(d.getMinutes()) : pad(d.getDate()) + '.' + pad(d.getMonth() + 1); }
  function many(n, a, b, c) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? c : (k === 1 ? a : (k > 1 && k < 5 ? b : c))); }
  function stop() { window.clearInterval(timer); timer = null; }
  function close() { if (box) { box.hidden = true; } stop(); }
  function draw() {
    var body = $('ibBody'); body.textContent = '';
    $('ibSub').textContent = cur ? cur.name : '';
    if (list === null) { body.appendChild(el('p', 'ppl-wait', 'Загружаю…')); return; }
    if (list === false) { body.appendChild(el('p', 'ib-none', 'Общая переписка страницы появится после обновления базы: нужен файл «81 - общая переписка страницы».')); return; }
    if (!list.length) {
      var e = el('div', 'ib-empty'); e.appendChild(el('b', '', 'Сообщений пока нет')); e.appendChild(el('span', '', 'Когда клиент нажмёт «Написать» на вашей странице, переписка появится здесь. Ответить сможете вы и сотрудники с правом «переписка».')); body.appendChild(e); return;
    }
    var wait = list.filter(function (c) { return Number(c.unread) > 0; }).length;
    var head = el('p', 'ib-count', wait ? 'Ждут ответа: ' + wait : 'Всем ответили'); head.id = 'ibCount'; head.classList.toggle('hot', !!wait); body.appendChild(head);
    list.forEach(function (c) {
      var p = c.person || { id: c.client, name: 'Клиент', photo: '' }, n = Number(c.unread) || 0;
      var b = el('button', 'pe-row ib-row' + (n ? ' unread' : '')); b.type = 'button'; b.setAttribute('data-chat', c.id);
      var a = el('span', 'ch-ava'); if (p.photo) { var im = el('img'); im.alt = ''; im.src = p.photo; a.appendChild(im); } else { a.textContent = (p.name || '?').trim().charAt(0).toUpperCase(); } b.appendChild(a);
      var mid = el('span', 'pe-mid'); mid.appendChild(el('strong', '', p.name || 'Клиент')); mid.appendChild(el('span', '', (c.last_ours ? (c.last_by ? c.last_by + ': ' : 'Вы: ') : '') + String(c.last_text || '').replace(/\n‹[^›]*›\s*$/, ''))); b.appendChild(mid);
      var right = el('span', 'pe-right'); right.appendChild(el('span', 'pe-time', when(c.last_at))); if (n) { right.appendChild(el('span', 'pe-badge', n > 99 ? '99+' : String(n))); } b.appendChild(right);
      b.addEventListener('click', function () { var pg = cur; close(); if (window.APP_BIZ && window.APP_BIZ.hide) { window.APP_BIZ.hide(); } window.APP_CHAT.openTeam(c.id, p, pg); });
      body.appendChild(b);
    });
  }
  function load(quiet) {
    var p = cur; if (!p) { return; }
    SRV.shopInbox(p.id).then(function (l) { if (cur !== p) { return; } var sig = JSON.stringify(l), was = JSON.stringify(list); list = l; if (sig !== was) { draw(); } counts[p.id] = l.filter(function (c) { return Number(c.unread) > 0; }).length; paint(); },
      function (e) { if (cur !== p) { return; } if (e && e.noFn) { list = false; draw(); stop(); } else if (!quiet) { list = list || []; draw(); toast(e && e.message && !/fetch|network/i.test(e.message) ? e.message : 'Нет связи. Проверьте интернет.'); } });
  }
  function open(p) {
    if (!p || !p.id) { return; }
    if (!box) {
      box = el('section', 'ppl pv ib'); box.id = 'inbox'; box.hidden = true;
      var head = el('header', 'ppl-head'), back = el('button', 'ppl-back', '‹'); back.type = 'button'; back.id = 'ibBack'; back.setAttribute('aria-label', 'Назад'); back.addEventListener('click', close);
      var tt = el('div', 'ib-tt'); tt.appendChild(el('h2', 'ppl-title', 'Чаты клиентов')); var sub = el('span', 'ib-sub'); sub.id = 'ibSub'; tt.appendChild(sub);
      head.appendChild(back); head.appendChild(tt); box.appendChild(head);
      var body = el('div', 'ib-body'); body.id = 'ibBody'; box.appendChild(body); document.body.appendChild(box);
    }
    cur = p; list = null; draw(); box.hidden = false; load(false);
    stop(); timer = window.setInterval(function () { if (!document.hidden && box && !box.hidden) { load(true); } }, 6000);
  }
  /* кнопка «Сообщения» на странице: число клиентов, которые ждут ответа */
  var btnPage = null;
  function paint() { var b = $('bvInboxBtn'); if (!b || !btnPage) { return; } var n = counts[btnPage.id] || 0; $('bvInboxV').textContent = n ? many(n, 'ждёт', 'ждут', 'ждут') : 'новых нет'; b.classList.toggle('hot', !!n); }
  function badge() {
    if (off) { return Promise.resolve(counts); }
    return SRV.shopInboxBadge().then(function (l) { counts = {}; l.forEach(function (x) { counts[x.shop] = Number(x.unread) || 0; }); paint(); return counts; }, function (e) { if (e && e.noFn) { off = true; var b = $('bvInboxBtn'); if (b) { b.hidden = true; } } return counts; });
  }
  function button(p, on) {
    var b = $('bvInboxBtn'); btnPage = on ? p : null;
    if (!b) {
      var host = $('bvManage'); if (!host) { return; }
      b = el('button', 'pf-rb bz-menubtn'); b.type = 'button'; b.id = 'bvInboxBtn'; b.setAttribute('aria-label', 'Чаты клиентов');
      var ic = el('span', 'pf-ric'); ic.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h16v11H9l-5 4z"></path><path d="M8 9.5h8M8 13h5"></path></svg>';
      b.appendChild(ic); b.appendChild(el('span', 'pf-rl', 'Чаты')); var v = el('b', 'bz-rv'); v.id = 'bvInboxV'; b.appendChild(v);
      b.addEventListener('click', function () { if (btnPage) { open(btnPage); } });
      var after = $('bvDineBtn'); if (after && after.parentNode === host) { host.insertBefore(b, after.nextSibling); } else { host.appendChild(b); }
    }
    b.hidden = !on || off; if (on && !off) { paint(); badge(); }
  }
  window.setInterval(function () { if (!document.hidden && btnPage && $('bizView') && !$('bizView').hidden) { badge(); } }, 20000);
  /* уведомление команде ведёт сюда: ?box=страница */
  (function () {
    var m = /[?&]box=([A-Za-z0-9-]{6,40})(?:&|$)/.exec(window.location.search); if (!m) { return; }
    try { var u = new URL(window.location.href); u.searchParams.delete('box'); window.history.replaceState(null, '', u.pathname + (u.search || '')); } catch (e) { /* адрес останется как был */ }
    var n = 0, go = function () { n += 1; var B = window.APP_BIZ, p = B && B.pages ? B.pages().concat(B.team ? B.team() : []).filter(function (x) { return x.id === m[1]; })[0] : null; if (p && B.view) { B.view(p); open(p); return; } if (n < 30) { window.setTimeout(go, 500); } };
    window.setTimeout(go, 900);
  }());
  window.APP_INBOX = { open: open, button: button, badge: badge, counts: function () { return counts; },
    /* вернуться из разговора: снова страница и список сообщений */
    reopen: function (pg) { var B = window.APP_BIZ, p = B && B.work ? B.pages().concat(B.team ? B.team() : []).filter(function (x) { return x.id === pg.id; })[0] : null; if (p && B.view) { B.view(p); open(p); } else if (window.APP_ME) { window.APP_ME.open(); } },
    back: function () { if (box && !box.hidden) { close(); return true; } return false; } };
}());
