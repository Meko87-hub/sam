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
  var drawn = {};   // какие сообщения уже были на экране: появление показываем один раз
  var ONLY_EMOJI = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*\s*){1,3}$/u;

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
    var live = p && p.seen_at && (Date.now() - new Date(p.seen_at).getTime()) < 180000;
    var b = el('button', 'pe-row' + (live ? ' on' : '') + (unread ? ' unread' : '')); b.type = 'button';
    var a = el('span', 'ch-ava'); avatar(a, p); b.appendChild(a);
    var nm = el('strong', '', p.name || 'Человек'); if (p && window.APP_BDAY && window.APP_BDAY.is(p.id)) { nm.classList.add('bd-name'); nm.setAttribute('title', 'Сегодня день рождения'); }
    var mid = el('span', 'pe-mid'); mid.appendChild(nm); mid.appendChild(el('span', '', sub)); b.appendChild(mid);
    var right = el('span', 'pe-right'); if (time) { right.appendChild(el('span', 'pe-time', time)); } if (unread) { right.appendChild(el('span', 'pe-badge', unread > 99 ? '99+' : String(unread))); }
    b.appendChild(right);
    b.addEventListener('click', onTap);
    return b;
  }
  /* На ноутбуке список чатов стоит рядом с перепиской, поэтому обновляется и при открытом чате. */
  function listOn() { return !people.hidden || (!chat.hidden && !!window.APP_WEB && window.APP_WEB.on()); }
  function drawChats() {
    var box = $('peList'); box.textContent = '';
    /* у кого из друзей и подписок сегодня день рождения: нажал — сразу чат с ним */
    var born = window.APP_BDAY ? window.APP_BDAY.today() : [];
    if (born.length) {
      var bw = el('div', 'pe-bd'); bw.id = 'peBday';
      bw.appendChild(el('div', 'pe-bd-title', born.length === 1 ? 'Сегодня день рождения' : 'Сегодня дни рождения'));
      var bs = el('div', 'pe-pins pe-bd-strip'); bs.setAttribute('aria-label', 'У них сегодня день рождения');
      born.forEach(function (p) {
        var b = el('button', 'pe-pin pe-bd-one'); b.type = 'button'; b.setAttribute('aria-label', 'Поздравить: ' + (p.name || '@' + p.handle));
        var a = el('span', 'ch-ava'); avatar(a, p); b.appendChild(a); b.appendChild(el('span', '', p.name || '@' + p.handle)); b.appendChild(el('em', '', 'Поздравить'));
        b.addEventListener('click', function () { openWith(p); });
        bs.appendChild(b);
      });
      bw.appendChild(bs); box.appendChild(bw);
    }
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
      var rw; box.appendChild(swipeRow(c, rw = row(c.other, (c.lastMine && c.lastText ? 'Вы: ' : '') + (oneLine(c.lastText) || 'Напишите первым'), c.lastText ? when(c.lastAt) : '', c.unread, function () { openChat(c.id, c.other); })));
      if (cur && cur.id === c.id && !chat.hidden) { rw.classList.add('now'); }
    });
    var empty = $('peEmpty');
    empty.hidden = chats.length > 0 || !hasPage();
    empty.textContent = 'Чатов пока нет. Найдите человека по имени и напишите ему.';
    badge();
  }
  /* ---------- удалить чат: удержание или свайп справа налево ---------- */
  var HOLD = 600, OPEN = 88, opened = null;
  function shut(item) { if (item) { item.classList.remove('open', 'moving'); item.querySelector('.pe-row').style.transform = ''; } if (opened === item) { opened = null; } }
  function swipeRow(c, b) {
    var item = el('div', 'pe-item'), del = el('button', 'pe-del', 'Удалить'); del.type = 'button'; del.tabIndex = -1;
    del.addEventListener('click', function (e) { e.stopPropagation(); ask(c); });
    item.appendChild(del); item.appendChild(b);
    var x0 = 0, y0 = 0, dx = 0, mode = '', hold = null, base = 0, eat = false;
    function stopHold() { window.clearTimeout(hold); hold = null; b.classList.remove('holding'); }
    b.addEventListener('pointerdown', function (e) {
      if (e.button) { return; } x0 = e.clientX; y0 = e.clientY; dx = 0; mode = ''; eat = false; base = item.classList.contains('open') ? -OPEN : 0;
      if (opened && opened !== item) { shut(opened); }
      b.classList.add('holding');
      hold = window.setTimeout(function () { hold = null; b.classList.remove('holding'); eat = true; if (navigator.vibrate) { try { navigator.vibrate(15); } catch (er) { /* без вибрации */ } } shut(item); ask(c); }, HOLD);
    });
    b.addEventListener('pointermove', function (e) {
      var mx = e.clientX - x0, my = e.clientY - y0;
      if (!mode && (Math.abs(mx) > 8 || Math.abs(my) > 8)) { stopHold(); mode = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (mode === 'x') { item.classList.add('moving'); b.style.transition = 'none'; try { b.setPointerCapture(e.pointerId); } catch (er) { /* без захвата */ } } }
      if (mode === 'x') { dx = Math.max(-OPEN - 24, Math.min(0, base + mx)); b.style.transform = 'translateX(' + dx + 'px)'; }
    });
    function end() {
      stopHold();
      if (mode === 'x') { eat = true; b.style.transition = ''; if (dx < -OPEN / 2) { item.classList.remove('moving'); item.classList.add('open'); b.style.transform = 'translateX(' + (-OPEN) + 'px)'; opened = item; } else { shut(item); } }
      mode = '';
    }
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', function () { stopHold(); if (mode === 'x') { b.style.transition = ''; shut(item); } mode = ''; });
    b.addEventListener('pointerleave', function () { if (mode !== 'x') { stopHold(); } });
    /* на ноутбуке правая кнопка мыши — то же, что долгое нажатие */
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); if (document.documentElement.classList.contains('web')) { stopHold(); shut(item); ask(c); } });
    /* после жеста касание не открывает чат; открытую строку первое касание просто закрывает */
    b.addEventListener('click', function (e) { if (eat || (item.classList.contains('open') && mode === '')) { if (!eat) { shut(item); } eat = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    return item;
  }
  var asking = null;
  function ask(c) {
    asking = c; var name = (c.other && c.other.name) || 'Человек';
    $('peAskTitle').textContent = 'Удалить чат «' + name + '»?';
    $('peAskText').textContent = 'Переписка исчезнет только у вас. У собеседника она останется. Если вам напишут снова, чат вернётся с новыми сообщениями.';
    $('peAsk').hidden = false; $('peAskYes').focus();
  }
  function closeAsk() { $('peAsk').hidden = true; asking = null; }
  $('peAskNo').addEventListener('click', closeAsk);
  $('peAsk').addEventListener('click', function (e) { if (e.target === $('peAsk')) { closeAsk(); } });
  $('peAskYes').addEventListener('click', function () { var c = asking; closeAsk(); if (c) { removeChat(c, false); } });
  /* Удаление: строка сразу уходит из списка; если сервер не ответил — возвращается с объяснением. */
  function removeChat(c, fromChat) {
    var keep = chats.slice(); chats = chats.filter(function (x) { return x.id !== c.id; }); if (opened) { opened = null; }
    if (fromChat) { stopPolling(); cur = null; openPeople(); } else { drawChats(); }
    return SRV.deleteChat(c.id).then(function () { toast('Чат удалён.'); loadChats(true); }).catch(function (e) {
      chats = keep; if (listOn() && !$('peQ').value.trim()) { drawChats(); }
      info(e && e.noFn ? 'Удаление чатов включится после обновления базы.' : 'Чат не удалился: нет связи с сервером. Попробуйте ещё раз.', true);
    });
  }
  function badge() {
    var n = chats.reduce(function (s, c) { return s + c.unread; }, 0);
    $('dockPeople').classList.toggle('news', n > 0);
    return n;
  }
  /* веб-версия: список рядом с перепиской, поэтому своё сообщение сразу видно и в нём */
  function sentList() { if (listOn()) { loadChats(true); } }
  function loadChats(quiet) {
    if (!ONLINE || !hasPage()) { return Promise.resolve(); }
    return SRV.chats().then(function (list) {
      var before = seenUnread; chats = list;
      var n = badge();
      if (listOn() && !$('peQ').value.trim()) { drawChats(); info(''); }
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
    var digits = q.replace(/[\s\-()]/g, ''), byNum = /^\d{3,}$/.test(digits);   // ищут по номеру в приложении
    if (byNum && [5, 6, 7, 8, 9, 12].indexOf(digits.length) < 0) { window.clearTimeout(findTimer); $('peList').textContent = ''; $('peSub').textContent = 'Поиск по номеру'; $('peEmpty').hidden = false; $('peEmpty').textContent = digits.length < 5 ? 'Введите 7 последних цифр номера, если человек из вашего города, или все 12. Осталось: ' + (7 - digits.length) + '.' : (digits.length < 12 ? 'Для другого города нужны все 12 цифр. Осталось: ' + (12 - digits.length) + '.' : 'В номере 12 цифр. Проверьте, нет ли лишних.'); return; }
    findTimer = window.setTimeout(function () {
      SRV.findPeople(q).then(function (list) {
        if ($('peQ').value.trim() !== q) { return; }
        var box = $('peList'); box.textContent = ''; $('peSub').textContent = 'Поиск';
        list.forEach(function (p) { box.appendChild(row(p, (p.num && window.APP_NUM ? window.APP_NUM.fmt(p.num) + ' · ' : '') + '@' + p.handle + (p.city ? ' · ' + p.city : ''), '', 0, function () { window.APP_ME.show(p); })); });
        /* по номеру находятся и страницы дел */
        if (byNum && SRV.shopNumberFind) {
          SRV.shopNumberFind(digits).then(function (shops) {
            if ($('peQ').value.trim() !== q || !shops.length) { return; }
            shops.forEach(function (s) {
              var r = row({ name: s.name, handle: '', photo: '' }, (window.APP_NUM ? window.APP_NUM.fmt(s.num) + ' · ' : '') + 'Страница дела' + (s.city ? ' · ' + s.city : ''), '', 0, function () {
                SRV.shopById(s.id).then(function (full) { if (full && window.APP_BIZ) { people.hidden = true; window.APP_BIZ.view(full); } }, function () { info('Страница не открылась: нет связи с сервером.', true); });
              });
              r.classList.add('pe-shop'); box.appendChild(r);
            });
            $('peEmpty').hidden = true;
          }).catch(function () {});
        }
        $('peEmpty').hidden = list.length > 0; $('peEmpty').textContent = byNum ? (digits.length === 7 ? 'В вашем городе такого номера нет. Если человек из другого города, введите все 12 цифр.' : (digits.length < 12 ? 'Такого номера нет. Для обычного номера введите 7 цифр (свой город) или все 12.' : 'По этому номеру никого нет. Проверьте цифры.')) : 'Никого не нашлось. Проверьте имя: его пишут латинскими буквами, как в @meret.';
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
    loadChats(); if (window.APP_BDAY) { window.APP_BDAY.refresh(); }
    window.clearInterval(listTimer);
    listTimer = window.setInterval(function () { if (!document.hidden && (listOn() || chat.hidden)) { loadChats(true); } }, 12000);
  }

  /* ---------- переписка ---------- */
  /* Коротко о сообщении: для цитаты, полоски ответа и закреплений. */
  var KIND_NAME = { photo: 'Фото', voice: 'Голосовое сообщение', file: 'Файл', music: 'Музыка', place: 'Место', contact: 'Контакт', call: 'Звонок' };
  function oneLine(t) { t = String(t || ''); return /\n‹(card:[a-z0-9]+\.\d+(\.a)?|order:[0-9a-zA-Z-]{1,40}|oreply:[0-9a-zA-Z-]{1,40}\.[a-z]+)›\s*$/.test(t) ? t.split('\n')[0] : t; }
  function brief(m) { return (!m.kind || m.kind === 'text') ? oneLine(m.text).slice(0, 120) : (KIND_NAME[m.kind] || 'Вложение'); }
  function jump(id) {
    var o = $('chLog').querySelector('.ch-msg[data-id="' + id + '"]');
    if (!o) { toast('Это сообщение выше в переписке.'); return; }
    o.scrollIntoView({ block: 'center', behavior: 'smooth' }); o.classList.add('flash'); window.setTimeout(function () { o.classList.remove('flash'); }, 1400);
  }
  /* в чате страницы подписываем, кто из команды ответил: клиенту — имя, команде — имя коллеги */
  var names = {};
  function nameOf(id) {
    if (!id) { return ''; } if (names[id] !== undefined) { return names[id]; }
    names[id] = ''; var cid = cur && cur.id;
    SRV.person(id).then(function (p) { names[id] = (p && p.name) || 'Сотрудник'; if (cur && cur.id === cid && !chat.hidden) { drawLog(false); } }, function () { names[id] = 'Сотрудник'; });
    return '';
  }
  function bubble(m, prev) {
    var frag = document.createDocumentFragment();
    var mate = cur.mode === 'team' && !m.mine && !!m.sender && m.sender !== cur.other.id;   // ответ коллеги от имени страницы
    var staffer = cur.mode === 'shop' && !m.mine && !!m.sender;                             // клиенту: кто из команды ответил
    if (!prev || dayKey(prev.at) !== dayKey(m.at)) { frag.appendChild(el('div', 'ch-day', dayName(m.at))); }
    var fresh = !drawn[m.id]; drawn[m.id] = true;
    var b = el('div', 'ch-msg ' + (m.mine || mate ? 'mine' : 'theirs') + (mate ? ' mate' : '') + (m.pending ? ' pending' : '') + (m.failed ? ' failed' : '') + (fresh ? ' new' : '') + ((!m.kind || m.kind === 'text') && ONLY_EMOJI.test(m.text) ? ' big' : ''));
    b.setAttribute('data-id', m.id);
    /* после появления пузырь становится обычным: отметка «новый» нужна только на время эффекта */
    if (fresh) { window.setTimeout(function () { b.classList.remove('new'); }, 1300); }
    if (mate || staffer) { var wn = nameOf(m.sender); if (wn) { b.appendChild(el('span', 'ch-by', wn)); } }
    if (m.fwd) { b.appendChild(el('span', 'ch-fwd', 'Переслано от: ' + m.fwd)); }
    if (m.reply) {
      var src = msgs.filter(function (x) { return x.id === m.reply; })[0], qt = el('button', 'ch-quote'); qt.type = 'button';
      qt.appendChild(el('b', '', src ? (src.mine ? 'Вы' : (cur.other.name || 'Собеседник')) : 'Сообщение')); qt.appendChild(el('span', '', src ? brief(src) : 'выше в переписке'));
      qt.addEventListener('click', function (ev) { ev.stopPropagation(); jump(m.reply); }); b.appendChild(qt);
    }
    if (m.kind === 'photo') { b.classList.add('pic'); b.appendChild(photoNode(m)); }
    else if (m.kind === 'voice') { b.classList.add('voice'); b.appendChild(voiceNode(m)); }
    else if (KINDS[m.kind] && m.meta) { b.classList.add('att', 'att-' + m.kind); b.appendChild(KINDS[m.kind](m)); }
    else {
      /* Пересланное объявление: вместо голой ссылки — название и кнопка, которая открывает его прямо в приложении. */
      var pm = /(?:^|\n)\S*[?&]p=([A-Za-z0-9_-]{4,60})\s*$/.exec(m.text || '');
      var cd = window.APP_CARDS ? window.APP_CARDS.parse(m.text) : null;
      var od = !cd && window.APP_CART && window.APP_CART.parse ? window.APP_CART.parse(m.text) : null;
      var orp = !od && !cd && window.APP_ORDERS ? window.APP_ORDERS.parseReply(m.text) : null;
      if (orp) { b.classList.add('card', 'order', 'oreply'); b.appendChild(window.APP_ORDERS.replyNode(orp)); }   // ответ по заказу: подтверждён, условия продавца, отмена
      else if (od) { b.classList.add('card', 'order'); var odn = window.APP_CART.node(od); b.appendChild(odn); if (od.id && window.APP_ORDERS && !m.pending) { window.APP_ORDERS.hydrate(odn, od.id); } }   // заказ из корзины: карточка со списком вместо голого текста
      else if (cd) { if (cd.ava && !m.fwd) { cd.from = m.mine ? window.APP_CARDS.self() : cur.other; } b.classList.add('card'); b.appendChild(window.APP_CARDS.node(cd)); }   // открытка: рисунок и слова вместо голого текста
      else if (pm && window.APP_FEED && window.APP_FEED.openId) {
        var ttl = String(m.text).slice(0, pm.index).trim() || 'Объявление', ab = el('button', 'ch-adlink'); ab.type = 'button';
        ab.appendChild(el('b', '', ttl)); ab.appendChild(el('span', '', 'Открыть объявление ›'));
        ab.addEventListener('click', function (e) { e.stopPropagation(); ab.disabled = true; window.APP_FEED.openId(pm[1], 'chat').then(function () { ab.disabled = false; }); });
        b.appendChild(ab);
      } else { b.appendChild(window.APP_DIAL && window.APP_DIAL.rich ? window.APP_DIAL.rich(m.text) : el('span', 'ch-text', m.text)); }
    }
    var meta = el('span', 'ch-meta', hm(m.at));
    if (m.mine) { var t = el('i', 'ch-tick' + (m.read ? ' read' : '')); t.setAttribute('aria-label', m.failed ? 'не отправлено' : (m.pending ? 'отправляется' : (m.read ? 'прочитано' : 'доставлено'))); meta.appendChild(t); }
    b.appendChild(meta);
    if (marks[m.id]) { b.classList.add('star'); }
    b.appendChild(el('i', 'ch-star' + (marks[m.id] && marks[m.id] !== '✦' ? ' emo' : ''), marks[m.id] || '✦'));
    if (!m.pending) { pressable(b, m); }
    if (picking && picked[String(m.id)]) { b.classList.add('picked'); }
    if (!m.mine && !m.pending) { b.addEventListener('click', function () { var now = Date.now(); if (now - tapAt < 380 && tapId === m.id) { tapAt = 0; window.clearTimeout(viewTimer); try { window.getSelection().removeAllRanges(); } catch (e) { /* выделения нет */ } giveStar(m, b); } else { tapAt = now; tapId = m.id; } }); }
    if (m.failed) { var again = el('button', 'ch-again', 'Не отправлено. Повторить'); again.type = 'button'; again.addEventListener('click', function () { msgs = msgs.filter(function (x) { return x !== m; }); drawLog(true); if (m.retry) { m.retry(); } else { post(m.text); } }); b.appendChild(again); }
    frag.appendChild(b);
    return frag;
  }
  /* Держим последнее сообщение на виду: сразу, на следующем кадре и после того, как закончится эффект появления.
     Одного раза мало: высота переписки меняется, когда открывается панель смайликов или клавиатура. */
  var pin = null;
  /* Последнее сообщение должно быть целиком выше панели смайликов и поля ввода. Не полагаемся на то, что телефон
     сам правильно посчитает высоту переписки: измеряем, где на экране оказался последний пузырь, и если он
     зашёл под панель, поднимаем конец переписки ровно на эту величину. */
  function toBottom() {
    var l = $('chLog'), n = 0;
    function go() {
      /* сколько низа переписки закрыто панелью смайликов или полем ввода: на исправном экране это ноль */
      var edge = $('chForm').getBoundingClientRect().top;
      if (!$('chEmoji').hidden) { edge = Math.min(edge, $('chEmoji').getBoundingClientRect().top); }
      var hiddenPart = Math.round(l.getBoundingClientRect().bottom - edge);
      l.style.paddingBottom = hiddenPart > 0 ? (18 + Math.min(hiddenPart, Math.round(l.clientHeight * 0.6))) + 'px' : '';
      l.scrollTop = l.scrollHeight;
    }
    go(); window.requestAnimationFrame(go);
    window.clearInterval(pin);
    pin = window.setInterval(function () { go(); n += 1; if (n >= 16) { window.clearInterval(pin); } }, 100);
  }
  /* ---------- звёзды: тёплое сообщение отмечают двойным касанием, из звёзд складывается созвездие переписки ---------- */
  var stars = null, marks = {}, canReact = false, tapAt = 0, tapId = 0, hinted = false;
  var SIGNS = ['❤️', '😂', '👍', '🙏', '🔥', '😮'], TINT = { '✦': '#FDE68A', '❤️': '#FB7185', '😂': '#FDE047', '👍': '#7DD3FC', '🙏': '#C4B5FD', '🔥': '#FB923C', '😮': '#6EE7B7' };
  function drawStars() {
    var b = $('chStars'), n = stars ? stars.length : 0;
    b.hidden = !n; b.textContent = '✦ ' + n; b.setAttribute('aria-label', 'Созвездие переписки, звёзд: ' + n);
    chat.classList.toggle('can-react', canReact);
    Array.prototype.slice.call($('chLog').querySelectorAll('.ch-msg')).forEach(function (x) {
      var s = stars ? marks[Number(x.getAttribute('data-id'))] : '', badge = x.querySelector('.ch-star');
      x.classList.toggle('star', !!s); if (badge && s) { badge.textContent = s; badge.classList.toggle('emo', s !== '✦'); }
    });
  }
  function loadStars(id) {
    return SRV.stars(id).then(function (list) {
      if (!cur || cur.id !== id) { return; }
      /* пока своя звезда летит на сервер, ответ опроса её не стирает */
      if (list && Date.now() - starAt < 4000) { return; }
      setMarks(list); drawStars();
      if (list && !hinted && !seenHint(list.react) && msgs.some(function (m) { return !m.mine; })) { hinted = true; var hintText = list.react ? 'Двойное касание дарит сообщению звезду. Долгое нажатие открывает реакции.' : 'Понравилось сообщение? Двойное касание дарит ему звезду.'; try { window.localStorage.setItem(list.react ? 'chat.reacthint' : 'chat.starhint', '1'); } catch (e) { /* нет места */ } /* подсказка приходит позже подсказки о жестах, чтобы они не легли друг на друга */
        window.setTimeout(function () { if (!cur || cur.id !== id || chat.hidden || $('chNote').textContent) { return; } note(hintText); window.setTimeout(function () { if ($('chNote').textContent.indexOf('звезду') > 0) { note(''); } }, 7000); }, 7000); }
    }).catch(function () {});
  }
  var starAt = 0;
  function seenHint(react) { try { return window.localStorage.getItem(react ? 'chat.reacthint' : 'chat.starhint') === '1'; } catch (e) { return true; } }
  function setMarks(list) {
    if (!list) { stars = null; marks = {}; canReact = false; return; }
    marks = list.marks; canReact = !!list.react; stars = Object.keys(marks).map(Number).sort(function (a, b) { return a - b; });
  }
  function toast(t) { if (window.APP_SAM) { window.APP_SAM.toast(t); } }
  function fly(from, sign) {
    var a = from.getBoundingClientRect(), s = el('i', 'ch-fly', sign || '✦'); document.body.appendChild(s);
    s.style.left = (a.left + a.width / 2 - 12) + 'px'; s.style.top = (a.top + a.height / 2 - 12) + 'px';
    window.requestAnimationFrame(function () {
      var t = $('chStars').hidden ? $('chMenu').getBoundingClientRect() : $('chStars').getBoundingClientRect();
      s.style.transform = 'translate(' + Math.round(t.left + t.width / 2 - a.left - a.width / 2) + 'px,' + Math.round(t.top + t.height / 2 - a.top - a.height / 2) + 'px) scale(0.5) rotate(200deg)'; s.style.opacity = '0.2';
    });
    window.setTimeout(function () { s.remove(); $('chStars').classList.add('pop'); window.setTimeout(function () { $('chStars').classList.remove('pop'); }, 500); }, 720);
  }
  /* Одна отметка на сообщение: золотая звезда или реакция. Пустой знак снимает отметку. */
  function mark(m, node, sign) {
    if (!stars || !cur) { return; }
    var before = marks[m.id] || '', id = cur.id;
    if (before === sign) { return; }
    function put(v) { if (v) { marks[m.id] = v; } else { delete marks[m.id]; } stars = Object.keys(marks).map(Number).sort(function (a, b) { return a - b; }); }
    put(sign); starAt = Date.now();
    if (sign) { fly(node, sign); if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { /* без вибрации */ } } }
    window.setTimeout(drawStars, sign ? 700 : 0);
    (sign && sign !== '✦' ? SRV.react(m.id, sign) : (before && before !== '✦' && !sign ? SRV.react(m.id, '') : SRV.star(m.id, sign === '✦', canReact))).catch(function () {
      if (!cur || cur.id !== id) { return; }
      put(before); starAt = 0; drawStars(); toast('Отметка не сохранилась: нет связи.');
    });
  }
  function giveStar(m, node) { mark(m, node, marks[m.id] ? '' : '✦'); }
  /* Долгое нажатие по сообщению собеседника: дуга реакций под пальцем. */
  var pressTimer = null, pressed = null;
  function closeReact() { $('chReact').hidden = true; if (pressed) { pressed.node.classList.remove('held'); pressed.node.removeAttribute('data-held'); } pressed = null; }
  var ICON = {
    reply: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7L4 12l5 5M4 12h9a7 7 0 017 7"></path></svg>',
    fwd: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 7l5 5-5 5M20 12h-9a7 7 0 00-7 7"></path></svg>',
    pin: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4l5.5 5.5-3 1-3.5 3.5.5 4L12 20l-3.500-4.500L4 20l4.500-4.500L4 12l2-2 4 .5L13.5 7z"></path></svg>',
    copy: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"></rect><path d="M15.5 5.5a2 2 0 00-2-2h-7a2 2 0 00-2 2v7a2 2 0 002 2"></path></svg>',
    pick: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"></circle><path d="M8.3 12.2l2.5 2.5 5-5.2"></path></svg>',
    del: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.8 1.8 0 001.8 1.6h5.6a1.8 1.8 0 001.8-1.6L17.5 7M10.2 10.8v6.2M13.8 10.8v6.2"></path></svg>'
  };
  /* Долгое нажатие: сверху реакции (только на чужие сообщения), под ними действия: копировать, выбрать, удалить. */
  function openReact(m, node, x, y) {
    var row = $('chReactRow'), act = $('chAct'), host = chat.getBoundingClientRect(), withRx = !!stars && canReact && !m.mine && !m.pending && !m.failed;
    row.textContent = ''; act.textContent = ''; row.hidden = !withRx;
    if (withRx) {
      SIGNS.forEach(function (sg, i) {
        var b = el('button', 'rx' + (marks[m.id] === sg ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.setAttribute('aria-label', sg);
        var face = el('span', 'rx-e rx-' + i, sg); face.style.animationDelay = (0.3 + i * 0.12) + 's'; b.appendChild(face);
        b.style.setProperty('--lift', Math.round(Math.pow(Math.abs(i - 2.5), 2) * 2.2) + 'px'); b.style.animationDelay = (i * 0.03) + 's';
        b.addEventListener('click', function (ev) { ev.stopPropagation(); var same = marks[m.id] === sg; closeReact(); mark(m, node, same ? '' : sg); });
        row.appendChild(b);
      });
    }
    function item(label, cls, icon, fn) {
      var b = el('button', 'ch-act-i' + (cls ? ' ' + cls : '')); b.type = 'button'; b.setAttribute('role', 'menuitem');
      b.appendChild(el('span', '', label)); var ic = el('i'); ic.innerHTML = icon; b.appendChild(ic);
      b.addEventListener('click', function (ev) { ev.stopPropagation(); closeReact(); fn(); }); act.appendChild(b);
    }
    if (!m.pending && !m.failed && !cur.blocked) { item('Ответить', '', ICON.reply, function () { replyTo = m; replyDraw(); $('chText').focus(); }); }
    if ((!m.kind || m.kind === 'text') && m.text) {
      item('Копировать', '', ICON.copy, function () {
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(m.text).then(function () { toast('Текст скопирован.'); }, function () { toast('Не получилось скопировать.'); }); } else { toast('Этот браузер не даёт копировать.'); }
      });
    }
    if (!m.pending && !m.failed && m.kind !== 'call') { item('Переслать', '', ICON.fwd, function () { forward(m); }); }
    if (!m.pending && !m.failed) {
      var on = pins.some(function (k) { return k.id === m.id; });
      item(on ? 'Открепить' : 'Закрепить у себя', '', ICON.pin, function () {
        SRV.msgPin(m.id, !on).then(function () { toast(on ? 'Откреплено.' : 'Закреплено. Это видите только вы.'); loadPins(); }).catch(function (e) { toast(e && e.noFn ? 'Закрепление включится после обновления базы: файл 35.' : ((e && e.message) || 'Не получилось.')); });
      });
    }
    item('Выбрать', '', ICON.pick, function () { startPick(m); });
    item('Удалить', 'del', ICON.del, function () { startPick(m); askDelete(); });
    pressed = { node: node }; node.classList.add('held'); $('chReact').hidden = false;
    var H = host.height, rw = withRx ? row.offsetWidth : 0, rh = withRx ? row.offsetHeight : 0, aw = act.offsetWidth, ah = act.offsetHeight, fy = y - host.top, fx = x - host.left;
    var rTop = fy - rh - 26; if (withRx && rTop < 70) { rTop = fy + 30; }
    var aTop = withRx ? rTop + rh + 10 : fy + 18;
    if (aTop + ah > H - 84) { aTop = Math.max(70, (withRx ? rTop : fy) - ah - 12); if (withRx && aTop + ah > rTop - 6) { rTop = aTop + ah + 10; } }
    if (withRx) { row.style.left = Math.round(Math.max(8, Math.min(host.width - rw - 8, fx - rw / 2))) + 'px'; row.style.top = Math.round(rTop) + 'px'; }
    act.style.left = Math.round(Math.max(8, Math.min(host.width - aw - 8, fx - aw / 2))) + 'px'; act.style.top = Math.round(aTop) + 'px';
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) { /* без вибрации */ } }
  }
  $('chReact').addEventListener('click', closeReact);
  function pressable(b, m) {
    var x0 = 0, y0 = 0;
    function stop() { window.clearTimeout(pressTimer); pressTimer = null; }
    b.addEventListener('pointerdown', function (e) {
      if (picking || (e.pointerType === 'mouse' && e.button !== 0)) { return; }
      x0 = e.clientX; y0 = e.clientY; stop();
      pressTimer = window.setTimeout(function () { pressTimer = null; tapAt = 0; window.clearTimeout(viewTimer); b.setAttribute('data-held', '1'); openReact(m, b, x0, y0); }, 430);
    });
    b.addEventListener('pointermove', function (e) { if (pressTimer && (Math.abs(e.clientX - x0) > 9 || Math.abs(e.clientY - y0) > 9)) { stop(); } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { b.addEventListener(n, stop); });
    b.addEventListener('pointerup', function () { window.setTimeout(function () { b.removeAttribute('data-held'); }, 350); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); if (document.documentElement.classList.contains('web') && !picking) { stop(); openReact(m, b, e.clientX, e.clientY); } });
    /* отпускание после долгого нажатия не должно открыть фото или запустить запись */
    b.addEventListener('click', function (e) { if (b.getAttribute('data-held')) { b.removeAttribute('data-held'); e.stopPropagation(); e.preventDefault(); } }, true);
  }
  /* ---------- выбрать и удалить сообщения ---------- */
  var picking = false, picked = {};
  function startPick(m) { picking = true; picked = {}; if (m) { picked[String(m.id)] = true; } chat.classList.add('picking'); $('chSel').hidden = false; $('chMenuBox').hidden = true; $('chMenu').setAttribute('aria-expanded', 'false'); paintPicks(); }
  function stopPick() { picking = false; picked = {}; chat.classList.remove('picking'); $('chSel').hidden = true; paintPicks(); }
  function pickedMsgs() { return msgs.filter(function (m) { return picked[String(m.id)]; }); }
  function paintPicks() {
    var n = Object.keys(picked).length;
    $('chSelN').textContent = n ? 'Выбрано: ' + n : 'Выберите сообщения'; $('chSelDel').disabled = !n;
    Array.prototype.slice.call($('chLog').querySelectorAll('.ch-msg')).forEach(function (x) { x.classList.toggle('picked', picking && !!picked[x.getAttribute('data-id')]); });
  }
  /* в режиме выбора касание по сообщению только отмечает его: фото не открывается, голос не играет */
  $('chLog').addEventListener('click', function (e) {
    if (!picking) { return; } var b = e.target.closest ? e.target.closest('.ch-msg') : null; if (!b) { return; }
    e.stopPropagation(); e.preventDefault(); var k = b.getAttribute('data-id');
    if (picked[k]) { delete picked[k]; } else { picked[k] = true; } paintPicks();
  }, true);
  $('chSelX').addEventListener('click', stopPick);
  $('chSelDel').addEventListener('click', function () { if (Object.keys(picked).length) { askDelete(); } });
  $('chPick').addEventListener('click', function () { startPick(null); });
  var DAY2 = 48 * 3600 * 1000;
  function canBoth(m) { return m.mine && !m.pending && !m.failed && typeof m.id === 'number' && Date.now() - new Date(m.at).getTime() < DAY2; }
  function askDelete() {
    var list = pickedMsgs(); if (!list.length || !cur) { return; }
    var both = list.filter(canBoth), n = list.length;
    $('chAskTitle').textContent = n === 1 ? 'Удалить сообщение?' : 'Удалить ' + plural(n, 'сообщение', 'сообщения', 'сообщений') + '?';
    $('chBoth').checked = false; $('chBothRow').hidden = !both.length; $('chBothText').textContent = 'Удалить также у собеседника';
    var rest = n - both.length;
    $('chAskText').textContent = both.length ? (n === 1 ? 'Сообщение исчезнет у вас.' : 'Сообщения исчезнут у вас.') + ' Отметьте, если нужно убрать и у собеседника.'
      : (n === 1 ? 'Сообщение исчезнет только у вас. У собеседника оно останется.' : 'Сообщения исчезнут только у вас. У собеседника они останутся.') + (list.some(function (m) { return m.mine && !canBoth(m); }) ? ' У обоих можно удалить только свои сообщения за последние двое суток.' : '');
    $('chBothNote').hidden = !(both.length && rest);
    $('chBothNote').textContent = 'Удалится у обоих: ' + both.length + ' из ' + n + '. Сообщения собеседника и ваши старше двух суток удалятся только у вас.';
    $('chAsk').hidden = false; $('chAskYes').focus();
  }
  $('chAskNo').addEventListener('click', function () { $('chAsk').hidden = true; });
  $('chAsk').addEventListener('click', function (e) { if (e.target === $('chAsk')) { $('chAsk').hidden = true; } });
  $('chAskYes').addEventListener('click', function () {
    $('chAsk').hidden = true; if (!cur) { return; }
    var list = pickedMsgs(), forBoth = $('chBoth').checked && list.some(canBoth), ids = list.filter(function (m) { return typeof m.id === 'number'; }).map(function (m) { return m.id; });
    var keep = msgs.slice(), id = cur.id, n = list.length;
    msgs = msgs.filter(function (m) { return !picked[String(m.id)]; }); stopPick(); drawLog(false);
    if (!ids.length) { toast(n === 1 ? 'Сообщение удалено.' : 'Сообщения удалены.'); return; }
    SRV.deleteMessages(ids, forBoth).then(function (nb) {
      toast(forBoth && nb ? (nb === n ? (n === 1 ? 'Удалено у вас и у собеседника.' : 'Удалены у вас и у собеседника.') : 'Удалено. У собеседника — ' + nb + ' из ' + n + '.') : (n === 1 ? 'Сообщение удалено.' : 'Сообщения удалены.'));
      loadChats(true);
    }).catch(function (e) {
      if (!cur || cur.id !== id) { return; } msgs = keep; drawLog(false);
      note(e && e.noFn ? 'Удаление сообщений включится после обновления базы.' : 'Не удалилось: нет связи с сервером. Попробуйте ещё раз.');
    });
  });
  /* Созвездие: у каждой звезды своё постоянное место, линии идут по порядку сообщений. */
  function drawSky() {
    var NS = 'http://www.w3.org/2000/svg', map = $('chSkyMap'), list = stars || [], pts = [], d = '';
    while (map.firstChild) { map.removeChild(map.firstChild); }
    var shown = list.slice(-60);
    shown.forEach(function (id, i) {
      var h = (id * 2654435761) % 4294967296, x = 18 + (h % 264), y = 16 + ((Math.floor(h / 264) + i * 37) % 138);
      pts.push([x, y]); d += (i ? ' L' : 'M') + x + ' ' + y;
    });
    if (pts.length > 1) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', 'sky-line'); map.appendChild(p); }
    pts.forEach(function (q, i) {
      var c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', q[0]); c.setAttribute('cy', q[1]); c.setAttribute('r', i === pts.length - 1 ? 4 : 2.6);
      c.setAttribute('class', 'sky-star'); c.style.fill = TINT[marks[shown[i]]] || TINT['✦']; c.style.animationDelay = (i % 7 * 0.4) + 's'; map.appendChild(c);
    });
    var lg = $('chSkyLegend'), count = {}; lg.textContent = ''; list.forEach(function (id) { count[marks[id]] = (count[marks[id]] || 0) + 1; });
    ['✦'].concat(SIGNS).forEach(function (sg) { if (count[sg]) { var it = el('span', '', sg + ' ' + count[sg]); it.style.color = TINT[sg]; lg.appendChild(it); } });
    $('chSkyN').textContent = 'В вашем созвездии ' + plural(list.length, 'звезда', 'звезды', 'звёзд');
  }
  function plural(n, a, b, c) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? c : (k === 1 ? a : (k > 1 && k < 5 ? b : c))); }
  function closeSky() { $('chSky').hidden = true; }
  $('chStars').addEventListener('click', function () { drawSky(); $('chSky').hidden = false; });
  $('chSkyClose').addEventListener('click', closeSky);
  $('chSky').addEventListener('click', function (e) { if (e.target === $('chSky')) { closeSky(); } });
  function atBottom() { var l = $('chLog'); return l.scrollHeight - l.scrollTop - l.clientHeight < 80; }
  function drawLog(stick) {
    var log = $('chLog'), was = atBottom();
    log.textContent = '';
    if (!msgs.length) { log.appendChild(el('div', 'ch-first', 'Это начало переписки. Поздоровайтесь.')); }
    msgs.forEach(function (m, i) { log.appendChild(bubble(m, msgs[i - 1])); });
    if (stick || was) { toBottom(); }
  }
  function note(text) { $('chNote').textContent = text || ''; $('chNote').hidden = !text; }
  var goneTick = 0;
  function poll() {
    if (!cur || chat.hidden || document.hidden) { return; }
    var id = cur.id;
    goneTick += 1;
    if (goneTick % 3 === 0) {
      var lists = msgs.filter(function (m) { return m.kind === 'list' && typeof m.id === 'number'; });
      if (lists.length) {
        SRV.messagesMeta(id, lists.map(function (m) { return m.id; })).then(function (rows) {
          if (!cur || cur.id !== id) { return; } var changed = false;
          rows.forEach(function (r) { var m = lists.filter(function (x) { return x.id === r.id; })[0]; if (m && r.meta && JSON.stringify(m.meta) !== JSON.stringify(r.meta)) { m.meta = r.meta; changed = true; } });
          if (changed) { drawLog(false); }
        }).catch(function () {});
      }
    }
    if (goneTick % 2 === 0) {
      SRV.goneMessages(id, msgs.filter(function (m) { return typeof m.id === 'number'; }).map(function (m) { return m.id; }).slice(-200)).then(function (gone) {
        if (!gone.length || !cur || cur.id !== id) { return; }
        msgs = msgs.filter(function (m) { return gone.indexOf(m.id) < 0; }); gone.forEach(function (g) { delete picked[String(g)]; }); drawLog(false); if (picking) { paintPicks(); }
      }).catch(function () {});
    }
    if (stars) { loadStars(id); }
    Promise.all([SRV.messages(id, lastId), SRV.readUpTo(id)]).then(function (res) {
      if (!cur || cur.id !== id) { return; }
      var fresh = res[0].filter(function (m) { return !msgs.some(function (x) { return x.id === m.id; }); }), upTo = res[1], changed = false, log = $('chLog'), stick = atBottom();
      /* только чужие новые сообщения: дописываем их в конец, не трогая остальное, чтобы эффекты не обрывались */
      if (fresh.length && msgs.length && fresh.every(function (m) { return !m.mine; })) {
        fresh.forEach(function (m) { log.appendChild(bubble(m, msgs[msgs.length - 1])); msgs.push(m); lastId = Math.max(lastId, m.id); });
        if (stick) { toBottom(); }
        SRV.markRead(id).catch(function () {});
        fresh = [];
      }
      if (fresh.length) {
        /* своё сообщение, пришедшее с сервера, заменяет временную копию */
        fresh.forEach(function (m) { if (m.mine) { drawn[m.id] = true; msgs = msgs.filter(function (x) { return !(x.pending && x.text === m.text); }); } msgs.push(m); lastId = Math.max(lastId, m.id); });
        changed = true;
        if (fresh.some(function (m) { return !m.mine; })) { SRV.markRead(id).catch(function () {}); }
      }
      /* «прочитано»: меняем только галочку у нужного пузыря */
      msgs.forEach(function (m) {
        if (!(m.mine && !m.read && !m.pending && m.id <= upTo)) { return; }
        m.read = true;
        var tk = log.querySelector('[data-id="' + m.id + '"] .ch-tick'); if (tk) { tk.classList.add('read'); tk.setAttribute('aria-label', 'прочитано'); }
      });
      if (changed) { drawLog(false); }
      note('');
    }).catch(function () { note('Нет связи. Сообщения появятся, когда связь вернётся.'); });
  }
  function stopPolling() { window.clearInterval(timer); timer = null; }
  function openChat(id, other) {
    hideOthers(); people.hidden = true; $('chMenuBox').hidden = true; $('chMenu').setAttribute('aria-expanded', 'false');
    stopPick(); $('chAsk').hidden = true; attOpen(false); $('chContacts').hidden = true; $('chListNew').hidden = true;
    /* чат страницы дела: клиент пишет странице (other.isShop), команда страницы отвечает клиенту (other.teamOf — страница) */
    var pgMode = other && other.isShop ? 'shop' : (other && other.teamOf ? 'team' : ''); chat.classList.toggle('pg', !!pgMode); chat.classList.toggle('pg-team', pgMode === 'team'); names = {};
    cur = { id: id, other: other, blocked: false, mode: pgMode }; msgs = []; lastId = 0; drawn = {}; replyTo = null; replyDraw(); pins = []; pinAt = 0; pinDraw(); fwdBox.hidden = true; closeEmoji(); setMarks(null); starAt = 0; closeSky(); closeReact(); drawStars(); recEnd(false); stopPlay(); closeView();
    avatar($('chAva'), other); $('chName').textContent = other.name || 'Человек'; $('chStatus').textContent = pgMode === 'shop' ? 'Страница дела · отвечает команда' : (pgMode === 'team' ? 'Клиент · ' + other.teamOf.name : status(other));
    $('chText').value = ''; grow(); sendDraw(); note('');
    $('chLog').textContent = ''; $('chLog').appendChild(el('div', 'ch-first', 'Загружаю переписку…'));
    chat.hidden = false;
    if (listOn()) { $('peGate').hidden = true; $('peQ').disabled = false; drawChats(); if (!chats.length) { loadChats(true); } }
    SRV.messages(id, 0).then(function (list) {
      if (!cur || cur.id !== id) { return; }
      msgs = list; lastId = list.length ? list[list.length - 1].id : 0;
      /* старая переписка появляется сразу, без эффектов: они только для новых сообщений */
      list.forEach(function (m) { drawn[m.id] = true; });
      drawLog(true); loadStars(id); loadPins();
      /* Незнакомый человек написал первым: показываем, давно ли он в приложении и менял ли имя и фото */
      var seenKey = 'chat.known.' + id, known = false; try { known = window.localStorage.getItem(seenKey) === '1'; } catch (e) { /* без памяти */ }
      var old = document.getElementById('chTrust'); if (old) { old.parentNode.removeChild(old); }
      if (!pgMode && !known && window.APP_TRUST && list.length && !list.some(function (m) { return m.mine; })) {
        var tw = el('div', 'tr-first'); tw.id = 'chTrust'; tw.appendChild(el('p', 'tr-q', 'Этот человек пишет вам впервые. Продолжить общение?'));
        tw.appendChild(window.APP_TRUST.card(other.id, 'Кто это', true));   // страница человека открывается касанием шапки чата
        var tr = el('div', 'tr-btns'), go = el('button', 'tr-yes', 'Продолжить'), bl = el('button', 'tr-no', 'Заблокировать'); go.type = bl.type = 'button';
        var done = function () { try { window.localStorage.setItem(seenKey, '1'); } catch (e) { /* без памяти */ } if (tw.parentNode) { tw.parentNode.removeChild(tw); } };
        go.addEventListener('click', done); bl.addEventListener('click', function () { done(); if (!cur.blocked) { $('chBlock').click(); } });
        tr.appendChild(bl); tr.appendChild(go); tw.appendChild(tr); $('chLog').parentNode.insertBefore(tw, $('chLog'));
      }
      if (list.some(function (m) { return !m.mine && !m.read; })) { SRV.markRead(id).then(function () { loadChats(true); }).catch(function () {}); }
    }).catch(function () { $('chLog').textContent = ''; note('Не получилось загрузить переписку: нет связи.'); });
    if (!pgMode) {
      SRV.isBlocked(other.id).then(function (b) { if (cur && cur.id === id) { cur.blocked = b; drawBlock(); } }).catch(function () {});
      SRV.person(other.id).then(function (p) { if (p && cur && cur.id === id) { cur.other = p; $('chStatus').textContent = status(p); } }).catch(function () {});
    } else { drawBlock(); }
    stopPolling(); timer = window.setInterval(poll, 3000);
  }
  /* Написать человеку со страницы: чат создаётся на сервере, если его ещё нет. */
  function openWith(person) {
    if (!ONLINE) { if (window.APP_SAM) { window.APP_SAM.toast('В режиме показа чат выключен.'); } return; }
    if (!hasPage()) { if (window.APP_SAM) { window.APP_SAM.toast('Сначала заполните свою страницу: имя и @имя.'); } window.APP_ME.edit(); return; }
    returnTo = null;
    SRV.openChat(person.id).then(function (id) { openChat(id, person); })
      .catch(function (e) { if (window.APP_SAM) { window.APP_SAM.toast(/ограничил/.test(e.message) ? 'Этот человек ограничил переписку.' : 'Чат не открылся: нет связи с сервером.'); } });
  }
  /* ---------- фото и голосовые ---------- */
  var urls = {}, localUrl = {}, viewTimer = null, player = null, playing = null;
  function fileUrl(path) {
    if (localUrl[path]) { return Promise.resolve(localUrl[path]); }
    /* Файл скачиваем один раз и кладём в память устройства: повторный просмотр не тратит трафик и сервер,
       а запись играет из готового файла и не заикается на слабой связи. */
    function keep(blob) { var u = URL.createObjectURL(blob); localUrl[path] = u; return u; }
    function fromServer() {
      return SRV.chatFileUrl(path).then(function (x) {
        return window.fetch(x).then(function (r) { if (!r.ok) { throw new Error('файл не скачался'); } return r.blob(); }).then(function (blob) {
          if (store) { store.then(function (c) { return c.put(KEY + path, new window.Response(blob, { headers: { 'Content-Type': blob.type } })).then(function () { return trim(c); }); }).catch(function () { /* память занята: играем без неё */ }); }
          return keep(blob);
        }, function () { return x; });
      });
    }
    if (!store) { return fromServer(); }
    return store.then(function (c) { return c.match(KEY + path); }).then(function (hit) { return hit ? hit.blob().then(keep) : fromServer(); }, fromServer);
  }
  var KEY = '/chat-file/', KEEP = 400, store = null;
  try { if (window.caches && window.isSecureContext) { store = window.caches.open('sam-chat-files'); store.catch(function () { store = null; }); } } catch (e) { store = null; }
  /* В памяти устройства держим последние файлы, самые старые убираем. */
  function trim(c) { return c.keys().then(function (list) { return Promise.all(list.slice(0, Math.max(0, list.length - KEEP)).map(function (k) { return c.delete(k); })); }); }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function photoNode(m) {
    var box = el('span', 'ch-photo'), img = el('img'), size = /_(\d+)x(\d+)\./.exec(m.file || '') || [0, m.w || 4, m.h || 3];
    box.style.aspectRatio = size[1] + ' / ' + size[2]; box.style.width = Math.round(Math.min(260, 260 * size[1] / size[2])) + 'px';
    img.alt = 'Фото'; img.decoding = 'async';
    img.addEventListener('load', function () { box.classList.add('ready'); });
    if (m.local) { img.src = m.local; } else { fileUrl(m.file).then(function (u) { img.src = u; }).catch(function () { box.classList.add('lost'); box.setAttribute('data-note', 'Фото не загрузилось'); }); }
    box.appendChild(img);
    box.addEventListener('click', function () {
      if (!img.src) { return; }
      window.clearTimeout(viewTimer);
      /* чужое фото открываем с короткой задержкой: двойное касание по нему дарит звезду */
      viewTimer = window.setTimeout(function () { $('chViewImg').src = img.src; $('chView').hidden = false; }, m.mine || !stars ? 0 : 300);
    });
    return box;
  }
  function stopPlay() {
    if (player) { try { player.pause(); } catch (e) { /* уже остановлен */ } }
    if (playing) { playing.classList.remove('on'); playing.querySelector('.ch-v-fill').style.width = '0'; playing.querySelector('.ch-v-time').textContent = playing.getAttribute('data-dur'); }
    playing = null;
    if (playBusy) { playBusy = false; if (window.APP_SAM) { window.APP_SAM.busy(false); } }
  }
  var playBusy = false;
  function voiceNode(m) {
    var box = el('span', 'ch-v'), btn = el('button', 'ch-v-play'), bars = el('span', 'ch-v-bars'), fill = el('span', 'ch-v-fill'), time = el('span', 'ch-v-time', mmss(m.dur || 0));
    btn.type = 'button'; btn.setAttribute('aria-label', 'Слушать голосовое сообщение, ' + mmss(m.dur || 0));
    box.setAttribute('data-dur', mmss(m.dur || 0));
    /* рисунок волны у каждого сообщения свой и постоянный */
    var seed = String(m.file || m.id).split('').reduce(function (a, c) { return (a * 31 + c.charCodeAt(0)) % 9973; }, 7);
    for (var i = 0; i < 26; i += 1) { seed = (seed * 73 + 41) % 9973; var bar = el('i'); bar.style.height = (22 + seed % 78) + '%'; bars.appendChild(bar); }
    bars.appendChild(fill);
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (playing === box) { stopPlay(); return; }
      stopPlay();
      if (!player) {
        player = new window.Audio();
        player.addEventListener('timeupdate', function () { if (!playing) { return; } var d = player.duration && isFinite(player.duration) ? player.duration : Number(playing.getAttribute('data-sec')) || 1; playing.querySelector('.ch-v-fill').style.width = Math.min(100, player.currentTime / d * 100) + '%'; playing.querySelector('.ch-v-time').textContent = mmss(player.currentTime); });
        player.addEventListener('ended', stopPlay);
        player.addEventListener('error', function () { if (playing) { stopPlay(); toast('Не получилось проиграть запись на этом устройстве.'); } });
      }
      playing = box; box.classList.add('on');
      /* пока играет запись, фоновое «Привет, DaiFu» молчит: на Android оно забирает звук и запись прерывается */
      if (window.APP_SAM) { window.APP_SAM.stop(); if (!playBusy) { playBusy = true; window.APP_SAM.busy(true); } }
      (m.local ? Promise.resolve(m.local) : fileUrl(m.file)).then(function (u) { if (playing !== box) { return; } player.src = u; return player.play(); })
        .catch(function () { if (playing === box) { stopPlay(); toast('Запись не загрузилась: проверьте связь.'); } });
    });
    box.setAttribute('data-sec', m.dur || 0);
    box.appendChild(btn); box.appendChild(bars); box.appendChild(time);
    return box;
  }
  function closeView() { $('chView').hidden = true; $('chViewImg').removeAttribute('src'); }
  $('chViewClose').addEventListener('click', closeView);
  $('chView').addEventListener('click', function (e) { if (e.target === $('chView')) { closeView(); } });
  function fileName(ext, w, h) { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + (w ? '_' + w + 'x' + h : '') + '.' + ext; }
  /* Общая отправка файла: пузырь появляется сразу, файл уходит на сервер, потом уходит само сообщение. */
  function postMedia(kind, blob, mime, name, text, extra) {
    if (!cur) { return; }
    var id = cur.id, tmp = { id: 'tmp' + Date.now(), text: text, at: new Date().toISOString(), mine: true, read: false, pending: true, kind: kind, file: '', dur: extra.dur || 0, local: extra.local, w: extra.w, h: extra.h, meta: extra.meta || null };
    tmp.retry = function () { postMedia(kind, blob, mime, name, text, extra); };
    msgs.push(tmp); drawLog(true); burst();
    SRV.uploadChatFile(id, blob, name, mime).then(function (path) {
      localUrl[path] = extra.local;
      return SRV.sendMessage(id, text, { kind: kind, file: path, dur: extra.dur || 0, meta: extra.meta || null }, takeReply());
    }).then(function (m) {
      sentList();
      if (!cur || cur.id !== id) { return; }
      var i = msgs.indexOf(tmp), node = $('chLog').querySelector('[data-id="' + tmp.id + '"]');
      drawn[m.id] = true; lastId = Math.max(lastId, m.id); m.local = extra.local;
      if (msgs.some(function (x) { return x.id === m.id; })) { if (i >= 0) { msgs.splice(i, 1); } drawLog(true); return; }
      if (i >= 0) { msgs[i] = m; }
      if (node) { node.setAttribute('data-id', m.id); node.classList.remove('pending'); pressable(node, m); var tk = node.querySelector('.ch-tick'); if (tk) { tk.setAttribute('aria-label', 'доставлено'); } } else { drawLog(true); }
    }).catch(function (e) {
      var why = String((e && e.message) || '') + ' ' + String((e && e.code) || '');
      if (!cur || cur.id !== id) { return; }
      /* база ещё без хранилища для чата: не оставляем «вечно не отправленное», а объясняем */
      if (/mime|size|exceed|too large|413/i.test(why)) { msgs = msgs.filter(function (x) { return x !== tmp; }); drawLog(true); note(/size|exceed|large|413/i.test(why) ? 'Файл слишком большой: можно до 20 МБ.' : 'Такой вид файла отправить нельзя. Подойдут фото, музыка, PDF, Word, Excel, архивы.'); return; }
      if (kind !== 'photo' && kind !== 'voice' && /check constraint|23514|meta|PGRST204|column/i.test(why)) { msgs = msgs.filter(function (x) { return x !== tmp; }); drawLog(true); note('Файлы и музыка включатся после обновления базы.'); return; }
      if (/bucket|not found|PGRST204|column|schema cache/i.test(why)) { msgs = msgs.filter(function (x) { return x !== tmp; }); drawLog(true); note('Фото и голосовые включатся после обновления базы.'); return; }
      tmp.pending = false; tmp.failed = true; drawLog(true);
      if (/row-level|policy|42501/i.test(why)) { note('Сообщение не отправлено: этот человек ограничил переписку.'); }
    });
  }
  function shrink(file, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(function (b) { done(b, c.width, c.height); }, 'image/jpeg', 0.78);
    };
    img.onerror = function () { URL.revokeObjectURL(url); done(null); };
    img.src = url;
  }
  /* ---------- скрепка: галерея, камера, файл, геопозиция, контакт, музыка, список ---------- */
  var KINDS = {};
  function attOpen(on) { $('chAtt').hidden = !on; $('chPic').setAttribute('aria-expanded', on ? 'true' : 'false'); $('chPic').classList.toggle('on', on); if (on) { closeEmoji(); } }
  $('chPic').addEventListener('click', function () { if (!cur || cur.blocked) { return; } attOpen($('chAtt').hidden); });
  document.addEventListener('pointerdown', function (e) { if (!$('chAtt').hidden && !e.target.closest('#chAtt') && !e.target.closest('#chPic')) { attOpen(false); } }, true);
  $('chAtt').addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b || !cur) { return; } var a = b.getAttribute('data-a'); attOpen(false);
    if (a === 'gallery') { $('chFile').click(); } else if (a === 'camera') { $('chCam').click(); } else if (a === 'file') { $('chDoc').click(); } else if (a === 'music') { $('chMusic').click(); }
    else if (a === 'geo') { sendGeo(); } else if (a === 'contact') { pickContact(); } else if (a === 'list') { newList(); } else if (a === 'card') { card(); }
  });
  function kb(n) { return n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' КБ' : (n / 1048576).toFixed(1).replace('.', ',') + ' МБ'; }
  function ext(name) { var m = /\.([a-z0-9]{1,5})$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; }
  var MAX = 20 * 1024 * 1024;
  function sendPhotoFile(f) {
    if (!f || !cur) { return; }
    if (!/^image\//.test(f.type)) { toast('Это не фото. Выберите снимок из галереи.'); return; }
    shrink(f, function (blob, w, h) {
      if (!blob) { toast('Не получилось открыть это фото.'); return; }
      postMedia('photo', blob, 'image/jpeg', fileName('jpg', w, h), '📷 Фото', { local: URL.createObjectURL(blob), w: w, h: h });
    });
  }
  $('chCam').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; sendPhotoFile(f); });
  $('chDoc').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = ''; if (!f || !cur) { return; }
    if (f.size > MAX) { toast('Файл больше 20 МБ. Отправьте файл поменьше.'); return; }
    var e = ext(f.name) || 'bin', mime = f.type || 'application/octet-stream';
    postMedia('file', f, mime, fileName(e), '📎 ' + f.name.slice(0, 120), { meta: { name: f.name.slice(0, 120), size: f.size, type: mime } });
  });
  $('chMusic').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = ''; if (!f || !cur) { return; }
    if (f.size > MAX) { toast('Трек больше 20 МБ. Выберите файл поменьше.'); return; }
    var e = ext(f.name) || 'mp3', mime = f.type || 'audio/mpeg', title = f.name.replace(/\.[^.]+$/, '').slice(0, 100);
    postMedia('audio', f, mime, fileName(e), '🎵 ' + title, { local: URL.createObjectURL(f), meta: { name: title, size: f.size, type: mime } });
  });
  /* Сообщение без файла (геопозиция, контакт, список): пузырь сразу, потом сервер. */
  function postMeta(kind, text, meta) {
    if (!cur) { return; }
    var id = cur.id, tmp = { id: 'tmp' + Date.now(), text: text, at: new Date().toISOString(), mine: true, read: false, pending: true, kind: kind, file: '', dur: 0, meta: meta };
    msgs.push(tmp); drawLog(true); burst();
    SRV.sendMessage(id, text, { kind: kind, meta: meta }, takeReply()).then(function (m) {
      sentList();
      if (!cur || cur.id !== id) { return; }
      drawn[m.id] = true; lastId = Math.max(lastId, m.id); var i = msgs.indexOf(tmp);
      if (msgs.some(function (x) { return x.id === m.id; })) { if (i >= 0) { msgs.splice(i, 1); } } else if (i >= 0) { msgs[i] = m; }
      drawLog(false);
    }).catch(function (e) {
      if (!cur || cur.id !== id) { return; }
      var why = String((e && e.message) || '') + ' ' + String((e && e.code) || '');
      msgs = msgs.filter(function (x) { return x !== tmp; }); drawLog(false);
      note(/check constraint|23514|meta|PGRST204|column/i.test(why) ? 'Геопозиция, контакты и списки включатся после обновления базы.' : (/row-level|policy|42501/i.test(why) ? 'Сообщение не отправлено: этот человек ограничил переписку.' : 'Не отправилось: нет связи с сервером.'));
    });
  }
  /* Геопозиция: только по GPS телефона и только с разрешения. По адресу в интернете не определяем. */
  function sendGeo() {
    if (!navigator.geolocation) { toast('Этот браузер не умеет определять место.'); return; }
    toast('Определяем место по GPS…');
    try { navigator.permissions.query({ name: 'geolocation' }).then(function (r) { if (r.state === 'prompt') { toast('Телефон спросит доступ к месту — только чтобы отправить точку собеседнику. Выключить можно в настройках.'); } }).catch(function () {}); } catch (e) { /* браузер не сообщает */ }
    navigator.geolocation.getCurrentPosition(function (p) {
      var lat = Math.round(p.coords.latitude * 1e6) / 1e6, lng = Math.round(p.coords.longitude * 1e6) / 1e6, acc = Math.round(p.coords.accuracy || 0);
      postMeta('geo', '📍 Геопозиция', { lat: lat, lng: lng, acc: acc });
    }, function (e) {
      toast(e && e.code === 1 ? 'Нет разрешения на геопозицию. Разрешите её в настройках браузера.' : 'Не получилось определить место. Выйдите на открытое место и попробуйте снова.');
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  }
  /* Контакт: человек из моих чатов или закреплённых. Передаётся только страница в DaiFu, не номер. */
  function pickContact() {
    var seen = {}, list = [];
    chats.forEach(function (c) { if (c.other && c.other.handle && !seen[c.other.id] && (!cur || c.other.id !== cur.other.id)) { seen[c.other.id] = true; list.push(c.other); } });
    (window.APP_ME && window.APP_ME.saved ? window.APP_ME.saved() : []).forEach(function (p) { if (p.handle && !seen[p.id] && (!cur || p.id !== cur.other.id)) { seen[p.id] = true; list.push(p); } });
    var box = $('chCList'); box.textContent = '';
    if (!list.length) { box.appendChild(el('p', 'ch-cempty', 'Пока некого: контакты берутся из ваших чатов и закреплённых людей.')); }
    list.forEach(function (p) {
      var b = el('button', 'ch-crow'); b.type = 'button'; var a = el('span', 'ch-ava'); avatar(a, p); b.appendChild(a);
      var t = el('span', 'ch-cn'); t.appendChild(el('strong', '', p.name || 'Человек')); t.appendChild(el('span', '', '@' + p.handle)); b.appendChild(t);
      b.addEventListener('click', function () { $('chContacts').hidden = true; postMeta('contact', '👤 ' + (p.name || '@' + p.handle), { id: p.id, handle: p.handle, name: (p.name || '').slice(0, 40) }); });
      box.appendChild(b);
    });
    $('chContacts').hidden = false;
  }
  $('chContactsX').addEventListener('click', function () { $('chContacts').hidden = true; });
  $('chContacts').addEventListener('click', function (e) { if (e.target === $('chContacts')) { $('chContacts').hidden = true; } });
  /* Список дел: до 20 пунктов, отмечать могут оба */
  function newList() {
    $('chListTitle').value = ''; $('chLItems').textContent = ''; addItem(); addItem(); $('chLSend').disabled = true; $('chListNew').hidden = false; window.setTimeout(function () { $('chListTitle').focus(); }, 60);
  }
  function addItem() {
    if ($('chLItems').children.length >= 20) { toast('В списке может быть до 20 пунктов.'); return; }
    var row = el('div', 'ch-lrow'), i = el('input'); i.type = 'text'; i.maxLength = 80; i.className = 'au-in'; i.placeholder = 'Пункт ' + ($('chLItems').children.length + 1);
    i.addEventListener('input', listCheck); i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addItem(); var all = $('chLItems').querySelectorAll('input'); all[all.length - 1].focus(); } });
    row.appendChild(el('i', 'ch-lbox')); row.appendChild(i); $('chLItems').appendChild(row);
  }
  function listItems() { return Array.prototype.map.call($('chLItems').querySelectorAll('input'), function (i) { return i.value.trim(); }).filter(Boolean); }
  function listCheck() { $('chLSend').disabled = !listItems().length; }
  $('chLAdd').addEventListener('click', function () { addItem(); var all = $('chLItems').querySelectorAll('input'); all[all.length - 1].focus(); });
  $('chLX').addEventListener('click', function () { $('chListNew').hidden = true; });
  $('chLSend').addEventListener('click', function () {
    var items = listItems(), title = $('chListTitle').value.trim() || 'Список'; if (!items.length) { return; }
    $('chListNew').hidden = true; postMeta('list', '☑ ' + title.slice(0, 80), { title: title.slice(0, 80), items: items.map(function (t) { return { t: t, done: false }; }) });
  });
  /* --- пузыри --- */
  var EXT_COLOR = { pdf: '#F87171', doc: '#60A5FA', docx: '#60A5FA', xls: '#34D399', xlsx: '#34D399', ppt: '#FB923C', pptx: '#FB923C', zip: '#FBBF24', rar: '#FBBF24', txt: '#CBD5E1' };
  KINDS.file = function (m) {
    var mt = m.meta || {}, e = ext(mt.name) || 'файл', box = el('span', 'ch-fileb'), ic = el('span', 'ch-fext', e.toUpperCase().slice(0, 4)); ic.style.setProperty('--c', EXT_COLOR[e] || '#A5B4FC');
    var t = el('span', 'ch-fmeta'); t.appendChild(el('strong', '', mt.name || 'Файл')); t.appendChild(el('span', '', (mt.size ? kb(mt.size) + ' · ' : '') + 'нажмите, чтобы открыть'));
    box.appendChild(ic); box.appendChild(t);
    box.addEventListener('click', function (ev) { if (picking) { return; } ev.stopPropagation(); if (!m.file) { return; } toast('Открываем файл…'); fileUrl(m.file).then(function (u) { var a = document.createElement('a'); a.href = u; a.download = mt.name || ''; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }).catch(function () { toast('Файл не загрузился: проверьте связь.'); }); });
    return box;
  };
  var track = null, trackBox = null;
  KINDS.audio = function (m) {
    var mt = m.meta || {}, box = el('span', 'ch-music'), btn = el('button', 'ch-mplay'), t = el('span', 'ch-mmeta'), bar = el('span', 'ch-mbar'), fill = el('i');
    btn.type = 'button'; btn.setAttribute('aria-label', 'Слушать'); t.appendChild(el('strong', '', mt.name || 'Музыка')); t.appendChild(el('span', 'ch-mtime', mt.size ? kb(mt.size) : '')); bar.appendChild(fill); t.appendChild(bar);
    box.appendChild(btn); box.appendChild(t);
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation(); if (picking) { return; }
      if (trackBox === box && track && !track.paused) { track.pause(); box.classList.remove('on'); return; }
      stopPlay(); if (track) { track.pause(); if (trackBox) { trackBox.classList.remove('on'); } }
      track = track || new window.Audio(); trackBox = box; box.classList.add('on');
      track.ontimeupdate = function () { if (trackBox && track.duration) { trackBox.querySelector('.ch-mbar i').style.width = (100 * track.currentTime / track.duration) + '%'; trackBox.querySelector('.ch-mtime').textContent = mmss(track.currentTime) + ' / ' + mmss(track.duration); } };
      track.onended = function () { if (trackBox) { trackBox.classList.remove('on'); } };
      (m.local ? Promise.resolve(m.local) : fileUrl(m.file)).then(function (u) { if (trackBox !== box) { return; } if (track.src !== u) { track.src = u; } return track.play(); }).catch(function () { box.classList.remove('on'); toast('Трек не загрузился: проверьте связь.'); });
    });
    return box;
  };
  KINDS.geo = function (m) {
    var mt = m.meta || {}, box = el('a', 'ch-geo'); box.href = 'geo:' + mt.lat + ',' + mt.lng + '?q=' + mt.lat + ',' + mt.lng; box.target = '_blank'; box.rel = 'noopener';
    var radar = el('span', 'ch-radar'); radar.appendChild(el('i', 'ch-rpin')); radar.appendChild(el('i', 'ch-rwave')); box.appendChild(radar);
    var t = el('span', 'ch-gmeta'); t.appendChild(el('strong', '', 'Геопозиция')); t.appendChild(el('span', '', mt.lat.toFixed(5) + ', ' + mt.lng.toFixed(5) + (mt.acc ? ' · ±' + mt.acc + ' м' : ''))); t.appendChild(el('em', '', 'Открыть в картах')); box.appendChild(t);
    box.addEventListener('click', function (ev) { if (picking) { ev.preventDefault(); } else { ev.stopPropagation(); } });
    return box;
  };
  KINDS.contact = function (m) {
    var mt = m.meta || {}, box = el('span', 'ch-contact'), a = el('span', 'ch-ava'); avatar(a, { name: mt.name, handle: mt.handle }); box.appendChild(a);
    var t = el('span', 'ch-cn'); t.appendChild(el('strong', '', mt.name || 'Человек')); t.appendChild(el('span', '', '@' + mt.handle)); box.appendChild(t);
    var go = el('button', 'ch-copen', 'Открыть'); go.type = 'button'; box.appendChild(go);
    go.addEventListener('click', function (ev) { ev.stopPropagation(); if (picking) { return; } SRV.person(mt.id).then(function (p) { if (!p) { toast('Страница не найдена.'); return; } p.remote = true; returnTo = cur ? { id: cur.id, other: cur.other } : null; stopPolling(); chat.hidden = true; window.APP_ME.show(p); }).catch(function () { toast('Нет связи с сервером.'); }); });
    return box;
  };
  KINDS.list = function (m) {
    var mt = m.meta || {}, box = el('span', 'ch-list'), items = mt.items || [], done = items.filter(function (x) { return x.done; }).length;
    var head = el('span', 'ch-lhead'); head.appendChild(el('strong', '', mt.title || 'Список')); head.appendChild(el('span', 'ch-lcount', done + ' из ' + items.length)); box.appendChild(head);
    items.forEach(function (it, i) {
      var r = el('button', 'ch-litem' + (it.done ? ' done' : '')); r.type = 'button'; r.appendChild(el('i', 'ch-lbox')); r.appendChild(el('span', '', it.t));
      r.addEventListener('click', function (ev) {
        ev.stopPropagation(); if (picking || typeof m.id !== 'number') { return; }
        it.done = !it.done; r.classList.toggle('done', it.done); head.querySelector('.ch-lcount').textContent = items.filter(function (x) { return x.done; }).length + ' из ' + items.length;
        if (it.done && navigator.vibrate) { try { navigator.vibrate(10); } catch (er) { /* без вибрации */ } }
        SRV.listToggle(m.id, i).then(function (meta) { if (meta) { m.meta = meta; } }).catch(function (e) { it.done = !it.done; r.classList.toggle('done', it.done); toast(e && e.noFn ? 'Списки включатся после обновления базы.' : 'Отметка не сохранилась: нет связи.'); });
      });
      box.appendChild(r);
    });
    return box;
  };
  KINDS.call = function (m) {
    var mt = m.meta || {}, box = el('span', 'ch-callb' + (mt.missed ? ' missed' : '')), ic = el('span', 'ch-cic');
    ic.innerHTML = mt.video ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="6.5" width="12.5" height="11" rx="2.5"></rect><path d="M15.5 10.5l5-3v9l-5-3z"></path></svg>' : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M6.6 3.5h3l1.5 4.2-2.2 1.5a11 11 0 005.9 5.9l1.5-2.2 4.2 1.5v3a2 2 0 01-2.2 2A17 17 0 014.6 5.7a2 2 0 012-2.2z"></path></svg>';
    box.appendChild(ic); var t = el('span', 'ch-cn'); t.appendChild(el('strong', '', mt.missed ? 'Пропущенный ' + (mt.video ? 'видеозвонок' : 'звонок') : (mt.video ? 'Видеозвонок' : 'Звонок'))); t.appendChild(el('span', '', mt.missed ? 'Нажмите, чтобы перезвонить' : (mt.dur ? mmss(mt.dur) + ' · нажмите, чтобы позвонить' : 'не состоялся'))); box.appendChild(t);
    box.addEventListener('click', function (ev) { if (picking) { return; } ev.stopPropagation(); if (window.APP_CALL && cur) { window.APP_CALL.start(cur, !!mt.video); } });
    return box;
  };
  $('chPic').addEventListener('dblclick', function (e) { e.preventDefault(); });
  $('chFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = '';
    if (!f || !cur) { return; }
    if (!/^image\//.test(f.type)) { toast('Это не фото. Выберите снимок из галереи.'); return; }
    shrink(f, function (blob, w, h) {
      if (!blob) { toast('Не получилось открыть это фото.'); return; }
      postMedia('photo', blob, 'image/jpeg', fileName('jpg', w, h), '📷 Фото', { local: URL.createObjectURL(blob), w: w, h: h });
    });
  });
  /* Голосовое: касание по микрофону начинает запись, стрелка отправляет, «Отмена» стирает. Дольше двух минут не пишем. */
  var rec = null, REC_MAX = 120;
  function recMime() {
    var M = window.MediaRecorder; if (!M || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { return null; }
    var list = [['audio/webm;codecs=opus', 'audio/webm', 'webm'], ['audio/webm', 'audio/webm', 'webm'], ['audio/mp4', 'audio/mp4', 'm4a'], ['audio/ogg;codecs=opus', 'audio/ogg', 'ogg']];
    for (var i = 0; i < list.length; i += 1) { if (!M.isTypeSupported || M.isTypeSupported(list[i][0])) { return list[i]; } }
    return null;
  }
  function recDraw() {
    var on = !!rec;
    $('chRec').hidden = !on; $('chText').hidden = on; $('chEbtn').hidden = on; $('chPic').hidden = on;
    if (on) { $('chRecTime').textContent = mmss(rec.sec); $('chRec').classList.toggle('done', !!rec.stopped); }
    sendDraw();
  }
  function sendDraw() {
    var b = $('chSend'), mic = !rec && !$('chText').value.trim();
    b.classList.toggle('mic', mic); b.disabled = false;
    b.setAttribute('aria-label', rec ? 'Отправить голосовое сообщение' : (mic ? 'Записать голосовое сообщение' : 'Отправить'));
  }
  function recEnd(send) {
    var r = rec; if (!r) { return; }
    rec = null; window.clearInterval(r.timer); recDraw();
    function done() {
      r.stream.getTracks().forEach(function (t) { t.stop(); });
      if (window.APP_SAM) { window.APP_SAM.busy(false); }
      if (!send) { return; }
      var sec = Math.round((r.endAt - r.startAt) / 1000), blob = new Blob(r.chunks, { type: r.mime[1] });
      if (sec < 1 || blob.size < 200) { toast('Запись слишком короткая.'); return; }
      postMedia('voice', blob, r.mime[1], fileName(r.mime[2]), '🎤 Голосовое сообщение', { local: URL.createObjectURL(blob), dur: Math.min(sec, REC_MAX) });
    }
    if (r.stopped) { done(); return; }
    r.endAt = Date.now(); r.mr.onstop = done;
    try { r.mr.stop(); } catch (e) { done(); }
  }
  function recStart() {
    var mime = recMime();
    if (!mime) { toast('Этот браузер не умеет записывать голос. Напишите текстом.'); return; }
    if (rec || !cur || cur.blocked) { return; }
    stopPlay(); if (window.APP_SAM) { window.APP_SAM.stop(); window.APP_SAM.busy(true); }
    var id = cur.id;
    /* если включено «Привет, DaiFu», даём ему отпустить микрофон: иначе начало записи рвётся */
    var wait = 0; try { wait = /true/.test(String(window.localStorage.getItem('sam.wake'))) ? 350 : 0; } catch (e) { wait = 0; }
    new Promise(function (go) { window.setTimeout(go, wait); }).then(function () {
      return navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    }).then(function (stream) {
      if (!cur || cur.id !== id || chat.hidden || rec) { stream.getTracks().forEach(function (t) { t.stop(); }); if (window.APP_SAM) { window.APP_SAM.busy(false); } return; }
      var mr = new window.MediaRecorder(stream, { mimeType: mime[0], audioBitsPerSecond: 32000 });
      rec = { mr: mr, stream: stream, chunks: [], mime: mime, sec: 0, startAt: Date.now(), endAt: 0, stopped: false };
      var mine = rec;
      mr.ondataavailable = function (e) { if (e.data && e.data.size) { mine.chunks.push(e.data); } };
      mr.start();
      mine.timer = window.setInterval(function () {
        mine.sec = Math.round((Date.now() - mine.startAt) / 1000); $('chRecTime').textContent = mmss(mine.sec);
        /* предел: запись останавливается и ждёт решения человека, сама не уходит */
        if (mine.sec >= REC_MAX && !mine.stopped) { mine.stopped = true; mine.endAt = Date.now(); window.clearInterval(mine.timer); mr.onstop = function () { recDraw(); }; try { mr.stop(); } catch (e) { /* уже остановлена */ } note('Две минуты записаны. Отправьте или отмените.'); }
      }, 250);
      closeEmoji(); recDraw();
    }).catch(function () {
      if (window.APP_SAM) { window.APP_SAM.busy(false); }
      note('Нет доступа к микрофону. Разрешите его в настройках браузера для этого сайта.');
    });
  }
  $('chRecCancel').addEventListener('click', function () { recEnd(false); note(''); });
  /* ===== Ответ на сообщение, личные закрепления, пересылка ===== */
  var replyTo = null, pins = [], pinAt = 0;
  var replyBar = el('div', 'ch-reply'); replyBar.id = 'chReply'; replyBar.hidden = true; $('chForm').parentNode.insertBefore(replyBar, $('chForm'));
  var pinBar = el('button', 'ch-pinbar'); pinBar.type = 'button'; pinBar.id = 'chPins'; pinBar.hidden = true; $('chLog').parentNode.insertBefore(pinBar, $('chLog'));
  function replyDraw() {
    replyBar.textContent = ''; replyBar.hidden = !replyTo; if (!replyTo) { return; }
    var t = el('span', 'ch-reply-t'); t.appendChild(el('b', '', 'Ответ: ' + (replyTo.mine ? 'себе' : (cur.other.name || 'собеседнику')))); t.appendChild(el('span', '', brief(replyTo))); replyBar.appendChild(t);
    var x = el('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Отменить ответ'); x.addEventListener('click', function () { replyTo = null; replyDraw(); }); replyBar.appendChild(x);
  }
  /* забрать ответ для отправки: полоска сразу убирается */
  function takeReply() { var r = replyTo && typeof replyTo.id === 'number' ? { reply: replyTo.id } : null; replyTo = null; replyDraw(); return r; }
  function pinDraw() {
    pinBar.textContent = ''; pinBar.hidden = !pins.length; if (!pins.length) { return; }
    if (pinAt >= pins.length) { pinAt = 0; } var k = pins[pinAt], t = el('span', 'ch-pin-t');
    t.appendChild(el('b', '', 'Закреплено у вас' + (pins.length > 1 ? ' · ' + (pinAt + 1) + ' из ' + pins.length : ''))); t.appendChild(el('span', '', brief({ kind: k.kind, text: k.body }))); pinBar.appendChild(t);
  }
  function loadPins() {
    if (!cur) { return; } var id = cur.id;
    SRV.msgPins(id).then(function (list) { if (cur && cur.id === id) { pins = list; pinDraw(); } }).catch(function () { pins = []; pinDraw(); });
  }
  pinBar.addEventListener('click', function () { var k = pins[pinAt]; if (!k) { return; } jump(k.id); pinAt = (pinAt + 1) % pins.length; window.setTimeout(pinDraw, 600); });
  /* Переслать: список моих чатов. Текст, место и контакт уходят как есть; файл сначала копируется в тот чат. */
  var fwdBox = el('div', 'ch-fwdsheet'); fwdBox.id = 'chFwd'; fwdBox.hidden = true; chat.appendChild(fwdBox);
  fwdBox.addEventListener('click', function (e) { if (e.target === fwdBox) { fwdBox.hidden = true; } });
  function forward(m) {
    fwdBox.textContent = ''; var card = el('div', 'ch-fwd-card'), head = el('div', 'ch-fwd-head'); head.appendChild(el('strong', '', 'Переслать'));
    var x = el('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', function () { fwdBox.hidden = true; }); head.appendChild(x); card.appendChild(head);
    var note2 = el('p', 'ch-fwd-note', 'Загружаю…'); card.appendChild(note2); fwdBox.appendChild(card); fwdBox.hidden = false;
    var from = m.fwd || (m.mine ? '' : (cur.other.name || '')), src = cur.id;
    SRV.chats().then(function (list) {
      note2.textContent = list.length ? 'Кому переслать:' : 'Чатов пока нет.';
      list.forEach(function (c) {
        var r = el('button', 'ch-fwd-row'); r.type = 'button'; var a = el('span', 'ch-ava'); avatar(a, c.other); r.appendChild(a);
        var t = el('span', 'ch-fwd-t'); t.appendChild(el('strong', '', c.other.name || 'Человек')); if (c.other.handle) { t.appendChild(el('small', '', '@' + c.other.handle)); } r.appendChild(t);
        r.addEventListener('click', function () {
          r.disabled = true;
          var media = (!m.kind || m.kind === 'text') ? null : { kind: m.kind, dur: m.dur || 0, meta: m.meta || null };
          (m.file ? SRV.copyChatFile(m.file, c.id).then(function (path) { media.file = path; }) : Promise.resolve())
            .then(function () { return SRV.sendMessage(c.id, m.text, media, from ? { fwd: from } : null); })
            .then(function () { fwdBox.hidden = true; toast('Переслано: ' + (c.other.name || 'человеку')); if (cur && c.id === src) { poll(); } })
            .catch(function (e) { r.disabled = false; toast(m.file ? 'Этот файл переслать не получилось.' : ((e && e.message) || 'Не получилось переслать.')); });
        });
        card.appendChild(r);
      });
    }).catch(function () { note2.textContent = 'Не получилось загрузить чаты.'; });
  }
  /* открытка: выбор рисунка и слов, отправляется как обычное сообщение */
  function card() {
    if (!cur || cur.blocked || !window.APP_CARDS) { return; }
    window.APP_CARDS.open(cur.other, !!(window.APP_BDAY && window.APP_BDAY.is(cur.other.id)), function (text) { post(text); });
  }
  function post(text) {
    if (!cur) { return; }
    var rp = takeReply();
    var id = cur.id, tmp = { id: 'tmp' + Date.now(), text: text, at: new Date().toISOString(), mine: true, read: false, pending: true, reply: rp ? rp.reply : null };
    msgs.push(tmp); drawLog(true); burst();
    SRV.sendMessage(id, text, null, rp).then(function (m) {
      sentList();
      if (!cur || cur.id !== id) { return; }
      var i = msgs.indexOf(tmp);
      drawn[m.id] = true;   // это то же сообщение, что уже вылетело: второй раз не показываем
      lastId = Math.max(lastId, m.id);
      var node = $('chLog').querySelector('[data-id="' + tmp.id + '"]');
      if (i >= 0 && node && !msgs.some(function (x) { return x.id === m.id; })) {
        /* пузырь уже летит: не перерисовываем переписку, а только снимаем с него пометку «отправляется» */
        msgs[i] = m; node.setAttribute('data-id', m.id); node.classList.remove('pending'); pressable(node, m);
        var tk = node.querySelector('.ch-tick'); if (tk) { tk.setAttribute('aria-label', 'доставлено'); }
        return;
      }
      if (msgs.some(function (x) { return x.id === m.id; })) { if (i >= 0) { msgs.splice(i, 1); } } else if (i >= 0) { msgs[i] = m; } else { msgs.push(m); }
      drawLog(true);
    }).catch(function (e) {
      tmp.pending = false; tmp.failed = true;
      if (cur && cur.id === id) { drawLog(true); if (/row-level|policy|42501/i.test(e.message + ' ' + e.code)) { note('Сообщение не отправлено: этот человек ограничил переписку.'); } }
    });
  }
  /* Отправка: от кнопки разлетаются искры, как от стартующей ракеты. Живут полсекунды и исчезают. */
  function burst() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
    var from = $('chSend').getBoundingClientRect(), host = chat.getBoundingClientRect(), box = el('div', 'ch-burst');
    box.style.left = (from.left - host.left + from.width / 2) + 'px'; box.style.top = (from.top - host.top + from.height / 2) + 'px';
    for (var i = 0; i < 9; i++) { var s = el('i'); s.style.setProperty('--a', (200 + i * 17 + Math.random() * 10) + 'deg'); s.style.setProperty('--d', (46 + Math.random() * 54) + 'px'); s.style.animationDelay = (i * 12) + 'ms'; box.appendChild(s); }
    chat.appendChild(box); window.setTimeout(function () { if (box.parentNode) { box.parentNode.removeChild(box); } }, 800);
  }

  /* ---------- смайлики ---------- */
  /* Обычные смайлики, которые есть на каждом телефоне: рисует их сам телефон, поэтому у всех они выглядят привычно. */
  var EMOJI = [
    ['Недавние', '🕘', []],
    ['Лица', '😀', '😀 😃 😄 😁 😆 😅 😂 🤣 😊 🙂 😉 😍 🥰 😘 😗 😋 😜 🤪 😎 🤩 🥳 😏 😌 🤔 🤨 😐 😶 🙄 😬 😴 😢 😭 😤 😡 🤯 😱 😳 🥺 😇 🤗 🤭 🤫 😷 🤒 🥶 🥵 🤝 🙏'.split(' ')],
    ['Жесты', '👍', '👍 👎 👌 ✌️ 🤞 🤟 🤙 👋 🖐️ ✋ 👏 🙌 🤲 💪 👊 ✊ 🤛 🤜 👉 👈 👆 👇 ☝️ ✍️ 🫶 🫡 🤷 🤦 🙋 🙆 🙅 💃 🕺 🏃 🚶 🧑‍💻 👨‍👩‍👧 👶 🧓 👀'.split(' ')],
    ['Сердца', '❤️', '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💋 🌹 🌷 💐 🌸 🌺 🎁 🎉 🎊 🎂 🍰 🥂 🍾 ⭐ 🌟 ✨ 💫 🔥 💯 ✅ ❌ ❓ ❗'.split(' ')],
    ['Жизнь', '🏠', '🏠 🚗 🚕 🚌 ✈️ 🚀 🌍 🌙 ☀️ ⛅ 🌧️ ❄️ ☕ 🍵 🍕 🍔 🍎 🍉 ⚽ 🏀 🥊 🎾 🎵 🎬 📷 📱 💻 💰 💳 🛒 🔧 🔨 💡 🔑 📍 ⏰ 📅 📞 ✉️ 🐶 🐱'.split(' ')]
  ];
  var etab = 1;
  function recent() { try { return JSON.parse(window.localStorage.getItem('chat.emoji') || '[]') || []; } catch (e) { return []; } }
  function insert(ch) {
    var t = $('chText'), a = t.selectionStart, b = t.selectionEnd;
    if (typeof a !== 'number') { a = b = t.value.length; }
    if (t.value.length + ch.length > t.maxLength) { return; }
    t.value = t.value.slice(0, a) + ch + t.value.slice(b);
    try { t.setSelectionRange(a + ch.length, a + ch.length); } catch (e) { /* поле не в фокусе */ }
    grow(); sendDraw();
    var r = recent().filter(function (x) { return x !== ch; }); r.unshift(ch);
    try { window.localStorage.setItem('chat.emoji', JSON.stringify(r.slice(0, 24))); } catch (e) { /* нет места */ }
    if (etab !== 0) { drawEmoji(true); }   // вкладка «Недавние» появляется после первого смайлика; сетка под пальцем не прыгает
  }
  function drawEmoji(tabsOnly) {
    var tabs = $('chEtabs'), grid = $('chEgrid'); tabs.textContent = '';
    EMOJI[0][2] = recent();
    if (etab === 0 && !EMOJI[0][2].length) { etab = 1; }
    EMOJI.forEach(function (cat, i) {
      if (i === 0 && !cat[2].length) { return; }
      var b = el('button', '', cat[1]); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', cat[0]); b.setAttribute('aria-selected', i === etab ? 'true' : 'false');
      b.addEventListener('click', function () { etab = i; drawEmoji(); });
      tabs.appendChild(b);
    });
    if (tabsOnly) { return; }
    grid.textContent = '';
    EMOJI[etab][2].forEach(function (ch) {
      var b = el('button', '', ch); b.type = 'button'; b.setAttribute('aria-label', 'Смайлик ' + ch);
      /* клавиатура не должна выскакивать от нажатия на смайлик */
      b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); });
      b.addEventListener('click', function () { insert(ch); });
      grid.appendChild(b);
    });
  }
  function closeEmoji() { var was = !$('chEmoji').hidden; $('chEmoji').hidden = true; $('chEbtn').setAttribute('aria-expanded', 'false'); $('chEbtn').setAttribute('aria-label', 'Смайлики'); $('chLog').style.paddingBottom = ''; if (was && !chat.hidden) { toBottom(); } }
  /* Одна кнопка слева от поля переключает панель смайликов и клавиатуру: на ней нарисовано то, что откроется по нажатию. */
  $('chEbtn').addEventListener('click', function () {
    var box = $('chEmoji');
    if (!box.hidden) { closeEmoji(); $('chText').focus(); return; }          // были смайлики: открываем клавиатуру
    $('chText').blur(); drawEmoji(); box.hidden = false;
    this.setAttribute('aria-expanded', 'true'); this.setAttribute('aria-label', 'Клавиатура');
    toBottom();
  });
  $('chText').addEventListener('focus', closeEmoji);
  /* Когда место под переписку сжимается (панель смайликов, клавиатура), конец переписки остаётся на виду. */
  var nearEnd = true;
  $('chLog').addEventListener('scroll', function () { nearEnd = atBottom(); }, { passive: true });
  ['touchstart', 'wheel'].forEach(function (ev) { $('chLog').addEventListener(ev, function () { window.clearInterval(pin); }, { passive: true }); });
  if (window.ResizeObserver) { new ResizeObserver(function () { if (nearEnd && !chat.hidden) { toBottom(); } }).observe($('chLog')); }
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', function () { if (nearEnd && !chat.hidden) { toBottom(); } }); }

  function grow() { var t = $('chText'); t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 132) + 'px'; }
  $('chText').addEventListener('input', function () { grow(); sendDraw(); });
  $('chText').addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !ev.shiftKey && window.matchMedia('(pointer: fine)').matches) { ev.preventDefault(); $('chForm').requestSubmit(); } });
  $('chForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (rec) { recEnd(true); note(''); return; }
    var text = $('chText').value.replace(/\s+$/, '').replace(/^\s+/, '');
    if (!text) { recStart(); return; }
    if (sending) { return; }
    /* ссылку-приглашение акции «Приведи друга» отправляем только тому, кто нам уже писал: незнакомым она приходит как спам */
    if (cur && cur.mode !== 'team' && /[?&]m=[A-Za-z0-9-]{6,40}\S*[?&]r=[A-Za-z0-9_.]{2,40}/.test(text) && !msgs.some(function (m) { return !m.mine; })) { toast('Приглашение можно отправить тому, кто вам уже писал. Незнакомым не отправляем: иначе это спам.'); return; }
    var keep = !$('chEmoji').hidden;
    $('chText').value = ''; grow(); sendDraw(); if (!keep) { $('chText').focus(); }
    post(text);
  });
  function drawBlock() { $('chBlock').textContent = cur && cur.blocked ? 'Разблокировать' : 'Заблокировать'; note(cur && cur.blocked ? 'Вы заблокировали этого человека. Он не может вам писать.' : ''); }
  $('chMenu').addEventListener('click', function () { var box = $('chMenuBox'); box.hidden = !box.hidden; this.setAttribute('aria-expanded', box.hidden ? 'false' : 'true'); $('chReport').textContent = 'Пожаловаться'; $('chDelete').textContent = 'Удалить чат'; $('chDelete').removeAttribute('data-sure'); });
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
  $('chDelete').addEventListener('click', function () {
    if (!cur) { return; }
    if (this.getAttribute('data-sure') !== cur.id) { this.setAttribute('data-sure', cur.id); this.textContent = 'Удалить переписку у себя? Нажмите ещё раз'; return; }
    this.removeAttribute('data-sure'); $('chMenuBox').hidden = true; $('chMenu').setAttribute('aria-expanded', 'false');
    var c = chats.filter(function (x) { return x.id === cur.id; })[0] || { id: cur.id, other: cur.other };
    returnTo = null; chat.hidden = true; removeChat(c, true);
  });
  /* Со страницы собеседника «назад» ведёт обратно в этот же чат, а не в общий список. */
  var returnTo = null;
  $('chWho').addEventListener('click', function () { if (cur && cur.mode === 'shop') { var sid = cur.other.shop, keep = { id: cur.id, other: cur.other }; SRV.shopById(sid).then(function (p) { if (p && window.APP_BIZ) { returnTo = keep; stopPolling(); chat.hidden = true; window.APP_BIZ.view(p); } }, function () { toast('Страница не открылась: нет связи.'); }); return; } if (cur) { returnTo = { id: cur.id, other: cur.other }; stopPolling(); chat.hidden = true; window.APP_ME.show(cur.other); } });
  function back() { var r = returnTo; returnTo = null; if (r && ONLINE) { openChat(r.id, r.other); } else if (cur && cur.mode === 'team' && window.APP_INBOX) { var tp = cur.other.teamOf; people.hidden = true; chat.hidden = true; stopPolling(); cur = null; window.APP_INBOX.reopen(tp); } else if (window.APP_FEED && window.APP_FEED.claim()) { people.hidden = true; chat.hidden = true; stopPolling(); } else { openPeople(); } }
  $('chBack').addEventListener('click', function () { recEnd(false); stopPlay(); closeView(); stopPolling(); if (cur && cur.mode === 'team' && window.APP_INBOX) { var tp = cur.other.teamOf; cur = null; returnTo = null; people.hidden = true; chat.hidden = true; window.APP_INBOX.reopen(tp); return; } cur = null; if (window.APP_FEED && window.APP_FEED.claim()) { chat.hidden = true; return; } openPeople(); });
  $('peClose').addEventListener('click', function () { people.hidden = true; });
  $('peQ').addEventListener('input', find);
  $('peGateBtn').addEventListener('click', function () { people.hidden = true; window.APP_ME.edit(); });
  $('dockPeople').addEventListener('click', function () { if (ONLINE) { openPeople(); } else if (window.APP_ME) { window.APP_ME.demo(true); } });

  /* Пока приложение на экране: отмечаемся «в сети» и следим за новыми сообщениями. */
  if (ONLINE) {
    window.setInterval(function () { if (!document.hidden && hasPage()) { SRV.seen().catch(function () {}); if (people.hidden && chat.hidden) { loadChats(true); } } }, 30000);
    window.setTimeout(function () { if (hasPage()) { SRV.seen().catch(function () {}); loadChats(true); } }, 2500);
  }

  window.APP_CHAT = { say: function (text, chatId) { if (!cur || chat.hidden || (chatId && cur.id !== chatId)) { return false; } post(text); return true; }, open: openPeople, back: back, openWith: openWith,
    /* чат со страницей дела (клиент) и чат с клиентом от имени страницы (команда) */
    openPage: function (chatId, page) { if (!ONLINE) { return; } returnTo = null; openChat(chatId, { id: 'shop:' + page.id, shop: page.id, isShop: true, handle: '', name: page.name || 'Страница дела', photo: page.photo || '' }); loadChats(true); },
    openTeam: function (chatId, person, page) { if (!ONLINE) { return; } returnTo = null; var o = {}, k; for (k in person) { if (Object.prototype.hasOwnProperty.call(person, k)) { o[k] = person[k]; } } o.teamOf = { id: page.id, name: page.name || 'Страница дела' }; openChat(chatId, o); }, redraw: function () { if (!people.hidden && !$('peQ').value) { drawChats(); } }, card: card, chatOpen: function () { return !!cur && !chat.hidden; }, hide: function () { recEnd(false); stopPlay(); people.hidden = true; chat.hidden = true; stopPolling(); }, online: ONLINE,
    unread: function () { return chats.reduce(function (s, c) { return s + c.unread; }, 0); },
    /* для звонков: есть ли переписка с человеком, текущий открытый чат, записать звонок в переписку */
    /* открыть чат по номеру (из уведомления): если списка ещё нет — загрузить */
    openById: function (chatId) {
      function go() { var c = chats.filter(function (x) { return x.id === chatId; })[0]; if (c) { if (window.APP_FEED) { window.APP_FEED.close(); } openChat(c.id, c.other); return true; } return false; }
      if (!go()) { loadChats(true).then(go).catch(function () {}); }
    },
    chatWith: function (personId) { return chats.filter(function (c) { return c.other && c.other.id === personId; })[0] || null; },
    current: function () { return cur && !chat.hidden ? cur : null; },
    reload: function () { return loadChats(true); },
    logCall: function (chatId, meta) { var text = meta.missed ? (meta.video ? '📹 Пропущенный видеозвонок' : '📞 Пропущенный звонок') : (meta.video ? '📹 Видеозвонок' : '📞 Звонок'); return SRV.sendMessage(chatId, text, { kind: 'call', meta: meta }).catch(function () { return SRV.sendMessage(chatId, text); }).then(function () { if (cur && cur.id === chatId) { poll(); } }, function () {}); } };
})();
