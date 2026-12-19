/* Каналы и Группы. В канале пишет владелец, остальные читают; в группе пишут все участники.
   Общего списка нет: человек видит свои и то, что нашёл поиском. Поиск понимает любой язык и раскладку (js/roomfind.js).
   База: db/25-rooms.txt. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var page = $('groups'), view = $('room'); if (!page || !view) { return; }
  var SRV = window.APP_SERVER, F = window.APP_ROOMFIND;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function city() { return window.APP_ME && window.APP_ME.city ? window.APP_ME.city() : ''; }
  function words(kind) { return kind === 'group' ? { one: 'группа', acc: 'группу', many: 'Группы', mine: 'Мои группы', make: 'Создать группу', fresh: 'Новая группа', find: 'Поиск групп' } : { one: 'канал', acc: 'канал', many: 'Каналы', mine: 'Мои каналы', make: 'Создать канал', fresh: 'Новый канал', find: 'Поиск каналов' }; }
  function people(n) { n = n || 0; var a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'участник' : (a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'участника' : 'участников')); }
  function why(e) { return e && e.noFn ? 'Каналы и группы включатся после обновления базы: файл 25.' : (/fetch|network|Failed/i.test(String(e && e.message)) ? 'Нет связи с сервером.' : String((e && e.message) || 'Не получилось.')); }
  var HUES = [200, 262, 158, 28, 330, 46, 184, 286];
  function ava(node, r) { var s = String(r.id || r.title || ''), h = 0; for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 997; } var hue = HUES[h % HUES.length]; node.style.background = 'linear-gradient(135deg, hsl(' + hue + ' 80% 56%), hsl(' + ((hue + 40) % 360) + ' 70% 38%))'; node.textContent = (String(r.title || '?').trim().charAt(0) || '?').toUpperCase(); }
  function when(iso) { if (!iso) { return ''; } var d = new Date(iso), n = new Date(), hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); return d.toDateString() === n.toDateString() ? hm : ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ' ' + hm; }

  /* ================= список: вкладки, поиск, свои ================= */
  var tab = 'channel', q = '', mine = { channel: null, group: null }, found = null, busy = false, token = 0, timer = 0, lastPlan = null;
  var body = $('rmBody'), input = $('rmQ');
  function setTab(t) {
    tab = t; $('rmTabC').classList.toggle('on', t === 'channel'); $('rmTabG').classList.toggle('on', t === 'group'); page.setAttribute('data-tab', t);
    var w = words(t); input.placeholder = w.find + ': футбол…'; $('rmNew').setAttribute('aria-label', w.make);
    found = null; draw(); if (q) { search(true); } loadMine();
  }
  function loadMine() {
    if (!ONLINE) { mine[tab] = []; draw(); return; }
    var t = tab; SRV.roomMine(t).then(function (list) { mine[t] = list; if (t === tab && !q) { draw(); } }).catch(function (e) { mine[t] = []; mine.err = why(e); if (t === tab && !q) { draw(); } });
  }
  function mark(node, title) {                       // подсветка набранных букв в названии
    var i = q ? title.toLowerCase().indexOf(q.toLowerCase()) : -1;
    if (i < 0) { node.textContent = title; return; }
    node.appendChild(document.createTextNode(title.slice(0, i))); node.appendChild(el('mark', '', title.slice(i, i + q.length))); node.appendChild(document.createTextNode(title.slice(i + q.length)));
  }
  function card(r, i, isMine) {
    var c = el('button', 'rm-card'); c.type = 'button'; c.style.setProperty('--i', Math.min(i, 10));
    var a = el('span', 'rm-ava'); ava(a, r); c.appendChild(a);
    var mid = el('span', 'rm-mid'), name = el('strong'); mark(name, r.title || ''); mid.appendChild(name);
    var sub = el('span', 'rm-sub'), bits = [];
    if (r.topic && F.topicName(r.topic)) { bits.push(F.topicName(r.topic)); } if (r.city) { bits.push(r.city); } bits.push(people(r.members));
    sub.textContent = bits.join(' · '); mid.appendChild(sub);
    if (r.last_text) { mid.appendChild(el('span', 'rm-last', r.last_text)); }
    var tags = el('span', 'rm-tags');
    if (!isMine && r.live > 0) { var live = el('span', 'rm-live'); live.appendChild(el('i')); live.appendChild(document.createTextNode('сейчас ' + r.live)); tags.appendChild(live); }
    if (!isMine && r.city && city() && r.city.toLowerCase() === city().toLowerCase()) { tags.appendChild(el('span', 'rm-near', 'ваш город')); }
    if (isMine && r.open === false) { tags.appendChild(el('span', 'rm-lock', 'закрытый')); }
    if (tags.childNodes.length) { mid.appendChild(tags); }
    c.appendChild(mid);
    if (isMine) { if (r.unread > 0) { c.appendChild(el('span', 'rm-badge' + (r.muted ? ' quiet' : ''), r.unread > 99 ? '99+' : String(r.unread))); } }
    else { c.appendChild(el('span', 'rm-go' + (r.mine ? ' in' : ''), r.mine ? 'Открыть' : 'Вступить')); }
    c.addEventListener('click', function () { openRoom(r.id); });
    return c;
  }
  function draw() {
    var w = words(tab); body.textContent = ''; $('rmClear').hidden = !q; page.classList.toggle('busy', busy);
    if (!ONLINE) { body.appendChild(el('p', 'rm-note', 'Каналы и группы работают с интернетом. Откройте приложение без режима показа.')); return; }
    if (q) {
      if (lastPlan && lastPlan.topicName) { var th = el('div', 'rm-hint'); th.appendChild(el('span', '', 'Ищу и по смыслу:')); th.appendChild(el('b', '', lastPlan.topicName)); body.appendChild(th); }
      if (found === null) { for (var s = 0; s < 3; s++) { body.appendChild(el('div', 'rm-skel')); } return; }
      if (typeof found === 'string') { body.appendChild(el('p', 'rm-note', found)); return; }
      found.forEach(function (r, i) { body.appendChild(card(r, i, false)); });
      var none = el('div', 'rm-none');
      none.appendChild(el('p', '', found.length ? 'Не нашли нужное?' : 'Пока ничего не нашлось.'));
      var mk = el('button', 'rm-make'); mk.type = 'button'; mk.textContent = '+ ' + w.make + ' «' + q.slice(0, 30) + '»'; mk.addEventListener('click', function () { create(q); }); none.appendChild(mk);
      body.appendChild(none); return;
    }
    var list = mine[tab];
    if (list && list.length) { body.appendChild(el('h3', 'rm-h', w.mine)); list.forEach(function (r, i) { body.appendChild(card(r, i, true)); }); }
    else if (list === null) { body.appendChild(el('div', 'rm-skel')); }
    else if (mine.err) { body.appendChild(el('p', 'rm-note', mine.err)); }
    body.appendChild(el('h3', 'rm-h', 'Найдите по теме'));
    var chips = el('div', 'rm-chips');
    F.topics.forEach(function (t, i) { var b = el('button', 'rm-chip', t.name); b.type = 'button'; b.style.setProperty('--i', i); b.addEventListener('click', function () { input.value = t.name; q = t.name; search(true); }); chips.appendChild(b); });
    body.appendChild(chips);
    var mk2 = el('button', 'rm-make big'); mk2.type = 'button'; mk2.id = 'rmMake'; mk2.textContent = '+ ' + w.make; mk2.addEventListener('click', function () { create(''); }); body.appendChild(mk2);
    body.appendChild(el('p', 'rm-foot-note', tab === 'channel' ? 'В канале пишете вы, подписчики читают. Подходит для новостей, магазина, мастера.' : 'В группе пишут все участники. Подходит для соседей, класса, команды.'));
  }
  /* Живой поиск: с первой буквы. Ответ на устаревший запрос отбрасывается. */
  function search(now) {
    window.clearTimeout(timer); q = input.value.trim();
    if (!q) { found = null; busy = false; lastPlan = null; draw(); return; }
    lastPlan = F.plan(q); if (!lastPlan.qs.length) { found = []; draw(); return; }
    if (found === null || typeof found === 'string') { draw(); } else { $('rmClear').hidden = false; }
    busy = true; page.classList.add('busy');
    var my = ++token, t = tab, plan = lastPlan;
    timer = window.setTimeout(function () {
      SRV.roomSearch(t, plan.qs, plan.topic, city()).then(function (list) { if (my !== token) { return; } busy = false; found = list; draw(); })
        .catch(function (e) { if (my !== token) { return; } busy = false; found = why(e); draw(); });
    }, now ? 0 : 200);
  }
  input.addEventListener('input', function () { search(false); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); input.blur(); search(true); } });
  $('rmClear').addEventListener('click', function () { input.value = ''; search(true); input.focus(); });
  $('rmTabC').addEventListener('click', function () { setTab('channel'); });
  $('rmTabG').addEventListener('click', function () { setTab('group'); });
  $('rmNew').addEventListener('click', function () { create(q); });
  function open(kind, query) {
    window.clearInterval(poll); cur = null;
    page.hidden = false; view.hidden = true; sheet.hidden = true; body.scrollTop = 0;
    if (query !== undefined) { input.value = query || ''; q = query || ''; }
    setTab(kind || tab);
  }

  /* ================= шторка: создание, изменение, меню ================= */
  var sheet = $('rmSheet'), box = $('rmSheetBox');
  function sheetOpen(title) { box.textContent = ''; var h = el('div', 'rm-sh-head'); h.appendChild(el('strong', '', title)); var x = el('button', 'rm-sh-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', sheetClose); h.appendChild(x); box.appendChild(h); sheet.hidden = false; return box; }
  function sheetClose() { sheet.hidden = true; box.textContent = ''; }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) { sheetClose(); } });
  function row(label, cls, fn) { var b = el('button', 'rm-row' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.addEventListener('click', fn); return b; }

  /* Создать или изменить. room — что меняем; без него создаём новое на текущей вкладке. */
  function create(title, room) {
    var kind = room ? room.kind : tab, w = words(kind), st = { topic: room ? room.topic : (lastPlan && q ? lastPlan.topic : ''), open: room ? room.open !== false : true };
    var b = sheetOpen(room ? 'Изменить' : w.fresh);
    var name = el('input', 'rm-in'); name.id = 'rmTitle'; name.maxLength = 60; name.placeholder = 'Название'; name.value = room ? room.title : (title || ''); name.autocomplete = 'off'; b.appendChild(name);
    var about = el('textarea', 'rm-in'); about.id = 'rmAbout'; about.maxLength = 300; about.rows = 2; about.placeholder = 'О чём ' + w.one + ' (необязательно)'; about.value = room ? room.about || '' : ''; b.appendChild(about);
    b.appendChild(el('span', 'rm-lab', 'Тема: по ней вас найдут'));
    var chips = el('div', 'rm-chips pick');
    F.topics.forEach(function (t) { var c = el('button', 'rm-chip' + (st.topic === t.id ? ' on' : ''), t.name); c.type = 'button'; c.addEventListener('click', function () { st.topic = st.topic === t.id ? '' : t.id; Array.prototype.forEach.call(chips.children, function (x) { x.classList.remove('on'); }); if (st.topic) { c.classList.add('on'); } }); chips.appendChild(c); });
    b.appendChild(chips);
    b.appendChild(el('span', 'rm-lab', 'Кто может войти'));
    var seg = el('div', 'rm-seg'), o1 = el('button', '', 'Открытый'), o2 = el('button', '', 'Закрытый'), note = el('p', 'rm-seg-note');
    function segDraw() { o1.classList.toggle('on', st.open); o2.classList.toggle('on', !st.open); note.textContent = st.open ? 'Виден в поиске, войти может любой.' : 'Не виден в поиске. Вход только по вашей ссылке-приглашению.'; }
    o1.type = o2.type = 'button'; o1.id = 'rmOpen'; o2.id = 'rmShut'; o1.addEventListener('click', function () { st.open = true; segDraw(); }); o2.addEventListener('click', function () { st.open = false; segDraw(); });
    seg.appendChild(o1); seg.appendChild(o2); b.appendChild(seg); b.appendChild(note); segDraw();
    var cty = room ? room.city : city(); if (cty) { b.appendChild(el('p', 'rm-city', 'Город: ' + cty + '. Жителям вашего города он покажется первым.')); }
    var msg = el('p', 'rm-msg'); msg.setAttribute('aria-live', 'polite'); b.appendChild(msg);
    var go = el('button', 'big-btn', room ? 'Сохранить' : 'Создать'); go.type = 'button'; go.id = 'rmCreate'; b.appendChild(go);
    go.addEventListener('click', function () {
      var t = name.value.trim(); if (t.length < 2) { msg.textContent = 'Название: не короче 2 букв.'; name.focus(); return; }
      go.disabled = true; msg.textContent = '';
      var d = { kind: kind, title: t, about: about.value.trim(), topic: st.topic, city: cty, open: st.open };
      (room ? SRV.roomUpdate(room.id, d).then(function () { return room.id; }) : SRV.roomCreate(d)).then(function (id) {
        sheetClose(); mine[kind] = null; if (!room) { input.value = ''; q = ''; found = null; }
        openRoom(id, !room && !st.open);
      }).catch(function (e) { go.disabled = false; msg.textContent = why(e); });
    });
    window.setTimeout(function () { if (!name.value) { name.focus(); } }, 120);
  }

  /* ================= внутри канала или группы ================= */
  var cur = null, posts = [], poll = 0, feed = $('rrFeed'), foot = $('rrFoot');
  function canPost() { return cur && (cur.kind === 'group' ? !!cur.role : (cur.role === 'owner' || cur.role === 'admin')); }
  function head() {
    ava($('rrAva'), cur); $('rrTitle').textContent = cur.title;
    $('rrSub').textContent = (cur.kind === 'channel' ? 'канал' : 'группа') + ' · ' + people(cur.members) + (cur.open === false ? ' · закрытый' : '');
  }
  function bubble(p) {
    var me = p.author === cur.me, b = el('div', 'rm-post' + (cur.kind === 'group' ? ' talk' : '') + (me ? ' me' : ''));
    if (cur.kind === 'group' && !me) { b.appendChild(el('span', 'rm-who', p.name || 'Участник')); }
    b.appendChild(el('p', '', p.body)); b.appendChild(el('time', '', when(p.created_at)));
    b.addEventListener('click', function () { postMenu(p); });
    return b;
  }
  function drawFeed(stick) {
    var atEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
    feed.textContent = '';
    if (!posts.length) { feed.appendChild(el('p', 'rm-empty', canPost() ? 'Напишите первое сообщение.' : 'Здесь пока пусто.')); }
    posts.slice().reverse().forEach(function (p) { feed.appendChild(bubble(p)); });
    if (stick || atEnd) { feed.scrollTop = feed.scrollHeight; }
  }
  function drawFoot() {
    foot.textContent = '';
    if (!cur.role) { var j = el('button', 'big-btn', 'Вступить'); j.type = 'button'; j.id = 'rrJoin'; j.addEventListener('click', function () { j.disabled = true; SRV.roomJoin(cur.id).then(function () { mine[cur.kind] = null; toast('Вы вступили.'); return reload(true); }).catch(function (e) { j.disabled = false; toast(why(e)); }); }); foot.appendChild(j); return; }
    if (!canPost()) { var m = el('button', 'rm-mute', cur.muted ? 'Включить звук' : 'Выключить звук'); m.type = 'button'; m.id = 'rrMute'; m.addEventListener('click', mute); foot.appendChild(m); return; }
    var wrap = el('div', 'rm-write'), ta = el('textarea'); ta.id = 'rrText'; ta.rows = 1; ta.maxLength = 4000; ta.placeholder = cur.kind === 'channel' ? 'Новость для подписчиков' : 'Сообщение';
    var send = el('button', 'rm-send'); send.type = 'button'; send.id = 'rrSend'; send.setAttribute('aria-label', 'Отправить');
    send.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M12 5l7 7-7 7"/></svg>';
    function fit() { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; }
    ta.addEventListener('input', fit);
    function fire() {
      var t = ta.value.trim(); if (!t || send.disabled) { return; }
      send.disabled = true;
      SRV.roomPost(cur.id, t).then(function () { ta.value = ''; fit(); send.disabled = false; return loadFeed(true); }).catch(function (e) { send.disabled = false; toast(why(e)); });
    }
    send.addEventListener('click', fire);
    wrap.appendChild(ta); wrap.appendChild(send); foot.appendChild(wrap);
  }
  function loadFeed(stick) {
    if (!cur) { return Promise.resolve(); }
    var id = cur.id;
    return SRV.roomFeed(id).then(function (list) {
      if (!cur || cur.id !== id) { return; }
      var changed = list.length !== posts.length || (list[0] && posts[0] && list[0].id !== posts[0].id) || (!!list[0] !== !!posts[0]);
      if (changed || stick) { posts = list; drawFeed(stick); if (cur.role && !document.hidden) { SRV.roomSeen(id).catch(function () { /* не страшно */ }); } }
    });
  }
  function reload(stick) {
    var id = cur.id;
    return SRV.roomGet(id).then(function (r) { if (!r) { throw new Error('Не найдено или закрыто.'); } cur = r; head(); drawFoot(); return loadFeed(stick); });
  }
  function openRoom(id, invite) {
    if (!ONLINE) { return; }
    window.clearInterval(poll); cur = { id: id, title: '…', kind: tab, members: 0, role: '' }; posts = [];
    view.hidden = false; feed.textContent = ''; foot.textContent = ''; $('rrTitle').textContent = '…'; $('rrSub').textContent = ''; $('rrAva').textContent = '';
    reload(true).then(function () { if (invite) { share(); } }).catch(function (e) { feed.textContent = ''; feed.appendChild(el('p', 'rm-empty', why(e))); });
    poll = window.setInterval(function () { if (!view.hidden && !document.hidden && cur && sheet.hidden) { loadFeed(false).catch(function () { /* следующая попытка */ }); } }, 5000);
  }
  function closeRoom() { window.clearInterval(poll); view.hidden = true; cur = null; if (!page.hidden) { loadMine(); if (q) { search(true); } } }
  function mute() { var on = !cur.muted; SRV.roomMute(cur.id, on).then(function () { cur.muted = on; drawFoot(); toast(on ? 'Звук выключен.' : 'Звук включён.'); }).catch(function (e) { toast(why(e)); }); }
  /* Приглашение: у владельца ссылка с кодом (по ней входят и в закрытый), у остальных — ссылка на открытый канал. */
  function share() {
    var base = window.location.href.split('?')[0].split('#')[0], admin = cur.role === 'owner' || cur.role === 'admin';
    if (!admin && cur.open === false) { toast('Приглашать в закрытый может владелец.'); return; }
    (admin ? SRV.roomCode(cur.id) : Promise.resolve('')).then(function (code) {
      var url = base + (code ? '?room=' + code : '?r=' + cur.id), text = '«' + cur.title + '» в приложении СЭМ';
      if (navigator.share) { navigator.share({ title: cur.title, text: text, url: url }).catch(function () { /* передумал */ }); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(function () { toast('Ссылка-приглашение скопирована.'); }, function () { toast(url); }); } else { toast(url); }
    }).catch(function (e) { toast(why(e)); });
  }
  function report(post) {
    var b = sheetOpen('Пожаловаться');
    ['Обман или мошенничество', 'Оскорбления, ненависть', 'Запрещённые товары', 'Спам', 'Другое'].forEach(function (r) {
      b.appendChild(row(r, '', function () { SRV.roomReport(cur.id, post ? post.id : null, r).then(function () { sheetClose(); toast('Жалоба отправлена оператору.'); }).catch(function (e) { toast(why(e)); }); }));
    });
  }
  function sure(label, text, fn) {            // опасное действие: второе касание подтверждает
    var b = row(label, 'danger', function () { if (b.getAttribute('data-sure')) { fn(); return; } b.setAttribute('data-sure', '1'); b.textContent = text; });
    return b;
  }
  function menu() {
    if (!cur || !cur.kind) { return; }
    var b = sheetOpen(cur.title), admin = cur.role === 'owner' || cur.role === 'admin', w = words(cur.kind);
    if (cur.about) { b.appendChild(el('p', 'rm-about', cur.about)); }
    var meta = [w.one, people(cur.members)]; if (cur.topic && F.topicName(cur.topic)) { meta.push(F.topicName(cur.topic)); } if (cur.city) { meta.push(cur.city); } meta.push(cur.open === false ? 'закрытый' : 'открытый');
    b.appendChild(el('p', 'rm-meta', meta.join(' · ')));
    if (admin || cur.open !== false) { var inv = row('Пригласить', 'accent', function () { sheetClose(); share(); }); inv.id = 'rrInvite'; b.appendChild(inv); }
    if (cur.role) { var mu = row(cur.muted ? 'Включить звук' : 'Выключить звук', '', function () { sheetClose(); mute(); }); b.appendChild(mu); }
    if (admin) { var ed = row('Изменить', '', function () { var r = cur; sheetClose(); create('', r); }); ed.id = 'rrEdit'; b.appendChild(ed); }
    if (admin) { b.appendChild(sure('Новая ссылка-приглашение', 'Старая перестанет работать. Нажмите ещё раз', function () { SRV.roomCode(cur.id, true).then(function () { sheetClose(); toast('Готово: старая ссылка больше не действует.'); }).catch(function (e) { toast(why(e)); }); })); }
    if (cur.role !== 'owner') { var rp = row('Пожаловаться', '', function () { report(null); }); rp.id = 'rrReport'; b.appendChild(rp); }
    if (cur.role && cur.role !== 'owner') { var lv = sure('Выйти', 'Нажмите ещё раз, чтобы выйти', function () { SRV.roomLeave(cur.id).then(function () { sheetClose(); mine[cur.kind] = null; closeRoom(); toast('Вы вышли.'); }).catch(function (e) { toast(why(e)); }); }); lv.id = 'rrLeave'; b.appendChild(lv); }
    if (cur.role === 'owner') { var dl = sure('Удалить ' + w.acc, 'Удалится всё, вернуть нельзя. Нажмите ещё раз', function () { SRV.roomDelete(cur.id).then(function () { sheetClose(); mine[cur.kind] = null; closeRoom(); toast('Удалено.'); }).catch(function (e) { toast(why(e)); }); }); dl.id = 'rrDelete'; b.appendChild(dl); }
  }
  function postMenu(p) {
    var b = sheetOpen('Сообщение'), admin = cur.role === 'owner' || cur.role === 'admin';
    b.appendChild(el('p', 'rm-about', p.body.slice(0, 200)));
    b.appendChild(row('Скопировать', '', function () { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(p.body).then(function () { toast('Скопировано.'); }, function () { /* нет доступа */ }); } sheetClose(); }));
    if (p.author !== cur.me) { b.appendChild(row('Пожаловаться', '', function () { report(p); })); }
    if (p.author === cur.me || admin) { b.appendChild(sure('Удалить', 'Нажмите ещё раз, чтобы удалить', function () { SRV.roomPostDelete(p.id).then(function () { sheetClose(); return loadFeed(false); }).catch(function (e) { toast(why(e)); }); })); }
  }
  $('rrBack').addEventListener('click', closeRoom);
  $('rrMenu').addEventListener('click', menu);
  $('rrInfo').addEventListener('click', menu);

  /* Ссылка-приглашение: ?room=код (вступить сразу) или ?r=номер (открыть и посмотреть). */
  (function invited() {
    var m = /[?&]room=([a-f0-9]{16,40})/.exec(window.location.search), r = /[?&]r=([a-f0-9-]{36})/.exec(window.location.search);
    if (!ONLINE || (!m && !r)) { return; }
    try { window.history.replaceState(null, '', window.location.pathname); } catch (e) { /* адрес останется */ }
    window.setTimeout(function () {
      if (window.APP_FEED) { window.APP_FEED.go('comm'); } else { open(); }
      if (r) { openRoom(r[1]); return; }
      SRV.roomJoinCode(m[1]).then(function (id) { mine.channel = mine.group = null; openRoom(id); toast('Вы вступили по приглашению.'); }).catch(function (e) { toast(why(e)); });
    }, 1500);
  }());

  /* Для СЭМа: «найди канал про футбол» и «подпиши». */
  function joinTop() {
    var r = Array.isArray(found) ? found[0] : null; if (!r) { return Promise.resolve(null); }
    if (r.mine) { openRoom(r.id); return Promise.resolve(r); }
    return SRV.roomJoin(r.id).then(function () { mine[tab] = null; openRoom(r.id); return r; });
  }
  function back() {
    if (!sheet.hidden) { sheetClose(); return true; }
    if (!view.hidden) { closeRoom(); return true; }
    return false;
  }
  window.APP_ROOMS = { open: open, back: back, find: function (kind, text) { open(kind, text); search(true); }, joinTop: joinTop, room: openRoom,
    _state: function () { return { tab: tab, q: q, found: Array.isArray(found) ? found.length : found, cur: cur && cur.id, role: cur && cur.role }; } };
}());
