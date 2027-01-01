/* Личная страница: имя, фото, интересы, свои сети и витрина публикаций.
   Сейчас хранится только на этом устройстве. Чужие сервисы (Telegram, Instagram, TikTok)
   загружаются только по нажатию «Показать»: до этого они ничего не узнают о посетителе. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'me.profile', page = $('meEdit'), view = $('me');
  var TAGS = ['Футбол', 'Бокс', 'Спорт', 'Путешествия', 'Автомобили', 'Музыка', 'Кино', 'Книги', 'Кулинария', 'Технологии', 'Игры', 'Бизнес', 'Фото', 'Мода', 'Природа', 'Семья и дети'];
  var NETS = [
    { id: 'tg', name: 'Telegram', hint: 'Имя канала или ссылка: t.me/имя', url: function (n) { return 'https://t.me/' + n; },
      read: function (v) { var m = /(?:t\.me|telegram\.me)\/(?:s\/)?([A-Za-z][A-Za-z0-9_]{3,31})/i.exec(v) || /^@?([A-Za-z][A-Za-z0-9_]{3,31})$/.exec(v); return m ? m[1] : ''; } },
    { id: 'ig', name: 'Instagram', hint: 'Имя или ссылка: instagram.com/имя', url: function (n) { return 'https://www.instagram.com/' + n + '/'; },
      read: function (v) { var m = /instagram\.com\/([A-Za-z0-9._]{1,30})/i.exec(v) || /^@?([A-Za-z0-9._]{1,30})$/.exec(v); return m && !/^(p|reel|reels|tv|explore|stories)$/i.test(m[1]) ? m[1] : ''; } },
    { id: 'tt', name: 'TikTok', hint: 'Имя или ссылка: tiktok.com/@имя', url: function (n) { return 'https://www.tiktok.com/@' + n; },
      read: function (v) { var m = /tiktok\.com\/@([A-Za-z0-9._]{2,24})/i.exec(v) || /^@?([A-Za-z0-9._]{2,24})$/.exec(v); return m ? m[1] : ''; } }
  ];
  var NAME = { tg: 'Telegram', ig: 'Instagram', tt: 'TikTok' };

  function load() {
    var d = {}; try { d = JSON.parse(window.localStorage.getItem(KEY) || '{}') || {}; } catch (e) { d = {}; }
    return { handle: d.handle || '', h0: d.h0 || '', synced: d.synced || '', name: d.name || '', about: d.about || '', city: d.city || '', photo: d.photo || '', tags: d.tags || [], nets: d.nets || {}, pins: d.pins || [],
      vis: { tags: !d.vis || d.vis.tags !== false, nets: !d.vis || d.vis.nets !== false, pins: !d.vis || d.vis.pins !== false } };
  }
  var me = load();
  function save(silent) { try { window.localStorage.setItem(KEY, JSON.stringify(me)); if (!silent) { touched = true; push(); } return true; } catch (e) { note('meInfo', 'Не получилось сохранить: на устройстве нет места.', true); return false; } }
  /* ---------- сервер: карточка, по которой человека находят и пишут ему ---------- */
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var pushTimer = null, handleTimer = null, handleOk = true;
  function savedIds() { return saved().map(function (x) { return x.id; }); }
  function card() { return JSON.stringify([me.handle, me.name, me.about, me.city, me.photo, me.tags, me.nets, me.pins, me.vis, savedIds()]); }
  /* что видят другие: скрытое переключателем «Видно всем» на сервер в открытом виде не уходит */
  function pubTags() { return me.vis.tags ? me.tags : []; }
  function ownPart() { return { tags: me.tags, nets: me.nets, pins: me.pins, vis: me.vis, saved: savedIds() }; }
  function pubPart() { var o = {}; if (me.vis.nets && Object.keys(me.nets).length) { o.nets = me.nets; } if (me.vis.pins && me.pins.length) { o.pins = me.pins; } return o; }
  function ready() { return !!(me.handle && me.name && me.synced); }
  /* Карточка уходит на сервер через секунду после последней правки, если есть имя и свободное @имя. */
  function push() {
    window.clearTimeout(pushTimer);
    if (!ONLINE || !me.name.trim() || !/^[a-z][a-z0-9_]{3,19}$/.test(me.handle) || !handleOk || me.synced === card()) { return; }
    pushTimer = window.setTimeout(function () {
      var sent = card();
      SRV.saveCard({ handle: me.handle, name: me.name.trim(), about: me.about, city: me.city, photo: me.photo, tags: pubTags() }).then(function () {
        /* вторая часть страницы; если база ещё не обновлена (нет файла 43), основная часть всё равно сохранена */
        return SRV.pageSave(ownPart(), pubPart()).catch(function (e) { if (!e || !e.noFn) { throw e; } });
      }).then(function () {
        me.synced = sent; me.h0 = me.handle; save(true); if (!draft) { handleNote('Вас можно найти как @' + me.handle + '.', 'ok'); }
        if (window.APP_AUTH) { window.APP_AUTH.claim(); }
        $('meInfo').textContent = 'Страница сохранена. Её видят люди, которые найдут вас по имени.'; $('meInfo').classList.remove('warn');
      }).catch(function (e) {
        if (/180 дней/.test(String(e && e.message))) {
          /* сервер не дал сменить имя: возвращаем прежнее, остальное на странице сохранится */
          var why = String(e.message).replace(/^.*?(Имя для поиска)/, '$1'); me.handle = me.h0 || me.handle; $('meHandle').value = me.handle; handleOk = true; save(true); handleNote(why, 'bad'); push();
        }
        else if (e.code === '23505') { handleOk = false; handleNote(/недавно освободилось/.test(String(e.message)) ? 'Это имя недавно освободилось и пока никому не выдаётся. Выберите другое.' : 'Это имя уже занято. Попробуйте другое.', 'bad'); }
        else if (e.code === '23514' || e.code === '22001') {
          /* сервер отказал из-за размера: раньше это выдавалось за «нет связи», и страница не уходила никогда */
          if (me.photo && me.photo.length > PHOTO_MAX) { refit(); return; }
          $('meInfo').textContent = 'Сервер не принял страницу: что-то в ней длиннее допустимого. Сократите «О себе» или уберите лишние интересы.'; $('meInfo').classList.add('warn');
        }
        else {
          var net = /fetch|network|load failed|timeout/i.test(String(e && e.message));
          $('meInfo').textContent = net ? 'Нет связи с сервером. Страница сохранена на устройстве, повторю отправку сам.' : 'Страница пока не сохранилась на сервере, повторю сам. Причина: ' + String((e && (e.code || e.message)) || 'неизвестна').slice(0, 80) + '.';
          $('meInfo').classList.add('warn');
          window.clearTimeout(retryTimer); retryTimer = window.setTimeout(function () { if (!handleOk && me.handle) { checkHandle(); } else { push(); } }, 15000);
        }
      });
    }, 1000);
  }
  var retryTimer = null;
  /* Страница возвращается с сервера: после входа, на новом устройстве, после очистки данных.
     Если на устройстве есть правки, которые ещё не ушли на сервер, они важнее — их не затираем, а отправляем. */
  var pulled = false, touched = false;
  function blank() { return !me.name && !me.handle && !me.photo && !me.about && !me.city; }
  function pull() {
    if (!ONLINE || pulled) { return Promise.resolve(false); }
    pulled = true;
    return Promise.all([SRV.myCard(), SRV.pageOwn().catch(function () { return {}; })]).then(function (r) {
      var row = r[0], own = r[1] || {};
      if (!row) { if (!blank()) { push(); } return false; }
      /* прежняя версия помнила страницу короче: такую отметку тоже считаем «всё отправлено» */
      var old = JSON.stringify([me.handle, me.name, me.about, me.city, me.photo, me.tags]);
      var dirty = (!!me.name || !!me.handle || !!me.photo) && (touched || (me.synced !== card() && me.synced !== old));
      if (dirty) { push(); return false; }
      me.handle = row.handle || ''; me.h0 = me.handle; me.name = row.name || ''; me.about = row.about || ''; me.city = row.city || ''; me.photo = row.photo || '';
      me.tags = Array.isArray(own.tags) ? own.tags : (row.tags || []);
      if (own.nets && typeof own.nets === 'object') { me.nets = own.nets; }
      if (Array.isArray(own.pins)) { me.pins = own.pins; }
      if (own.vis && typeof own.vis === 'object') { me.vis = { tags: own.vis.tags !== false, nets: own.vis.nets !== false, pins: own.vis.pins !== false }; }
      handleOk = true;
      var ids = Array.isArray(own.saved) ? own.saved.slice(0, 30) : [], need = ids.filter(function (id) { return !isSaved(id); });
      var after = function () { me.synced = card(); save(true); redraw(); return true; };
      if (!need.length || savedIds().length) { return after(); }
      /* закреплённые люди: на сервере хранятся только их номера, карточки берём свежие */
      return Promise.all(need.map(function (id) { return SRV.person(id).catch(function () { return null; }); })).then(function (list) {
        var keep = list.filter(Boolean).map(function (x) { return { id: x.id, handle: x.handle, name: x.name, photo: x.photo || '' }; });
        try { window.localStorage.setItem('me.saved', JSON.stringify(keep)); } catch (e) { /* нет места */ }
        return after();
      });
    }).catch(function () { pulled = false; return false; });
  }
  function redraw() {
    fill(); drawPhoto();
    if (!page.hidden) { draw(); }
    if (!view.hidden && shown && !shown.remote && !shown.demo) { drawView(me); }
  }
  /* Тяжёлое фото, сохранённое прежней версией, пережимаем и отправляем страницу заново. */
  function refit() {
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'), q = [0.6, 0.45, 0.3], out = '', i; c.width = c.height = 240;
      c.getContext('2d').drawImage(img, 0, 0, 240, 240);
      for (i = 0; i < q.length; i += 1) { out = c.toDataURL('image/jpeg', q[i]); if (out.length <= PHOTO_MAX) { break; } }
      me.photo = out.length <= PHOTO_MAX ? out : ''; save(); if (typeof drawPhoto === 'function') { drawPhoto(); }
    };
    img.onerror = function () { me.photo = ''; save(); };
    img.src = me.photo;
  }
  function handleNote(text, kind) { var n = $('meHandleNote'); n.textContent = text; n.classList.toggle('warn', kind === 'bad'); n.classList.toggle('good', kind === 'ok'); }
  var heldName = '';
  function checkHandle() {
    var h = me.handle;
    window.clearTimeout(handleTimer); handleOk = false;
    if (!h) { handleNote('По этому имени вас находят и пишут вам. Латинские буквы, цифры и знак _.'); return; }
    if (!/^[a-z]/.test(h)) { handleNote('Имя начинается с латинской буквы.', 'bad'); return; }
    if (h.length < 4) { handleNote('Нужно не меньше четырёх знаков.', 'bad'); return; }
    if (!ONLINE) { handleOk = true; handleNote('В режиме показа имя не проверяется.'); return; }
    handleNote('Проверяю…');
    handleTimer = window.setTimeout(function () {
      (SRV.handleInfo ? SRV.handleInfo(h).then(function (i) { if (i.state === 'held') { heldName = h; } return i.state === 'free' || i.state === 'mine'; }, function (e) { if (e && e.noFn) { return SRV.handleFree(h); } throw e; }) : SRV.handleFree(h)).then(function (free) {
        if (me.handle !== h) { return; }
        if (!free && heldName === h && !autoHandle) { handleOk = false; handleNote('Это имя недавно освободилось и пока никому не выдаётся. Выберите другое.', 'bad'); return; }
        if (!free && autoHandle) { me.handle = ''; suggest(); return; }
        handleOk = free; handleNote(free ? 'Свободно. Вас можно будет найти как @' + h + '.' : 'Это имя уже занято. Попробуйте другое.', free ? 'ok' : 'bad');
        if (free) { push(); }
      }).catch(function () { if (me.handle === h) { handleNote('Нет связи: имя проверится, когда связь появится.', 'bad'); } });
    }, 500);
  }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  function note(id, text, bad) { var n = $(id); n.textContent = text; n.classList.toggle('warn', !!bad); }

  /* Разбор ссылки на публикацию. Возвращает { net, key, url, frame } или null. */
  function readPost(v) {
    v = String(v || '').trim();
    var m = /(?:t\.me|telegram\.me)\/(?:s\/)?([A-Za-z][A-Za-z0-9_]{3,31})\/(\d{1,9})/i.exec(v);
    if (m) { return { net: 'tg', key: m[1] + '/' + m[2], url: 'https://t.me/' + m[1] + '/' + m[2], who: '@' + m[1] }; }
    m = /instagram\.com\/(?:[A-Za-z0-9._]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})/i.exec(v);
    if (m) { var kind = m[1].toLowerCase() === 'p' ? 'p' : (m[1].toLowerCase() === 'tv' ? 'tv' : 'reel'); return { net: 'ig', key: kind + '/' + m[2], url: 'https://www.instagram.com/' + kind + '/' + m[2] + '/', who: kind === 'p' ? 'публикация' : 'видео' }; }
    m = /tiktok\.com\/@([A-Za-z0-9._]{2,24})\/video\/(\d{8,25})/i.exec(v);
    if (m) { return { net: 'tt', key: m[2], url: 'https://www.tiktok.com/@' + m[1] + '/video/' + m[2], who: '@' + m[1] }; }
    return null;
  }
  /* Встраивание официальными средствами каждой сети. Ключи прошли проверку в readPost, поэтому в адрес попадают только буквы, цифры, _ и -. */
  function embed(pin, box) {
    box.textContent = '';
    if (pin.net === 'tg') {
      var s = document.createElement('script'); s.async = true; s.src = 'https://telegram.org/js/telegram-widget.js?22';
      s.setAttribute('data-telegram-post', pin.key); s.setAttribute('data-width', '100%'); s.setAttribute('data-dark', '1');
      box.appendChild(s); return;
    }
    var f = document.createElement('iframe');
    f.loading = 'lazy'; f.referrerPolicy = 'no-referrer'; f.setAttribute('allowfullscreen', ''); f.title = 'Публикация из ' + NAME[pin.net];
    if (pin.net === 'ig') { f.src = 'https://www.instagram.com/' + pin.key + '/embed/'; f.className = 'frame ig'; }
    else { f.src = 'https://www.tiktok.com/player/v1/' + pin.key + '?description=1&rel=0'; f.className = 'frame tt'; f.allow = 'fullscreen; encrypted-media'; }
    box.appendChild(f);
  }

  function fill() {
    var done = [!!me.photo, !!me.name, !!me.handle, !!me.about, !!me.city, me.tags.length > 0].filter(Boolean).length;
    var pct = Math.round(done / 6 * 100);
    $('meRing').style.setProperty('--p', pct);
    $('meFill').textContent = pct >= 100 ? 'Страница заполнена' : 'Заполнено на ' + pct + '%' + (window.APP_WEBSET && window.APP_WEBSET.on() ? '. Добавьте: ' + [[me.photo, 'фото'], [me.name, 'имя'], [me.handle, 'имя для поиска'], [me.about, 'пару слов о себе'], [me.city, 'город'], [me.tags.length, 'интересы']].filter(function (x) { return !x[0]; }).map(function (x) { return x[1]; }).slice(0, 2).join(', ') : '');
    $('meSub').textContent = me.name ? 'Сохраняется само' : 'Начните с имени и фото';
  }
  function drawPhoto() {
    [['mePic', me.name], ['meBtnPic', me.name]].forEach(function (x) {
      var n = $(x[0]); n.textContent = '';
      if (me.photo) { var i = el('img'); i.src = me.photo; i.alt = ''; n.appendChild(i); }
      else { n.textContent = (me.name || 'Я').trim().charAt(0).toUpperCase() || 'Я'; }
    });
  }
  function drawTags() {
    var box = $('meTags'); box.textContent = '';
    TAGS.forEach(function (t) {
      var on = me.tags.indexOf(t) >= 0, b = el('button', on ? 'on' : '', t); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.addEventListener('click', function () {
        if (on) { me.tags = me.tags.filter(function (x) { return x !== t; }); }
        else if (me.tags.length >= 8) { return; }
        else { me.tags.push(t); }
        save(); drawTags(); fill();
      });
      box.appendChild(b);
    });
  }
  var editing = '';
  function drawNets() {
    var box = $('meNets'); box.textContent = '';
    NETS.forEach(function (n) {
      var has = me.nets[n.id], card = el('div', 'me-net' + (has ? ' on' : '') + (editing === n.id ? ' edit' : ''));
      var main = el('button', 'me-net-main'); main.type = 'button';
      main.appendChild(el('strong', '', n.name)); main.appendChild(el('span', '', has ? '@' + has : 'Добавить'));
      main.addEventListener('click', function () { editing = editing === n.id ? '' : n.id; drawNets(); if (editing) { $('meNetInput').focus(); } });
      card.appendChild(main);
      if (has) { var a = el('a', 'me-open', 'Открыть'); a.href = n.url(has); a.target = '_blank'; a.rel = 'noopener noreferrer'; card.appendChild(a); }
      box.appendChild(card);
    });
    var form = $('meNetForm'), net = NETS.filter(function (n) { return n.id === editing; })[0];
    form.hidden = !net;
    if (net) { $('meNetInput').placeholder = net.hint; $('meNetInput').setAttribute('aria-label', net.name + ': ' + net.hint); $('meNetInput').value = me.nets[net.id] || ''; }
    note('meNetNote', net ? (me.nets[net.id] ? 'Чтобы убрать сеть, сотрите имя и нажмите «Готово».' : 'Имя видно всем, кто откроет вашу страницу.') : 'Одна страница вместо трёх ссылок: люди видят, где вас найти.');
  }
  function saveNet() {
    var net = NETS.filter(function (n) { return n.id === editing; })[0]; if (!net) { return; }
    var v = $('meNetInput').value.trim();
    if (!v) { delete me.nets[net.id]; }
    else { var name = net.read(v); if (!name) { note('meNetNote', 'Не похоже на имя в ' + net.name + '. Пример: ' + net.hint.split(': ')[1], true); return; } me.nets[net.id] = name; }
    editing = ''; save(); drawNets(); fill();
  }
  function drawPins(box, list, canEdit) {
    if (!box) { box = $('mePins'); list = me.pins; canEdit = true; }
    box.textContent = '';
    list.forEach(function (pin, i) {
      var card = el('article', 'me-pin'), top = el('div', 'me-pin-top');
      top.appendChild(el('strong', '', NAME[pin.net])); top.appendChild(el('span', '', pin.who || ''));
      if (canEdit) {
        var del = el('button', 'me-pin-del', '×'); del.type = 'button'; del.setAttribute('aria-label', 'Убрать публикацию');
        del.addEventListener('click', function () { me.pins.splice(i, 1); save(); drawPins(); fill(); });
        top.appendChild(del);
      }
      card.appendChild(top);
      var view = el('div', 'me-pin-view');
      var show = el('button', 'me-pin-show', 'Показать'); show.type = 'button';
      show.addEventListener('click', function () { embed(pin, view); });
      view.appendChild(show);
      var a = el('a', 'me-open', 'Открыть в ' + NAME[pin.net]); a.href = pin.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      card.appendChild(view); card.appendChild(a);
      box.appendChild(card);
    });
  }
  function savePin() {
    var pin = readPost($('mePinInput').value);
    if (!pin) { note('mePinNote', 'Нужна ссылка на саму публикацию. Откройте её в Telegram, Instagram или TikTok, нажмите «Поделиться» и «Копировать ссылку».', true); return; }
    if (me.pins.length >= 6) { note('mePinNote', 'В витрине уже шесть публикаций. Уберите одну, чтобы добавить новую.', true); return; }
    if (me.pins.some(function (p) { return p.net === pin.net && p.key === pin.key; })) { note('mePinNote', 'Эта публикация уже в витрине.', true); return; }
    me.pins.unshift(pin); $('mePinInput').value = '';
    note('mePinNote', 'Закреплено. Показывается по нажатию: так чужие сервисы не следят за теми, кто просто открыл вашу страницу.');
    save(); drawPins(); fill();
  }
  function drawVis() {
    Array.prototype.forEach.call(page.querySelectorAll('[data-vis]'), function (b) { b.setAttribute('aria-checked', me.vis[b.getAttribute('data-vis')] ? 'true' : 'false'); });
  }
  function draw() {
    if ($('meHAsk')) { $('meHAsk').hidden = true; } if (typeof draft !== 'undefined') { draft = ''; }
    $('meName').value = me.name; $('meAbout').value = me.about; $('meCity').value = me.city; $('meHandle').value = me.handle;
    if (me.photo && me.photo.length > PHOTO_MAX) { refit(); }
    if (me.handle && me.synced) { handleOk = true; handleNote('Вас можно найти как @' + me.handle + '.', 'ok'); } else if (me.handle) { checkHandle(); }
    drawPhoto(); drawTags(); drawNets(); drawPins(); drawVis(); fill();
    if (window.APP_BDAY) { window.APP_BDAY.load(); }
  }

  var PHOTO_MAX = 60000;
  /* Фото уменьшается до 320 точек: этого хватает для круга и не занимает память. */
  function shrink(file, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var side = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 320;
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320);
      URL.revokeObjectURL(url);
      /* сервер принимает фото до 70 000 знаков: подробный снимок сжимаем сильнее, пока не поместится */
      var q = [0.82, 0.7, 0.6, 0.5, 0.4, 0.3], out = '', i;
      for (i = 0; i < q.length; i += 1) { out = c.toDataURL('image/jpeg', q[i]); if (out.length <= PHOTO_MAX) { break; } }
      if (out.length > PHOTO_MAX) { var s = document.createElement('canvas'); s.width = s.height = 200; s.getContext('2d').drawImage(c, 0, 0, 200, 200); out = s.toDataURL('image/jpeg', 0.6); }
      done(out.length <= PHOTO_MAX ? out : '');
    };
    img.onerror = function () { URL.revokeObjectURL(url); done(''); };
    img.src = url;
  }

  $('meAva').addEventListener('click', function () { $('meFile').click(); });
  $('meFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = '';
    if (!f) { return; }
    shrink(f, function (data) { if (!data) { note('meInfo', 'Это фото не открылось. Попробуйте другое.', true); return; } me.photo = data; if (save()) { drawPhoto(); fill(); } });
  });
  [['meName', 'name'], ['meAbout', 'about'], ['meCity', 'city']].forEach(function (x) {
    $(x[0]).addEventListener('input', function () { me[x[1]] = this.value.replace(/\s+/g, ' ').replace(/^\s/, '').slice(0, this.maxLength); save(); fill(); if (x[1] === 'name') { drawPhoto(); suggest(); } });
  });
  /* Без @имени страница не сохраняется на сервере. Поэтому, пока человек не ввёл своё, подставляем имя сами:
     из его имени латиницей и трёх цифр. Его можно поменять в любой момент. */
  var LAT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', ä: 'a', ö: 'o', ü: 'u', ý: 'y', ž: 'zh', ş: 'sh', ç: 'ch', ň: 'n' };
  var autoHandle = false, autoTimer = null;
  function suggest() {
    if (!ONLINE || (me.handle && !autoHandle) || me.synced) { return; }
    window.clearTimeout(autoTimer);
    autoTimer = window.setTimeout(function () {
      if ((me.handle && !autoHandle) || me.name.trim().length < 2) { return; }
      var base = me.name.trim().toLowerCase().split('').map(function (c) { return LAT[c] !== undefined ? LAT[c] : c; }).join('').replace(/[^a-z0-9]+/g, '_').replace(/^[^a-z]+/, '').replace(/_+$/, '').slice(0, 14);
      if (base.length < 2) { base = 'user'; }
      me.handle = base + '_' + String(100 + Math.floor(Math.random() * 900)); autoHandle = true;
      $('meHandle').value = me.handle; save(true); checkHandle();
    }, 900);
  }
  $('meHandle').addEventListener('input', function () {
    autoHandle = false;
    var v = this.value.toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9_]/g, '').slice(0, 20);
    if (v !== this.value) { this.value = v; }
    /* У страницы уже есть имя на сервере: новое не применяем молча. Спрашиваем сервер, можно ли менять,
       и просим подтвердить: смена разрешена раз в 180 дней. Остальные поля в это время сохраняются как обычно. */
    if (ONLINE && me.h0 && SRV.handleInfo) { draftHandle(v); return; }
    me.handle = v; save(true); checkHandle();
  });
  var draft = '', draftTimer = null;
  function hideAsk() { $('meHAsk').hidden = true; draft = ''; }
  function draftHandle(v) {
    window.clearTimeout(draftTimer); window.clearTimeout(handleTimer); $('meHAsk').hidden = true; draft = v;
    if (v === me.h0) { me.handle = v; handleOk = true; draft = ''; handleNote('Вас можно найти как @' + v + '.', 'ok'); return; }
    if (!/^[a-z]/.test(v)) { handleNote(v ? 'Имя начинается с латинской буквы.' : 'Имя для поиска не может быть пустым. Сейчас оно @' + me.h0 + '.', 'bad'); return; }
    if (v.length < 4) { handleNote('Нужно не меньше четырёх знаков.', 'bad'); return; }
    handleNote('Проверяю…');
    draftTimer = window.setTimeout(function () {
      SRV.handleInfo(v).then(function (i) {
        if (draft !== v) { return; }
        if (i.grace) { draft = ''; me.handle = v; save(true); checkHandle(); return; }                 // первые сутки: человек ещё выбирает
        if (!i.can) { handleNote('Имя для поиска можно менять раз в 180 дней. Следующая смена — после ' + (i.next || 'этого срока') + '. Сейчас оно @' + me.h0 + '.', 'bad'); return; }
        if (i.state === 'taken') { handleNote('Это имя уже занято. Попробуйте другое.', 'bad'); return; }
        if (i.state === 'held') { handleNote('Это имя недавно освободилось и пока никому не выдаётся. Выберите другое.', 'bad'); return; }
        handleNote('Имя @' + v + ' свободно.', 'ok');
        $('meHAskText').textContent = 'Сменить @' + me.h0 + ' на @' + v + '? Менять имя можно раз в 180 дней. Прежнее имя 90 дней никому не достанется. Ссылки-приглашения со старым именем перестанут работать. Публикации, объявления, чаты и подписчики останутся с вами.';
        $('meHAsk').hidden = false;
      }).catch(function (e) {
        if (draft !== v) { return; }
        if (e && e.noFn) { draft = ''; me.handle = v; save(true); checkHandle(); return; }               // база ещё без файла 44: как раньше
        handleNote('Нет связи: имя проверится, когда связь появится.', 'bad');
      });
    }, 500);
  }
  $('meHYes').addEventListener('click', function () { var v = draft; if (!v) { hideAsk(); return; } hideAsk(); me.handle = v; handleOk = true; handleNote('Меняю имя…'); save(); });
  $('meHNo').addEventListener('click', function () { hideAsk(); $('meHandle').value = me.h0; me.handle = me.h0; handleOk = true; handleNote('Имя осталось прежним: @' + me.h0 + '.', 'ok'); });
  $('meAbout').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); this.blur(); } });
  $('meNetSave').addEventListener('click', saveNet);
  $('meNetInput').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); saveNet(); } });
  $('mePinSave').addEventListener('click', savePin);
  $('mePinInput').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); savePin(); } });
  Array.prototype.forEach.call(page.querySelectorAll('[data-vis]'), function (b) {
    b.addEventListener('click', function () { var k = b.getAttribute('data-vis'); me.vis[k] = !me.vis[k]; save(); drawVis(); });
  });

  /* ---------- страница, как её видят другие ---------- */
  /* Пример чужой страницы: показывает, как выглядит заполненный профиль. Картинок нет, только цветные плитки. */
  var DEMO = { demo: true, name: 'Айлар Мередова', city: 'Ашхабад', online: true, about: 'Фотограф. Снимаю людей, горы и дороги. Люблю утренний свет и крепкий кофе.',
    tags: ['Фото', 'Путешествия', 'Природа', 'Музыка'], nets: { tg: 'aylar_photo', ig: 'aylar.photo' }, pins: [],
    stats: [48, 1260, 312],
    albums: [['Горы', 'a1', false], ['Портреты', 'a2', false], ['Дороги', 'a3', false], ['Семья', 'a4', true], ['Свадьбы', 'a5', false]],
    posts: ['t1', 't2 v', 't3', 't4', 't5', 't6 v', 't7', 't8', 't9'] };
  var shown = null, tab = 'posts';
  function num(n) { return n >= 10000 ? Math.round(n / 1000) + ' тыс.' : (n >= 1000 ? (Math.round(n / 100) / 10).toString().replace('.', ',') + ' тыс.' : String(n)); }
  function btn(text, cls, fn) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function soon(text) { return function () { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(text); } }; }
  /* Счётчики и отношения с человеком: публикации, подписчики, подписки, друзья. Для чужой страницы — «Подписаться» и «В друзья». */
  var social = null;
  function drawStats(p, own) {
    var st = $('pfStats'), d = social, demo = p.stats || [0, 0, 0]; st.textContent = '';
    [['Публикации', d ? d.posts : demo[0], 'posts'], ['Подписчики', d ? d.followers : demo[1], 'followers'], ['Подписки', d ? d.following : demo[2], 'following'], ['Друзья', d ? d.friends : (p.demo ? 27 : 0), 'friends']].forEach(function (x) {
      /* все четыре счётчика открывают страницу списков: и у себя, и у другого человека */
      var live = !!d && !p.demo && (own || p.remote) && !!window.APP_PEOPLE, c = el(live ? 'button' : 'div', 'pf-stat'), locked = live && !own && (d.hide || []).indexOf(x[2]) >= 0;
      if (live) {
        c.type = 'button'; c.id = 'pfStat-' + x[2]; if (x[2] === 'friends') { c.setAttribute('data-friends', '1'); }
        c.addEventListener('click', function () { window.APP_PEOPLE.open(own ? { name: p.name, handle: p.handle } : p, own, x[2], d, function () { loadSocial(p, own); }); });
      }
      c.appendChild(el('strong', '', num(x[1] || 0))); c.appendChild(el('span', '', x[0] + (locked ? ' 🔒' : '')));
      if (x[2] === 'friends' && own && d && d.asks > 0) { c.appendChild(el('i', 'pf-ask', String(d.asks))); c.setAttribute('aria-label', 'Друзья. Новых заявок: ' + d.asks); }
      st.appendChild(c);
    });
  }
  function drawSocial(p, own) {
    var row = $('pfSocial'); if (!row) { row = el('div', 'pf-social'); row.id = 'pfSocial'; $('pfStats').parentNode.insertBefore(row, $('pfStats').nextSibling); }
    row.textContent = ''; row.hidden = own || !p.remote || !social; if (row.hidden) { return; }
    var d = social;
    var f = btn(d.i_follow ? 'Вы подписаны' : 'Подписаться', 'pf-sbtn' + (d.i_follow ? ' on' : ' prime'), function () {
      f.disabled = true;
      SRV.follow('person', p.id, !d.i_follow).then(function (n) { d.i_follow = !d.i_follow; if (typeof n === 'number') { d.followers = n; } drawStats(p, own); drawSocial(p, own); soon(d.i_follow ? 'Вы подписались: публикации этого человека появятся в вашей ленте.' : 'Подписка отменена.')(); })
        .catch(function (e) { f.disabled = false; soon((e && e.message) || 'Не получилось.')(); });
    }); f.id = 'pfFollow'; row.appendChild(f);
    var label = { '': 'В друзья', out: 'Заявка отправлена', 'in': 'Принять в друзья', ok: 'Друзья ✓' }[d.friend || ''];
    var fr = btn(label, 'pf-sbtn' + (d.friend === 'ok' || d.friend === 'out' ? ' on' : (d.friend === 'in' ? ' gold' : '')), function () {
      if ((d.friend === 'ok' || d.friend === 'out') && fr.getAttribute('data-sure') !== '1') { fr.setAttribute('data-sure', '1'); fr.textContent = d.friend === 'ok' ? 'Убрать из друзей?' : 'Отозвать заявку?'; window.setTimeout(function () { if (fr.getAttribute('data-sure')) { drawSocial(p, own); } }, 4000); return; }
      fr.disabled = true;
      (d.friend === 'ok' || d.friend === 'out' ? SRV.friendRemove(p.id).then(function () { return ''; }) : SRV.friendAsk(p.id))
        .then(function (state) { soon(state === 'ok' ? 'Теперь вы друзья.' : (state === 'out' ? 'Заявка отправлена. Человек увидит её на своей странице.' : 'Готово.'))(); loadSocial(p, own); })
        .catch(function (e) { fr.disabled = false; soon(e && e.noFn ? 'Друзья включатся после обновления базы: файл 36.' : ((e && e.message) || 'Не получилось.'))(); });
    }); fr.id = 'pfFriend'; row.appendChild(fr);
  }
  function loadSocial(p, own) {
    if (p.demo || !ONLINE || (!own && !p.remote)) { return; }
    SRV.personStats(own ? null : p.id).then(function (d) { if (shown !== p || !d) { return; } social = d; drawStats(p, own); drawSocial(p, own); }).catch(function () { /* без счётчиков страница тоже работает */ });
  }
  function drawView(p) {
    shown = p;
    var own = !p.demo && !p.remote, pic = $('pfPic');
    if (p.remote) { p.online = p.seen_at && (Date.now() - new Date(p.seen_at).getTime()) < 180000; }
    $('pfDemo').hidden = !p.demo; $('pfOn').hidden = !p.online;
    $('pfBiz').hidden = !own; $('pfBiz').setAttribute('data-own', own ? '1' : ''); (function () { var ib = document.getElementById('pfInvBox'); if (ib && !own) { ib.hidden = true; } }()); $('pfBizBtn').hidden = true; if (own && window.APP_BIZ) { window.APP_BIZ.strip(); }
    pic.textContent = '';
    if (p.photo) { var im = el('img'); im.src = p.photo; im.alt = ''; pic.appendChild(im); } else { pic.textContent = (p.name || 'Я').trim().charAt(0).toUpperCase(); }
    pic.className = 'pf-pic' + (p.demo ? ' demo' : '');
    $('pfName').textContent = p.name || 'Ваше имя';
    if (window.APP_RATING) { window.APP_RATING.place($('pfName').parentNode, 'pf', 'man', (p.remote || own) && p.id ? p.id : '', $('pfName')); }   // рейтинг продавца по выполненным заказам
    $('pfName').classList.toggle('bd-name', !!(p && p.id && window.APP_BDAY && window.APP_BDAY.is(p.id)));
    $('pfName').classList.toggle('blank', !p.name);
    $('pfSub').textContent = [p.handle ? '@' + p.handle : '', p.city, p.online ? 'в сети' : ''].filter(Boolean).join(' · ');
    $('pfSub').hidden = !$('pfSub').textContent;
    if (window.APP_NUM) { if (p.demo) { window.APP_NUM.place($('pfSub').parentNode, false); } else { window.APP_NUM.place($('pfSub').parentNode, p.remote ? p.id : '', $('pfSub'), p.remote ? { person: p } : { own: true, person: p }); } }   // номер в приложении
    $('pfAbout').textContent = p.about || (own ? 'Расскажите о себе в двух словах: так вас легче запомнить.' : '');
    $('pfAbout').classList.toggle('blank', !p.about);
    /* своя пустая графа «о себе» — не подсказка, а кнопка: одно нажатие открывает поле */
    var ab = $('pfAbout'), addAb = own && !p.about && !p.demo; ab.classList.toggle('add', addAb); if (addAb) { ab.textContent = '+ Добавить о себе'; ab.setAttribute('role', 'button'); ab.tabIndex = 0; ab.title = 'Два слова о себе: так вас легче запомнить'; } else { ab.removeAttribute('role'); ab.removeAttribute('tabindex'); ab.removeAttribute('title'); }
    if (!ab._on) { ab._on = true; var goAb = function () { if (!ab.classList.contains('add')) { return; } var e = $('pfEdit'); if (e) { e.click(); } window.setTimeout(function () { var f = $('meAbout'); if (f && f.offsetParent !== null) { f.focus(); } }, 350); }; ab.addEventListener('click', goAb); ab.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); goAb(); } }); }
    drawStats(p, own);
    $('pfAlbumBtn').onclick = function () { if (p.demo) { soon('Это пример страницы. На своей странице здесь будут ваши альбомы.')(); return; } if (window.APP_ALBUMS) { window.APP_ALBUMS.open(p, own); } };
    var act = $('pfActions'); act.textContent = '';
    /* под именем кнопок нет: изменить страницу — карандаш у имени или «Настройки» → «Мой профиль» */
    act.hidden = true;
    drawRail(p, own);
    social = null; drawSocial(p, own); loadSocial(p, own);
    /* своя страница: вверху слева «Пригласить» (это же и «Поделиться»), справа «Выйти»; карандаш у имени. Крестика нет: выйти можно взмахом или через сферу. */
    $('meClose').hidden = own; $('pfEdit').hidden = !own || !!p.demo; $('pfInvite').hidden = !own || !!p.demo; $('pfSettings').hidden = !own || !!p.demo;
    var al = $('pfAlbums'); al.textContent = ''; al.hidden = !p.demo;
    (p.albums || []).forEach(function (a) {
      var b = btn('', 'pf-album', soon('Это пример страницы. Свои альбомы откройте кнопкой «Альбомы».'));
      var r = el('span', 'pf-album-pic ' + a[1]); if (a[2]) { r.appendChild(el('span', 'pf-lock', '')); }
      b.appendChild(r); b.appendChild(el('span', 'pf-album-name', a[0])); b.setAttribute('aria-label', 'Альбом ' + a[0] + (a[2] ? ', только для своих' : ''));
      al.appendChild(b);
    });
    if (false) { var add = btn('', 'pf-album add', soon('')); add.appendChild(el('span', 'pf-album-pic', '+')); add.appendChild(el('span', 'pf-album-name', 'Альбом')); al.appendChild(add); }
    var tg = $('pfTags'); tg.textContent = '';
    /* Созвездие интересов: общие с вами стоят первыми и светятся. */
    var mineTags = own ? [] : (me.tags || []).map(function (t) { return String(t).toLowerCase(); });
    var same = (p.tags || []).filter(function (t) { return mineTags.indexOf(String(t).toLowerCase()) >= 0; });
    if (same.length) { tg.appendChild(el('span', 'pf-same-n', 'Общих интересов: ' + same.length)); }
    same.concat((p.tags || []).filter(function (t) { return same.indexOf(t) < 0; })).forEach(function (t, i) {
      var c = el('span', 'pf-chip' + (same.indexOf(t) >= 0 ? ' same' : ''), t); c.style.animationDelay = (i * 0.09) + 's'; tg.appendChild(c);
    });
    tg.hidden = !(p.tags && p.tags.length);
    var nt = $('pfNets'); nt.textContent = '';
    NETS.forEach(function (n) { var has = p.nets && p.nets[n.id]; if (!has) { return; } var a = el('a', 'pf-net'); a.href = n.url(has); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.appendChild(el('strong', '', n.name)); a.appendChild(el('span', '', '@' + has)); nt.appendChild(a); });
    nt.hidden = !nt.childNodes.length;
    drawTab();
  }
  /* ---------- быстрые кнопки ---------- */
  var ICON = { orders: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"></path><path d="M9 8h6M9 12h6"></path>', wallet: '<path d="M4 7.5A2.5 2.5 0 016.5 5H18v3"/><path d="M4 7.5V17a2 2 0 002 2h13a1 1 0 001-1V9a1 1 0 00-1-1H6.5A2.5 2.5 0 014 5.5"/><circle cx="16" cy="13.5" r="1.2"/>', coupons: '<path d="M4 7h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4z"></path><path d="M10 7v10" stroke-dasharray="2 2"></path>', redeem: '<path d="M5 12l4 4 10-10"></path>', deals: '<path d="M8 6h11M8 12h11M8 18h7"></path><path d="M4 6h.01M4 12h.01M4 18h.01"></path>',
    write: '<path d="M4 5.5h16v10.5H9.5L5 20v-4H4z"/>',
    call: '<path d="M6.6 3.5h3l1.5 4.2-2.2 1.5a11 11 0 005.9 5.9l1.5-2.2 4.2 1.5v3a2 2 0 01-2.2 2A17 17 0 014.6 5.7a2 2 0 012-2.2z"/>',
    video: '<rect x="3" y="6.5" width="12.5" height="11" rx="2.5"/><path d="M15.5 10.5l5-3v9l-5-3z"/>',
    save: '<path d="M7 4h10v16l-5-4-5 4z"/>',
    share: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6h14v-6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
    flag: '<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>',
    invite: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M18 8v6M15 11h6"/>',
    login: '<rect x="7" y="3" width="10" height="18" rx="2.4"/><path d="M11 17.5h2"/>'
  };
  function hand() { try { return window.localStorage.getItem('app.hand') === 'left' ? 'left' : 'right'; } catch (e) { return 'right'; } }
  function applyHand() { document.documentElement.setAttribute('data-hand', hand()); if ($('meHand')) { $('meHand').setAttribute('aria-checked', hand() === 'left' ? 'true' : 'false'); } }
  function saved() { try { return JSON.parse(window.localStorage.getItem('me.saved') || '[]') || []; } catch (e) { return []; } }
  function isSaved(id) { return saved().some(function (x) { return x.id === id; }); }
  function toggleSaved(p) {
    var list = saved(), had = isSaved(p.id);
    list = had ? list.filter(function (x) { return x.id !== p.id; }) : [{ id: p.id, handle: p.handle, name: p.name, photo: p.photo || '' }].concat(list).slice(0, 30);
    try { window.localStorage.setItem('me.saved', JSON.stringify(list)); } catch (e) { return had; }
    touched = true; push();
    return !had;
  }
  function rb(act, label, fn, cls) {
    var b = el('button', 'pf-rb' + (cls ? ' ' + cls : '')); b.type = 'button'; b.setAttribute('data-act', act); b.setAttribute('aria-label', label);
    var ic = el('span', 'pf-ric'); ic.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[act] + '</svg>';
    b.appendChild(ic); b.appendChild(el('span', 'pf-rl', label)); b.addEventListener('click', fn);
    return b;
  }
  function share(p) {
    var text = (p.name || 'Я') + ' в приложении ДайФу' + (p.handle ? ': @' + p.handle : ''), url = window.location.origin + window.location.pathname;
    if (navigator.share) { navigator.share({ title: 'DaiFu', text: text, url: url }).catch(function () { /* человек передумал */ }); return; }
    var line = text + ' ' + url;
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(line).then(soon('Ссылка скопирована.'), soon(line)); } else { soon(line)(); }
  }
  /* Порядок сверху вниз: чем ниже кнопка, тем легче до неё достать, поэтому самая частая стоит последней. */
  function drawRail(p, own) {
    var main = $('pfRail'), rare = $('pfRare'), top = $('pfTop'), talk = $('pfTalk'); main.textContent = ''; rare.textContent = ''; top.textContent = ''; talk.textContent = ''; talk.hidden = true;
    /* чужая страница: три стеклянные кнопки-иконки сбоку, на уровне имени и номера, — видеозвонок, звонок, написать.
       Они стоят на месте, а страница проезжает под ними: пока экран движется — полупрозрачные, остановился — яркие, как сфера. */
    $('me').classList.remove('has-side'); main.classList.remove('side'); main.style.top = '';
    var go = function (act, label, fn) { var r = rb(act, label, fn, 'pf-go'); main.appendChild(r); return r; };
    var act = $('pfActions'); act.classList.toggle('row', !!own);
    /* своя страница: кнопки стоят рядом под цифрами, а не плавают поверх альбома и вкладок */
    if (own) { act.hidden = false; act.textContent = ''; main = act; }
    if (own) {
      main.appendChild(rb('wallet', 'Кошелёк', function () { window.APP_FEED.wallet(); }));
      main.appendChild(rb('coupons', 'Мои купоны', function () { window.APP_FEED.coupons(); }));
      if (window.APP_ORDERS) { main.appendChild(rb('orders', 'Мои заказы', function () { window.APP_ORDERS.open('buy'); })); }
      if (window.APP_BIZ && window.APP_BIZ.work(true).length) { main.appendChild(rb('redeem', 'Погасить купон', function () { window.APP_FEED.redeem(); })); }
      var dl = rb('deals', 'Мои запросы', function () { window.APP_DEALS.openList(); }); if (document.getElementById('dockDeals').classList.contains('news')) { dl.classList.add('news'); } main.appendChild(dl);
      return;
    }
    /* редкие действия — вверху слева, в один ряд; под рукой внизу остаются «Написать» и «Позвонить» */
    top.appendChild(rb('share', 'Поделиться', function () { share(p); }));
    var sv = rb('save', isSaved(p.id) ? 'Закреплено' : 'Закрепить', function () {
      if (p.demo) { soon('Это пример страницы: закрепить можно настоящего человека.')(); return; }
      var on = toggleSaved(p); sv.classList.toggle('on', on); sv.querySelector('.pf-rl').textContent = on ? 'Закреплено' : 'Закрепить'; sv.setAttribute('aria-label', on ? 'Закреплено' : 'Закрепить');
      soon(on ? 'Закреплено. Человек появится вверху раздела «Люди».' : 'Убрано из закреплённых.')();
    });
    sv.classList.toggle('on', !p.demo && isSaved(p.id)); top.appendChild(sv);
    var canCall = p.remote && window.APP_CALL && window.APP_CALL.able && window.APP_CALL.able();
    if (canCall) { go('video', 'Видеозвонок', function () { window.APP_CALL.to({ person: p }, true); }); go('call', 'Позвонить', function () { window.APP_CALL.to({ person: p }, false); }); }
    go('write', 'Написать', p.remote ? function () { window.APP_CHAT.openWith(p); } : soon('Это пример страницы. Настоящим людям можно написать: найдите их в разделе «Люди».'));
    main.classList.add('side'); $('me').classList.add('has-side'); placeSide();
    if (p.remote) {
      var fl = rb('flag', 'Жалоба', function () {
        if (fl.getAttribute('data-sure') !== '1') { fl.setAttribute('data-sure', '1'); fl.querySelector('.pf-rl').textContent = 'Отправить?'; window.setTimeout(function () { fl.removeAttribute('data-sure'); fl.querySelector('.pf-rl').textContent = 'Жалоба'; }, 4000); return; }
        fl.removeAttribute('data-sure'); fl.querySelector('.pf-rl').textContent = 'Жалоба';
        SRV.report(p.id, 'other').then(soon('Жалоба отправлена. Мы её рассмотрим.'), soon('Жалоба не отправилась: нет связи с сервером.'));
      });
      rare.appendChild(fl);
    }
  }
  /* боковые кнопки встают чуть ниже земного шара — на уровне имени; ниже блока с цифрами не опускаются */
  function placeSide() {
    var rail = $('pfRail'), page = $('me'); if (!rail.classList.contains('side')) { return; }
    /* страница появляется с короткой анимацией, поэтому место уточняем несколько раз */
    [0, 150, 650].forEach(function (ms) { window.setTimeout(function () {
      if (page.hidden || !rail.classList.contains('side')) { return; }
      var body = $('pfBody'), sc = body.scrollTop || 0, m = page.getBoundingClientRect(), n = $('pfName').getBoundingClientRect(), st = $('pfStats').getBoundingClientRect(), h = rail.offsetHeight || 170;
      var top = n.top - m.top + sc - 6, max = st.top - m.top + sc - h - 8;
      var rr = rail.getBoundingClientRect();
      if (st.height && st.right > rr.left && st.left < rr.right && top > max) { top = max; }   // блок с цифрами доходит до кнопок — встаём выше него
      rail.style.top = Math.max(70, Math.round(top)) + 'px';
    }, ms); });
  }
  window.addEventListener('resize', placeSide);
  (function () {
    var t = 0;
    document.addEventListener('scroll', function (e) {
      var rail = $('pfRail'); if (!rail || !rail.classList.contains('side') || !e.target || e.target.id !== 'pfBody') { return; }
      rail.classList.add('dim'); window.clearTimeout(t); t = window.setTimeout(function () { rail.classList.remove('dim'); }, 700);
    }, { capture: true, passive: true });
  }());
  applyHand();
  $('meHand').addEventListener('click', function () { try { window.localStorage.setItem('app.hand', hand() === 'left' ? 'right' : 'left'); } catch (e) { /* хранилище закрыто */ } applyHand(); });

  /* Публикации человека прямо на его странице: фото, название и цена. Скрытый список чужим не показываем. */
  var wall = { p: null, list: null, d: null, why: '' }, wallSeq = 0;
  function loadWall(p, own) {
    if (p.demo || !ONLINE || (!own && !p.id)) { wall = { p: p, list: [], d: null, why: '' }; return; }
    var my = wallSeq += 1; wall = { p: p, list: null, d: null, why: '' };
    var stats = own ? Promise.resolve(null) : SRV.personStats(p.id).catch(function () { return null; });
    Promise.all([own ? SRV.myId() : p.id, stats]).then(function (r) {
      if (r[1] && (r[1].hide || []).indexOf('posts') >= 0) { return { hidden: true }; }
      return SRV.posts('', r[0]).then(function (d) { return { d: d, list: d ? (d.list || []).filter(function (x) { return x.person === r[0]; }) : [] }; });
    }).then(function (x) { if (my !== wallSeq) { return; } wall.list = x.list || []; wall.d = x.d || null; wall.why = x.hidden ? (p.name || 'Человек') + ' не показывает список своих публикаций.' : ''; if (shown === p && tab === 'posts') { drawTab(); } })
      .catch(function () { if (my !== wallSeq) { return; } wall.list = []; wall.why = 'Публикации не загрузились. Проверьте связь и откройте страницу ещё раз.'; if (shown === p && tab === 'posts') { drawTab(); } });
  }
  function wallTile(x, i) {
    var c = el('button', 'pf-post' + (x.url ? '' : ' txt')); c.type = 'button'; c.style.animationDelay = Math.min(i * 0.03, 0.3) + 's'; c.setAttribute('aria-label', x.title || x.body || 'Публикация');
    if (x.url) { var im = el('img'); im.src = x.url; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; c.appendChild(im); } else { c.appendChild(el('span', 'pf-post-x', x.body || x.title || 'Публикация')); }
    if (x.vurl) { c.appendChild(el('i', 'pf-post-v', '▶')); }
    var pr = window.APP_FEED && window.APP_FEED.price ? window.APP_FEED.price(x) : '';
    if (x.title || pr) { var t = el('span', 'pf-post-t'); if (x.title) { t.appendChild(el('b', '', x.title)); } if (pr) { t.appendChild(el('em', '', pr)); } c.appendChild(t); }
    c.addEventListener('click', function () { window.APP_FEED.view(x, wall.d); });
    return c;
  }
  function drawTab() {
    var p = shown, own = !p.demo && !p.remote, grid = $('pfGrid'), pins = $('pfPins'), empty = $('pfEmpty');
    Array.prototype.forEach.call(view.querySelectorAll('[data-tab]'), function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === tab ? 'true' : 'false'); });
    grid.textContent = ''; pins.textContent = ''; grid.hidden = tab !== 'posts'; pins.hidden = tab !== 'pins'; empty.hidden = true;
    if (tab === 'posts') {
      (p.posts || []).forEach(function (cls, i) { var t = el('div', 'pf-tile ' + cls); t.style.animationDelay = (i * 0.04) + 's'; grid.appendChild(t); });
      if (!p.demo) {
        if (wall.p !== p) { loadWall(p, own); }
        (wall.list || []).forEach(function (x, i) { grid.appendChild(wallTile(x, i)); });
        if (!wall.list) { empty.hidden = false; empty.textContent = 'Загружаю…'; }
        else if (!wall.list.length) { empty.hidden = false; empty.textContent = wall.why || (own ? 'Здесь будут ваши объявления, фото и видео. Подайте первое: это бесплатно.' : 'Публикаций пока нет.'); }
      }
    } else {
      drawPins(pins, p.pins || [], false);
      if (!(p.pins || []).length) { empty.hidden = false; empty.textContent = own ? 'Сюда можно закрепить свои лучшие публикации из Telegram, Instagram и TikTok. Нажмите «Изменить страницу».' : 'В витрине пока пусто.'; }
    }
  }
  Array.prototype.forEach.call(view.querySelectorAll('[data-tab]'), function (b) { b.addEventListener('click', function () { tab = b.getAttribute('data-tab'); drawTab(); }); });

  function hideOthers() {
    if (window.APP_SAM) { window.APP_SAM.stop(); }
    ['assistant', 'deals', 'request', 'flow', 'biz', 'bizView'].forEach(function (id) { var n = $(id); if (n) { n.hidden = true; } });
    if (window.APP_CHAT) { window.APP_CHAT.hide(); }
  }
  /* живая Земля позади фото: включается при первом открытии страницы */
  var globeOn = false;
  function globe() { var g0 = $('pfGlobe'); if (globeOn && g0.querySelector('canvas')) { return; } globeOn = true; var g = g0; if (window.APP_GLOBE) { window.APP_GLOBE.mount(g); } else { g.classList.add('flat'); } }
  function open() { wall.p = null; globe(); hideOthers(); page.hidden = true; tab = 'posts'; drawView(me); view.hidden = false; $('pfBody').scrollTop = 0; space.style.setProperty('--sy', '0px'); }
  function openDemo() { hideOthers(); page.hidden = true; tab = 'posts'; drawView(DEMO); view.hidden = false; $('pfBody').scrollTop = 0; }
  /* окно «Настройки» на ноутбуке: анкета внутри окна, раздел под ней остаётся на месте */
  function labels() {
    if (page.querySelector('.me-lab')) { return; }
    [['meName', 'Имя'], ['meAbout', 'О себе'], ['meCity', 'Город'], ['meHandle', 'Имя для поиска']].forEach(function (x) { var n = $(x[0]), at = n.closest('.me-handle') || n, l = document.createElement('span'); l.className = 'me-lab'; l.textContent = x[1]; at.parentNode.insertBefore(l, at); });
    var p = document.createElement('span'); p.className = 'me-lab me-labp'; p.textContent = 'Сменить фото'; $('meAva').appendChild(p);
  }
  function inline(on) { if (on) { labels(); editing = ''; draw(); page.hidden = false; page.querySelector('.page-body').scrollTop = 0; return; } page.hidden = true; if (!view.hidden && shown && !shown.remote && !shown.demo) { drawView(me); } }
  function openEdit() { if (window.APP_WEBSET && window.APP_WEBSET.on() && window.APP_WEBSET.open('me')) { return; } hideOthers(); editing = ''; draw(); view.hidden = true; page.hidden = false; page.querySelector('.page-body').scrollTop = 0; }
  function close() {
    if (shown && shown.remote) { view.hidden = true; if (window.APP_ROOMS && window.APP_ROOMS.claim && window.APP_ROOMS.claim()) { return; } if (window.APP_FEED && window.APP_FEED.claim()) { return; } if (window.APP_CHAT) { window.APP_CHAT.back(); } return; }
    if (shown && shown.demo && !fromPeople) { drawView(me); $('pfBody').scrollTop = 0; return; }
    fromPeople = false; view.hidden = true; page.hidden = true;
  }
  /* Страница настоящего человека из поиска или чата. */
  function show(person) {
    globe(); hideOthers(); page.hidden = true; var p = { remote: true }; for (var k in person) { p[k] = person[k]; } tab = 'posts'; drawView(p); view.hidden = false; $('pfBody').scrollTop = 0;
    /* сети и витрина, которые человек сам открыл для всех */
    if (ONLINE && p.id && !p.nets && SRV.pagePub) {
      SRV.pagePub(p.id).then(function (x) { if (shown !== p || (!x.nets && !x.pins)) { return; } p.nets = x.nets || {}; p.pins = x.pins || []; drawView(p); });
    }
  }
  var fromPeople = false;
  /* Земля уходит вверх медленнее текста: появляется глубина, как при взгляде из иллюминатора. */
  var space = view.querySelector('.pf-space');
  $('pfBody').addEventListener('scroll', function () { space.style.setProperty('--sy', Math.round(this.scrollTop * 0.55) + 'px'); }, { passive: true });
  $('meBtn').addEventListener('click', open);
  $('meClose').addEventListener('click', close);
  $('pfEdit').addEventListener('click', openEdit);
  $('pfInvite').addEventListener('click', function () { if (window.APP_AUTH) { window.APP_AUTH.invite(); } else { share(me); } });
  $('pfSettings').addEventListener('click', function () { if (window.APP_SETTINGS) { window.APP_SETTINGS.open(); } });
  $('meEditClose').addEventListener('click', open);
  drawPhoto();

  /* Страница, которая не дошла до сервера, уходит сама при следующем открытии приложения, без захода в настройки. */
  /* Сначала спрашиваем сервер: после входа и на новом устройстве страница возвращается оттуда. */
  window.setTimeout(function () {
    pull().then(function (took) { if (!took && ONLINE && me.handle && me.name.trim() && me.synced !== card()) { if (me.photo && me.photo.length > PHOTO_MAX) { refit(); } checkHandle(); } });
  }, 300);
  window.APP_ME = { city: function () { return me.city || ''; }, hide: function () { view.hidden = true; page.hidden = true; fromPeople = false; if (window.APP_ALBUMS) { window.APP_ALBUMS.hide(); } }, open: open, close: close, demo: function (viaPeople) { fromPeople = !!viaPeople; openDemo(); }, edit: openEdit, inline: inline, show: show, ready: ready, saved: saved, readPost: readPost, nets: NETS,
    card: function () { return { handle: me.handle, name: me.name, city: me.city, photo: me.photo }; },
    setCity: function (c) { if (c && me.city !== c) { me.city = c; save(); } } };
})();
