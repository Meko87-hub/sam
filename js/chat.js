/* Люди и чат. Переписка двух людей, как в привычных мессенджерах: список чатов, поиск по имени,
   сообщения с отметками «доставлено» и «прочитано».
   Новые сообщения приложение само запрашивает у сервера раз в несколько секунд: так чат работает
   и там, где постоянное соединение обрывается (в том числе через VPN). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var people = $('people'), chat = $('chat');
  var chats = [], cur = null, msgs = [], lastId = 0, timer = null, listTimer = null, seenUnread = -1, sending = false;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hm(iso) { var d = new Date(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  var MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  function dayKey(iso) { var d = new Date(iso); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
  function dayName(iso) {
    var d = new Date(iso), now = new Date(), y = new Date(now.getTime() - 86400000);
    if (dayKey(iso) === dayKey(now.toISOString())) { return 'Сегодня'; }
    if (dayKey(iso) === dayKey(y.toISOString())) { return 'Вчера'; }
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() !== now.getFullYear() ? ' ' + d.getFullYear() : '');
  }
  function when(iso) { return dayKey(iso) === dayKey(new Date().toISOString()) ? hm(iso) : dayName(iso).toLowerCase(); }
  function status(p) {
    if (!p || !p.seen_at) { return p && p.handle ? '@' + p.handle : ''; }
    var min = (Date.now() - new Date(p.seen_at).getTime()) / 60000;
    if (min < 3) { return 'в сети'; }
    if (min < 60) { return 'был(а) ' + Math.max(1, Math.round(min)) + ' мин. назад'; }
    return 'был(а) ' + when(p.seen_at) + (dayKey(p.seen_at) === dayKey(new Date().toISOString()) ? '' : '');
  }
  function avatar(box, p) {
    box.textContent = '';
    if (p && p.photo) { var i = el('img'); i.src = p.photo; i.alt = ''; box.appendChild(i); }
    else { box.textContent = ((p && p.name) || '?').trim().charAt(0).toUpperCase(); }
  }
  function info(text, bad) { $('peInfo').textContent = text || ''; $('peInfo').classList.toggle('warn', !!bad); }
  function hasPage() { return !!(window.APP_ME && window.APP_ME.ready && window.APP_ME.ready()); }
  function hideOthers() {
    if (window.APP_SAM) { window.APP_SAM.stop(); }
    ['assistant', 'deals', 'request', 'flow'].forEach(function (id) { var n = $(id); if (n) { n.hidden = true; } });
    if (window.APP_ME) { window.APP_ME.hide(); }
  }

  /* ---------- список чатов и поиск ---------- */
  function row(p, sub, time, unread, onTap) {
    var b = el('button', 'pe-row'); b.type = 'button';
    var a = el('span', 'ch-ava'); avatar(a, p); b.appendChild(a);
    var mid = el('span', 'pe-mid'); mid.appendChild(el('strong', '', p.name || 'Человек')); mid.appendChild(el('span', '', sub)); b.appendChild(mid);
    var right = el('span', 'pe-right'); if (time) { right.appendChild(el('span', 'pe-time', time)); } if (unread) { right.appendChild(el('span', 'pe-badge', unread > 99 ? '99+' : String(unread))); }
    b.appendChild(right);
    b.addEventListener('click', onTap);
    return b;
  }
  function drawChats() {
    var box = $('peList'); box.textContent = '';
    var pinned = window.APP_ME && window.APP_ME.saved ? window.APP_ME.saved() : [];
    if (pinned.length) {
      var strip = el('div', 'pe-pins'); strip.setAttribute('aria-label', 'Закреплённые люди');
      pinned.forEach(function (p) {
        var b = el('button', 'pe-pin'); b.type = 'button'; var a = el('span', 'ch-ava'); avatar(a, p); b.appendChild(a); b.appendChild(el('span', '', p.name || '@' + p.handle));
        b.addEventListener('click', function () { window.APP_ME.show(p); SRV.person(p.id).then(function (full) { if (full && !$('me').hidden) { window.APP_ME.show(full); } }).catch(function () {}); });
        strip.appendChild(b);
      });
      box.appendChild(strip);
    }
    chats.forEach(function (c) {
      box.appendChild(row(c.other, (c.lastMine && c.lastText ? 'Вы: ' : '') + (c.lastText || 'Напишите первым'), c.lastText ? when(c.lastAt) : '', c.unread, function () { openChat(c.id, c.other); }));
    });
    var empty = $('peEmpty');
    empty.hidden = chats.length > 0 || !hasPage();
    empty.textContent = 'Чатов пока нет. Найдите человека по имени и напишите ему.';
    badge();
  }
  function badge() {
    var n = chats.reduce(function (s, c) { return s + c.unread; }, 0);
    $('dockPeople').classList.toggle('news', n > 0);
    return n;
  }
  function loadChats(quiet) {
    if (!ONLINE || !hasPage()) { return Promise.resolve(); }
    return SRV.chats().then(function (list) {
      var before = seenUnread; chats = list;
      var n = badge();
      if (!people.hidden && !$('peQ').value.trim()) { drawChats(); info(''); }
      /* новое сообщение, а человек не в этом чате: говорим один раз */
      if (before >= 0 && n > before) {
        var fresh = list.filter(function (c) { return c.unread > 0 && !(cur && cur.id === c.id && !chat.hidden); })[0];
        if (fresh && window.APP_SAM && window.APP_SAM.notify) { window.APP_SAM.notify('Новое сообщение: ' + fresh.other.name + '.', function () { openChat(fresh.id, fresh.other); }); }
      }
      seenUnread = n;
    }).catch(function () { if (!quiet && !people.hidden) { info('Нет связи с сервером. Чаты появятся, когда связь вернётся.', true); } });
  }
  var findTimer = null;
  function find() {
    var q = $('peQ').value.trim();
    window.clearTimeout(findTimer);
    if (q.replace(/^@/, '').length < 2) { $('peSub').textContent = 'Чаты и поиск'; drawChats(); return; }
    findTimer = window.setTimeout(function () {
      SRV.findPeople(q).then(function (list) {
        if ($('peQ').value.trim() !== q) { return; }
        var box = $('peList'); box.textContent = ''; $('peSub').textContent = 'Поиск';
        list.forEach(function (p) { box.appendChild(row(p, '@' + p.handle + (p.city ? ' · ' + p.city : ''), '', 0, function () { window.APP_ME.show(p); })); });
        $('peEmpty').hidden = list.length > 0; $('peEmpty').textContent = 'Никого не нашлось. Проверьте имя: его пишут латинскими буквами, как в @meret.';
        info('');
      }).catch(function () { info('Поиск не получился: нет связи с сервером.', true); });
    }, 350);
  }
  function openPeople() {
    hideOthers(); chat.hidden = true; stopPolling();
    $('peQ').value = ''; $('peSub').textContent = 'Чаты и поиск'; info('');
    var gate = !hasPage();
    $('peGate').hidden = !gate; $('peQ').disabled = gate || !ONLINE;
    if (!ONLINE) { $('peGate').hidden = true; info('В режиме показа чат выключен.'); }
    people.hidden = false; drawChats();
    loadChats();
    window.clearInterval(listTimer);
    listTimer = window.setInterval(function () { if (!document.hidden && (!people.hidden || chat.hidden)) { loadChats(true); } }, 12000);
  }

  /* ---------- переписка ---------- */
  function bubble(m, prev) {
    var frag = document.createDocumentFragment();
    if (!prev || dayKey(prev.at) !== dayKey(m.at)) { frag.appendChild(el('div', 'ch-day', dayName(m.at))); }
    var b = el('div', 'ch-msg ' + (m.mine ? 'mine' : 'theirs') + (m.pending ? ' pending' : '') + (m.failed ? ' failed' : ''));
    b.setAttribute('data-id', m.id);
    b.appendChild(el('span', 'ch-text', m.text));
    var meta = el('span', 'ch-meta', hm(m.at));
    if (m.mine) { var t = el('i', 'ch-tick' + (m.read ? ' read' : '')); t.setAttribute('aria-label', m.failed ? 'не отправлено' : (m.pending ? 'отправляется' : (m.read ? 'прочитано' : 'доставлено'))); meta.appendChild(t); }
    b.appendChild(meta);
    if (m.failed) { var again = el('button', 'ch-again', 'Не отправлено. Повторить'); again.type = 'button'; again.addEventListener('click', function () { msgs = msgs.filter(function (x) { return x !== m; }); drawLog(true); post(m.text); }); b.appendChild(again); }
    frag.appendChild(b);
    return frag;
  }
  function atBottom() { var l = $('chLog'); return l.scrollHeight - l.scrollTop - l.clientHeight < 80; }
  function drawLog(stick) {
    var log = $('chLog'), was = atBottom();
    log.textContent = '';
    if (!msgs.length) { log.appendChild(el('div', 'ch-first', 'Это начало переписки. Поздоровайтесь.')); }
    msgs.forEach(function (m, i) { log.appendChild(bubble(m, msgs[i - 1])); });
    if (stick || was) { log.scrollTop = log.scrollHeight; }
  }
  function note(text) { $('chNote').textContent = text || ''; $('chNote').hidden = !text; }
  function poll() {
    if (!cur || chat.hidden || document.hidden) { return; }
    var id = cur.id;
    Promise.all([SRV.messages(id, lastId), SRV.readUpTo(id)]).then(function (res) {
      if (!cur || cur.id !== id) { return; }
      var fresh = res[0].filter(function (m) { return !msgs.some(function (x) { return x.id === m.id; }); }), upTo = res[1], changed = false;
      if (fresh.length) {
        /* своё сообщение, пришедшее с сервера, заменяет временную копию */
        fresh.forEach(function (m) { if (m.mine) { msgs = msgs.filter(function (x) { return !(x.pending && x.text === m.text); }); } msgs.push(m); lastId = Math.max(lastId, m.id); });
        changed = true;
        if (fresh.some(function (m) { return !m.mine; })) { SRV.markRead(id).catch(function () {}); }
      }
      msgs.forEach(function (m) { if (m.mine && !m.read && !m.pending && m.id <= upTo) { m.read = true; changed = true; } });
      if (changed) { drawLog(false); }
      note('');
    }).catch(function () { note('Нет связи. Сообщения появятся, когда связь вернётся.'); });
  }
  function stopPolling() { window.clearInterval(timer); timer = null; }
  function openChat(id, other) {
    hideOthers(); people.hidden = true; $('chMenuBox').hidden = true; $('chMenu').setAttribute('aria-expanded', 'false');
    cur = { id: id, other: other, blocked: false }; msgs = []; lastId = 0;
    avatar($('chAva'), other); $('chName').textContent = other.name || 'Человек'; $('chStatus').textContent = status(other);
    $('chText').value = ''; grow(); $('chSend').disabled = true; note('');
    $('chLog').textContent = ''; $('chLog').appendChild(el('div', 'ch-first', 'Загружаю переписку…'));
    chat.hidden = false;
    SRV.messages(id, 0).then(function (list) {
      if (!cur || cur.id !== id) { return; }
      msgs = list; lastId = list.length ? list[list.length - 1].id : 0; drawLog(true);
      if (list.some(function (m) { return !m.mine && !m.read; })) { SRV.markRead(id).then(function () { loadChats(true); }).catch(function () {}); }
    }).catch(function () { $('chLog').textContent = ''; note('Не получилось загрузить переписку: нет связи.'); });
    SRV.isBlocked(other.id).then(function (b) { if (cur && cur.id === id) { cur.blocked = b; drawBlock(); } }).catch(function () {});
    SRV.person(other.id).then(function (p) { if (p && cur && cur.id === id) { cur.other = p; $('chStatus').textContent = status(p); } }).catch(function () {});
    stopPolling(); timer = window.setInterval(poll, 3000);
  }
  /* Написать человеку со страницы: чат создаётся на сервере, если его ещё нет. */
  function openWith(person) {
    if (!ONLINE) { if (window.APP_SAM) { window.APP_SAM.toast('В режиме показа чат выключен.'); } return; }
    if (!hasPage()) { if (window.APP_SAM) { window.APP_SAM.toast('Сначала заполните свою страницу: имя и @имя.'); } window.APP_ME.edit(); return; }
    SRV.openChat(person.id).then(function (id) { openChat(id, person); })
      .catch(function (e) { if (window.APP_SAM) { window.APP_SAM.toast(/ограничил/.test(e.message) ? 'Этот человек ограничил переписку.' : 'Чат не открылся: нет связи с сервером.'); } });
  }
  function post(text) {
    if (!cur) { return; }
    var id = cur.id, tmp = { id: 'tmp' + Date.now(), text: text, at: new Date().toISOString(), mine: true, read: false, pending: true };
    msgs.push(tmp); drawLog(true);
    SRV.sendMessage(id, text).then(function (m) {
      if (!cur || cur.id !== id) { return; }
      var i = msgs.indexOf(tmp);
      if (msgs.some(function (x) { return x.id === m.id; })) { if (i >= 0) { msgs.splice(i, 1); } } else if (i >= 0) { msgs[i] = m; } else { msgs.push(m); }
      lastId = Math.max(lastId, m.id); drawLog(true);
    }).catch(function (e) {
      tmp.pending = false; tmp.failed = true;
      if (cur && cur.id === id) { drawLog(true); if (/row-level|policy|42501/i.test(e.message + ' ' + e.code)) { note('Сообщение не отправлено: этот человек ограничил переписку.'); } }
    });
  }
  function grow() { var t = $('chText'); t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 132) + 'px'; }
  $('chText').addEventListener('input', function () { grow(); $('chSend').disabled = !this.value.trim(); });
  $('chText').addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !ev.shiftKey && window.matchMedia('(pointer: fine)').matches) { ev.preventDefault(); $('chForm').requestSubmit(); } });
  $('chForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var text = $('chText').value.replace(/\s+$/, '').replace(/^\s+/, '');
    if (!text || sending) { return; }
    $('chText').value = ''; grow(); $('chSend').disabled = true; $('chText').focus();
    post(text);
  });
  function drawBlock() { $('chBlock').textContent = cur && cur.blocked ? 'Разблокировать' : 'Заблокировать'; note(cur && cur.blocked ? 'Вы заблокировали этого человека. Он не может вам писать.' : ''); }
  $('chMenu').addEventListener('click', function () { var box = $('chMenuBox'); box.hidden = !box.hidden; this.setAttribute('aria-expanded', box.hidden ? 'false' : 'true'); $('chReport').textContent = 'Пожаловаться'; });
  $('chBlock').addEventListener('click', function () {
    if (!cur) { return; }
    var now = !cur.blocked, id = cur.other.id;
    (now ? SRV.block(id) : SRV.unblock(id)).then(function () { if (cur) { cur.blocked = now; drawBlock(); $('chMenuBox').hidden = true; } })
      .catch(function () { note('Не получилось: нет связи с сервером.'); });
  });
  $('chReport').addEventListener('click', function () {
    if (!cur) { return; }
    if (this.getAttribute('data-sure') !== cur.id) { this.setAttribute('data-sure', cur.id); this.textContent = 'Отправить жалобу на спам или оскорбления?'; return; }
    this.removeAttribute('data-sure');
    SRV.report(cur.other.id, 'other').then(function () { $('chMenuBox').hidden = true; if (window.APP_SAM) { window.APP_SAM.toast('Жалоба отправлена. Мы её рассмотрим.'); } })
      .catch(function () { note('Жалоба не отправилась: нет связи с сервером.'); });
  });
  $('chWho').addEventListener('click', function () { if (cur) { stopPolling(); chat.hidden = true; window.APP_ME.show(cur.other); } });
  $('chBack').addEventListener('click', function () { stopPolling(); cur = null; openPeople(); });
  $('peClose').addEventListener('click', function () { people.hidden = true; });
  $('peQ').addEventListener('input', find);
  $('peGateBtn').addEventListener('click', function () { people.hidden = true; window.APP_ME.edit(); });
  $('dockPeople').addEventListener('click', function () { if (ONLINE) { openPeople(); } else if (window.APP_ME) { window.APP_ME.demo(true); } });

  /* Пока приложение на экране: отмечаемся «в сети» и следим за новыми сообщениями. */
  if (ONLINE) {
    window.setInterval(function () { if (!document.hidden && hasPage()) { SRV.seen().catch(function () {}); if (people.hidden && chat.hidden) { loadChats(true); } } }, 30000);
    window.setTimeout(function () { if (hasPage()) { SRV.seen().catch(function () {}); loadChats(true); } }, 2500);
  }

  window.APP_CHAT = { open: openPeople, openWith: openWith, hide: function () { people.hidden = true; chat.hidden = true; stopPolling(); }, online: ONLINE };
})();
