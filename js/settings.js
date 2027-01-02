/* Настройки (шестерёнка в «Я»): всё техническое в одном месте, как в Telegram — строки с цветными значками.
   Тексты короткие: одна строка — одно действие. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var box = $('settings'); if (!box) { return; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  var IC = {
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
    shield: '<path d="M12 3l7 3v5.5c0 4.4-3 8.2-7 9.5-4-1.3-7-5.1-7-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20a2 2 0 004 0"/>',
    voice: '<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/>',
    cam: '<rect x="3" y="7" width="13" height="10" rx="2.5"/><path d="M16 11l5-3v8l-5-3"/>',
    geo: '<path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0113 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.3"/>',
    invite: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M18 8v6M15 11h6"/>',
    wallet: '<path d="M4 7.5A2.5 2.5 0 016.5 5H18v3"/><path d="M4 7.5V17a2 2 0 002 2h13a1 1 0 001-1V9a1 1 0 00-1-1H6.5A2.5 2.5 0 014 5.5"/><circle cx="16" cy="13.5" r="1.2"/>',
    doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    out: '<path d="M14 4.5H7.5A2.5 2.5 0 005 7v10a2.5 2.5 0 002.5 2.5H14"/><path d="M11 12h9.5M17 8.5l3.5 3.5-3.5 3.5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + '</svg>'; }
  /* строка: значок в цветном квадрате, название, справа значение или переключатель */
  function row(o) {
    var r = el('button', 'st-row' + (o.danger ? ' danger' : '')); r.type = 'button'; if (o.id) { r.id = o.id; }
    var i = el('span', 'st-ic'); i.style.background = o.color; i.innerHTML = svg(o.icon); r.appendChild(i);
    var tw = el('span', 'st-t'); tw.appendChild(el('span', 'st-tt', o.title)); var subl = el('span', 'st-ts', o.sub || ''); if (!o.sub) { subl.hidden = true; } tw.appendChild(subl); r.appendChild(tw);
    r.sub = function (t, cls) { subl.textContent = t || ''; subl.hidden = !t; subl.className = 'st-ts' + (cls ? ' ' + cls : ''); };
    var v = el('span', 'st-v'); r.appendChild(v);
    if (o.toggle) { var sw = el('i', 'st-sw'); sw.setAttribute('aria-hidden', 'true'); sw.appendChild(el('b')); r.appendChild(sw); r.setAttribute('role', 'switch'); }
    else if (!o.danger && !o.plain) { var ch = el('span', 'st-chev'); ch.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'; r.appendChild(ch); }
    if (o.click) { r.addEventListener('click', o.click); }
    r.val = function (t, cls) { v.textContent = t || ''; v.className = 'st-v' + (cls ? ' ' + cls : ''); };
    r.on = function (on) { r.classList.toggle('on', !!on); r.setAttribute('aria-checked', on ? 'true' : 'false'); };
    return r;
  }
  function introOff() { try { return window.localStorage.getItem('intro.off') === '1'; } catch (e) { return false; } }
  function group(rows, note, head) {
    var g = el('div', 'st-group'); if (head) { g.appendChild(el('h3', 'st-gh', head)); } rows.forEach(function (r) { g.appendChild(r); });
    var w = el('div', 'st-block'); w.appendChild(g); if (note) { w.appendChild(el('p', 'st-note', note)); }
    return w;
  }

  /* ---------- разрешения устройства ---------- */
  var PERM = { mic: 'microphone', cam: 'camera', geo: 'geolocation' };
  var WORD = { granted: ['Разрешено', 'ok'], denied: ['Выключено', 'bad'], prompt: ['Спросит', ''], none: ['Нет', ''] };
  function permState(k) {
    if (k === 'geo' && !navigator.geolocation) { return Promise.resolve('none'); }
    if (k !== 'geo' && !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { return Promise.resolve('none'); }
    if (!navigator.permissions || !navigator.permissions.query) { return Promise.resolve('prompt'); }
    return navigator.permissions.query({ name: PERM[k] }).then(function (r) { return r.state; }).catch(function () { return 'prompt'; });
  }
  function permAsk(k) {
    if (k === 'geo') { return new Promise(function (ok) { navigator.geolocation.getCurrentPosition(function () { ok('granted'); }, function (e) { ok(e && e.code === 1 ? 'denied' : 'granted'); }, { timeout: 12000, maximumAge: 600000 }); }); }
    return navigator.mediaDevices.getUserMedia(k === 'mic' ? { audio: true } : { video: true })
      .then(function (s) { s.getTracks().forEach(function (t) { t.stop(); }); return 'granted'; }, function () { return 'denied'; });
  }
  function web() { return !!(window.APP_WEBSET && window.APP_WEBSET.on()); }
  var HOW = web() ? 'Включите в браузере: значок слева от адреса сайта → Разрешения.' : 'Включите в настройках телефона: Приложения → DaiFu (или Chrome) → Разрешения.', common = false;
  function permRow(k, title, icon, color) {
    var r = row({ title: title, icon: icon, color: color, id: 'st-' + k, click: function () {
      permState(k).then(function (st) {
        if (st === 'granted') { toast(title + ': уже разрешено. Выключить можно в настройках ' + (web() ? 'браузера.' : 'телефона.')); return; }
        if (st === 'denied') { toast(title + ' выключен. ' + HOW); return; }
        if (st === 'none') { toast('На этом устройстве нет: ' + title.toLowerCase() + '.'); return; }
        r.sub('Спрашиваем…'); permAsk(k).then(function (s2) { paintPerm(r, k, s2); if (s2 === 'denied') { toast(HOW); } });
      });
    } });
    return r;
  }
  function paintPerm(r, k, st) { var w = WORD[st] || WORD.prompt; r.sub(w[0], w[1]); }

  /* ---------- «Аккаунты» ---------- */
  function drawAcc(host) {
    host.textContent = ''; var B = window.APP_BIZ; if (!B || !B.pages) { return; }
    var own = B.pages().filter(function (p) { return p.id; }), team = B.team ? B.team() : []; if (!own.length && !team.length) { return; }
    var list = [], mk = function (p, staff) {
      var r = el('button', 'st-row st-acc'); r.type = 'button'; r.setAttribute('data-shop', p.id);
      var pic = el('span', 'st-accpic'); if (/^(https?:|data:)/.test(p.photo || '')) { var im = el('img'); im.alt = ''; im.src = p.photo; pic.appendChild(im); } else { pic.textContent = (p.name || 'Д').charAt(0).toUpperCase(); } r.appendChild(pic);
      var tw = el('span', 'st-t'); tw.appendChild(el('span', 'st-tt', p.name || 'Страница дела')); tw.appendChild(el('span', 'st-ts', staff ? 'Вы сотрудник' : 'Ваша страница дела')); r.appendChild(tw);
      var n = el('span', 'st-accn'); n.hidden = true; r.appendChild(n); r.count = function (v) { n.textContent = v > 99 ? '99+' : String(v); n.hidden = !v; r.setAttribute('aria-label', (p.name || '') + (v ? ', новых заказов: ' + v : '')); };
      var ch = el('span', 'st-chev'); ch.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'; r.appendChild(ch);
      r.addEventListener('click', function () { close(); if (staff && B.openWork) { B.openWork(p); } else { B.view(p); } });
      if (staff && p.fresh) { r.count(p.fresh); } list.push([p.id, r]); return r;
    };
    var rs = own.map(function (p) { return mk(p, false); }).concat(team.map(function (p) { return mk(p, true); }));
    var g = group(rs, 'Уведомления о заказах, сообщениях и звонках клиентов приходят по всем страницам сразу — переключаться для этого не нужно.', 'Аккаунты'); g.id = 'stAcc'; host.appendChild(g);
    /* счётчик строки: новые заказы плюс клиенты, которые ждут ответа в чатах страницы */
    var S = window.APP_SERVER, n1 = {}, n2 = {}, show = function () { list.forEach(function (x) { x[1].count((n1[x[0]] || 0) + (n2[x[0]] || 0)); }); };
    team.forEach(function (p) { if (p.fresh) { n1[p.id] = Number(p.fresh) || 0; } });
    if (S && S.dineBadge && S.available && S.available()) { S.dineBadge().then(function (d) { ((d && d.shops) || []).forEach(function (s) { n1[s.shop] = Number(s.fresh) || 0; }); show(); }, function () { /* без связи — без счётчиков */ }); }
    if (window.APP_INBOX && window.APP_INBOX.badge) { window.APP_INBOX.badge().then(function (c) { Object.keys(c || {}).forEach(function (k) { n2[k] = Number(c[k]) || 0; }); show(); }, function () { /* без связи */ }); }
  }

  /* ---------- экран ---------- */
  var rows = {};
  function draw() {
    var body = $('stBody'); body.textContent = '';
    /* шапка как в Telegram: большое фото, имя, номер и @имя */
    var me = (window.APP_ME && window.APP_ME.card) ? window.APP_ME.card() : {};
    if (!common) { var prof = el('div', 'st-prof'); prof.id = 'stProfile';
    var av = el('button', 'st-av'); av.type = 'button'; av.setAttribute('aria-label', 'Изменить фото и страницу');
    if (me.photo) { av.style.backgroundImage = 'url("' + me.photo + '")'; } else { av.textContent = (me.name || 'С').trim().charAt(0).toUpperCase(); }
    var cam = el('span', 'st-cam'); cam.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 016.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0120 8.5v8a2.5 2.5 0 01-2.5 2.5h-11A2.5 2.5 0 014 16.5z"/><circle cx="12" cy="12.5" r="3.4"/></svg>'; av.appendChild(cam);
    av.addEventListener('click', edit); prof.appendChild(av);
    prof.appendChild(el('strong', 'st-name', me.name || 'Ваше имя'));
    var sub = el('span', 'st-line', me.handle ? '@' + me.handle : ''); prof.appendChild(sub);
    body.appendChild(prof);
    if (window.APP_SERVER && window.APP_SERVER.contact) { window.APP_SERVER.contact().then(function (c) { if (c && (c.phone || c.email)) { sub.textContent = pretty(c) + (me.handle ? ' • @' + me.handle : ''); } }); }

    /* «Аккаунты», как в Telegram: свои страницы дела и страницы работодателей. Вход один — переключаться можно одним касанием */
    var accHost = el('div'); accHost.id = 'stAccHost'; body.appendChild(accHost); drawAcc(accHost);
    if (window.APP_BIZ && window.APP_BIZ.reload) { window.APP_BIZ.reload().then(function () { if (accHost.isConnected) { drawAcc(accHost); } }, function () { /* нет связи: список из памяти */ }); }

    body.appendChild(group([
      row({ title: 'Мой профиль', sub: 'Имя, @имя, фото, «О себе»', icon: 'user', color: '#3B82F6', id: 'stMe', click: edit }),
      row({ title: 'Кто видит мою страницу', sub: 'Публикации, подписчики, подписки, друзья', icon: 'shield', color: '#38BDF8', id: 'stPrivacy', click: function () { if (window.APP_PEOPLE) { window.APP_PEOPLE.privacy(); } } }),
      row({ title: 'Звонки', sub: 'Набрать номер и журнал звонков', icon: 'bell', color: '#22C55E', id: 'stDial', click: function () { if (window.APP_DIAL) { window.APP_DIAL.open(); } } }),
      row({ title: 'Мои номера', sub: 'Личный, рабочие и именные', icon: 'user', color: '#F59E0B', id: 'stNums', click: function () { if (window.APP_NUM && window.APP_NUM.mine) { window.APP_NUM.mine(); } } }),
      row({ title: 'Кто может мне звонить', sub: 'Все, близкие или никто', icon: 'bell', color: '#22C55E', id: 'stCalls', click: function () { if (window.APP_CALL && window.APP_CALL.rules) { window.APP_CALL.rules(); } } }),
      row({ title: 'Мои заказы', sub: 'Товары, еда, брони и записи — всё в одном месте', icon: 'wallet', color: '#F59E0B', id: 'stOrders', click: function () { close(); if (window.APP_ORDERS) { window.APP_ORDERS.open(); } } }),
      row({ title: 'Кошелёк', sub: 'Баланс, пополнение, история', icon: 'wallet', color: '#D4A017', id: 'stWallet', click: function () { close(); if (window.APP_FEED) { window.APP_FEED.wallet(); } } }),
      row({ title: 'Пригласить друзей', sub: 'Ссылка, QR-код, СМС', icon: 'invite', color: '#0EA5E9', id: 'stInvite', click: function () { close(); if (window.APP_AUTH) { window.APP_AUTH.invite(); } } })
    ]));

    }
    rows.push = row({ title: 'Уведомления', sub: 'Звонки и сообщения в фоне', icon: 'bell', color: '#EF4444', toggle: true, id: 'stPush', click: togglePush });
    rows.voice = row({ title: 'Голос DaiFu', sub: '', icon: 'voice', color: '#8B5CF6', id: 'stVoice', click: function () { if (common) { window.APP_WEBSET.close(); } close(); if (window.APP_SAM && window.APP_SAM.voice) { window.APP_SAM.voice(); } } });
    rows.intro = row({ title: 'Открытия при запуске', sub: 'Каждый раз новая карточка об одном из разделов', icon: 'info', color: '#6366F1', toggle: true, id: 'stIntro', click: function () { var on = introOff(); try { if (on) { window.localStorage.removeItem('intro.off'); } else { window.localStorage.setItem('intro.off', '1'); } } catch (e) { /* хранилище закрыто */ } rows.intro.on(on); } });
    rows.intro.on(!introOff());
    rows.pushTest = row({ title: 'Проверить уведомления', sub: 'Если звонки и сообщения приходят с опозданием', icon: 'bell', color: '#F59E0B', id: 'stPushTest', click: function () { if (window.APP_PUSHTEST) { window.APP_PUSHTEST.open(); } } });
    /* память приложения: картинки разделов на устройстве (js/mem.js) */
    rows.mem = row({ title: 'Память приложения', sub: '', icon: 'info', color: '#14B8A6', id: 'stMem', click: function () { if (window.APP_MEM) { window.APP_MEM.open(); } } });
    if (window.APP_MEM) { var memSub = function () { rows.mem.sub(window.APP_MEM.line()); }; window.APP_MEM.on(memSub); window.APP_MEM.count().then(memSub); }
    body.appendChild(group([rows.push, rows.pushTest, rows.voice, rows.intro, rows.mem]));

    rows.mic = permRow('mic', 'Микрофон', 'mic', '#F97316');
    rows.cam = permRow('cam', 'Камера', 'cam', '#22C55E');
    rows.geo = permRow('geo', 'Геопозиция', 'geo', '#14B8A6');
    body.appendChild(group([rows.mic, rows.cam, rows.geo], 'Нажмите, чтобы разрешить. Выключить — в настройках ' + (web() ? 'браузера.' : 'телефона.'), 'Доступ'));

    body.appendChild(group([
      row({ title: 'С чего начать', sub: 'Подсказка: найти, продать, открыть бизнес-страницу', icon: 'info', color: '#38BDF8', id: 'stHello', click: function () { if (window.APP_WEBSET && window.APP_WEBSET.shown && window.APP_WEBSET.shown()) { window.APP_WEBSET.close(); } close(); if (window.APP_HELLO) { window.setTimeout(window.APP_HELLO.show, 120); } } }),
      row({ title: 'Условия и правила', sub: 'Соглашение, данные, оплата', icon: 'doc', color: '#64748B', id: 'stTerms', click: function () { if (window.APP_AUTH) { window.APP_AUTH.terms(); } } }),
      row({ title: 'Безопасные сделки', sub: 'Как не попасть на мошенников', icon: 'shield', color: '#22C55E', id: 'stSafe', click: function () { if (window.APP_AUTH) { window.APP_AUTH.terms('safe'); } } })
    ], '', 'Помощь'));

    body.appendChild(group([
      (rows.lock = row({ title: 'Вход по отпечатку или лицу', sub: 'Замок при открытии приложения', icon: 'shield', color: '#0EA5E9', toggle: true, id: 'stLock', click: toggleLock })),
      row({ title: 'Пароль для входа', sub: 'Задать или сменить. Пришлём код на почту', icon: 'shield', color: '#6366F1', id: 'stPass', click: function () { if (window.APP_AUTH) { window.APP_AUTH.password(); } } }),
      row({ title: 'Выйти', icon: 'out', color: '#475569', danger: true, id: 'stLogout', click: function () { if (window.APP_AUTH) { window.APP_AUTH.logout(); } } }),
      row({ title: 'Удалить учётную запись', icon: 'trash', color: '#DC2626', danger: true, id: 'stDelete', click: function () { if (window.APP_AUTH) { window.APP_AUTH.del(); } } })
    ]));
    var ver = document.getElementById('ver'), vt = el('p', 'st-ver'); vt.id = 'stVer';
    vt.textContent = 'DaiFu' + (/Android/i.test(navigator.userAgent) ? ' для Android' : '') + ' · версия ' + (ver ? ver.textContent.replace(/^версия\s*/, '') : '');
    body.appendChild(vt);
    paint();
  }
  function edit() { close(); if (window.APP_ME) { window.APP_ME.edit(); } }
  function pretty(c) {
    if (c.phone) { var d = String(c.phone).replace(/\D/g, ''); return '+' + d.slice(0, Math.max(3, d.length - 6)) + ' •••• ' + d.slice(-2); }
    var m = String(c.email).split('@'); return m[0].slice(0, 2) + '•••@' + (m[1] || '');
  }
  function paint() {
    var P = window.APP_PUSH, st = P ? P.state() : 'unsupported';
    if (rows.lock) { rows.lock.on(!!(window.APP_LOCK && window.APP_LOCK.on())); }
    rows.push.on(st === 'on'); rows.push.sub(st === 'denied' ? (web() ? 'Запрещены в браузере' : 'Запрещены в настройках телефона') : (st === 'unsupported' ? 'Этот браузер не умеет' : 'Звонки и сообщения в фоне'), st === 'denied' ? 'bad' : '');
    var vk = ''; try { var v = JSON.parse(window.localStorage.getItem('sam.voice') || 'null'); vk = v && v.kind === 'm' ? 'Мужской' : (v && v.kind === 'f' ? 'Женский' : ''); } catch (e) { /* нет */ }
    var wake = false; try { wake = JSON.parse(window.localStorage.getItem('sam.wake') || 'false') === true; } catch (e) { /* нет */ }
    rows.voice.sub([vk ? vk + ' голос' : 'Выбрать голос', wake ? '«Привет, DaiFu»' : ''].filter(Boolean).join(' · '));
    ['mic', 'cam', 'geo'].forEach(function (k) { permState(k).then(function (s) { paintPerm(rows[k], k, s); }); });
  }
  /* замок по отпечатку или лицу: включить можно только на своей странице с паролем — он запасной путь */
  function toggleLock() {
    var L = window.APP_LOCK; if (!L) { return; }
    if (L.on()) { L.disable(); rows.lock.on(false); toast('Замок выключен.'); return; }
    window.APP_SERVER.myLogin().then(function (me) {
      if (!me.email) { toast('Сначала зарегистрируйтесь: замок работает на своей странице.'); return; }
      if (!me.pw) { toast('Сначала задайте пароль в строке «Пароль для входа»: он нужен как запасной путь.'); return; }
      return L.enable().then(function () { rows.lock.on(true); toast('Замок включён. Теперь приложение открывается по отпечатку или лицу.'); });
    }).catch(function (e) {
      rows.lock.on(false);
      toast(e && e.none ? e.message : (e && e.name === 'NotAllowedError' ? 'Проверка отменена, замок не включён.' : 'Замок не включился. ' + ((e && e.message) || '')));
    });
  }
  function togglePush() {
    var P = window.APP_PUSH; if (!P) { return; }
    var st = P.state();
    if (st === 'unsupported') { toast('Этот браузер не присылает уведомления. Откройте DaiFu в Chrome или установите приложение.'); return; }
    if (st === 'denied') { toast('Уведомления запрещены. ' + HOW); return; }
    rows.push.classList.add('busy');
    (st === 'on' ? P.off().then(function () { toast('Уведомления выключены.'); }) : P.enable()).then(function () { rows.push.classList.remove('busy'); paint(); }, function () { rows.push.classList.remove('busy'); paint(); });
  }
  function open(o) { common = !!(o && o.common); if (!common && web() && window.APP_WEBSET.open('me')) { return; } draw(); box.hidden = false; $('stBody').scrollTop = 0; document.documentElement.classList.add('st-open'); }
  function close() { box.hidden = true; document.documentElement.classList.remove('st-open'); }
  $('stBack').addEventListener('click', close);
  document.addEventListener('visibilitychange', function () { if (!box.hidden && document.visibilityState === 'visible') { paint(); } });
  window.APP_SETTINGS = { open: open, close: close, back: function () { if (box.hidden) { return false; } close(); return true; } };
}());
