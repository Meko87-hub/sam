/* Альбомы и друзья.
   Альбом: название, кому виден (всем, друзьям, только мне), фото и видео.
   Фото сжимается на телефоне до загрузки, для сетки делается маленькая копия: при просмотре
   сначала грузятся только маленькие, полный размер — когда человек открыл конкретное фото. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER; if (!SRV) { return; }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function why(e, file) { return e && e.noFn ? 'Включится после обновления базы: файл ' + (file || 36) + '.' : ((e && e.message) || 'Не получилось. Проверьте связь.'); }
  function plural(n, a, b, c) { var x = n % 10, y = n % 100; return n + ' ' + (x === 1 && y !== 11 ? a : (x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c)); }
  var page = $('albums'), body = $('alBody'), sheet = $('alSheet'), box = $('alSheetBox'), viewer = $('alView');
  var who = null, own = false, list = [], cur = null, items = [], urls = {}, at = 0, busy = false;
  var TOPICS = ['Семья', 'Путешествия', 'Работа', 'Друзья', 'Дети', 'Отдых', 'Праздники', 'Природа', 'Спорт', 'Еда', 'Хобби', 'Питомцы', 'Учёба', 'Авто', 'Дом'];
  var ACCESS = { all: ['Все', 'Видят все, кто зашёл на вашу страницу'], friends: ['Друзья', 'Видят только ваши друзья'], me: ['Только я', 'Никто, кроме вас'] };
  var LOCK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>';
  var PLAY = '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.500v13l11-6.500z"/></svg>';

  /* ---------- шторка ---------- */
  function sheetOpen(title) { box.textContent = ''; var h = el('div', 'rm-sh-head'); h.appendChild(el('strong', '', title)); var x = el('button', 'rm-sh-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', sheetClose); h.appendChild(x); box.appendChild(h); sheet.hidden = false; return box; }
  function sheetClose() { sheet.hidden = true; box.textContent = ''; }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) { sheetClose(); } });

  /* ---------- список альбомов ---------- */
  function head(title, sub) { $('alTitle').textContent = title; $('alSub').textContent = sub || ''; $('alSub').hidden = !sub; }
  function open(person, mine) {
    who = person || {}; own = !!mine; cur = null; list = []; page.hidden = false; $('alMore').hidden = true;
    head('Альбомы', own ? 'Ваши фото и видео по темам' : (who.name || ''));
    body.className = 'al-body'; body.textContent = ''; body.appendChild(el('p', 'al-note', 'Загружаю…'));
    load();
  }
  function load() {
    var id = own ? null : who.id;
    return SRV.albumsOf(id).then(function (rows) {
      list = rows; if (cur || page.hidden) { return; }
      return SRV.albumUrls(rows.map(function (a) { return a.cover; })).then(function (m) { for (var k in m) { urls[k] = m[k]; } drawList(); }, function () { drawList(); });
    }).catch(function (e) { body.textContent = ''; body.appendChild(el('p', 'al-note', why(e))); });
  }
  function drawList() {
    body.className = 'al-body'; body.textContent = '';
    var grid = el('div', 'al-grid');
    if (own) {
      var add = el('button', 'al-card add'); add.type = 'button'; add.id = 'alNew'; add.appendChild(el('span', 'al-plus', '+')); add.appendChild(el('strong', '', 'Новый альбом'));
      add.addEventListener('click', function () { edit(null); }); grid.appendChild(add);
    }
    list.forEach(function (a, i) {
      var c = el('button', 'al-card'); c.type = 'button'; c.style.animationDelay = (i * 0.050) + 's';
      if (a.cover && urls[a.cover]) { c.style.backgroundImage = 'url("' + urls[a.cover] + '")'; } else { c.classList.add('blank'); c.appendChild(el('span', 'al-letter', a.title.charAt(0).toUpperCase())); }
      if (a.access !== 'all') { var l = el('span', 'al-lock'); l.innerHTML = LOCK; l.appendChild(document.createTextNode(ACCESS[a.access][0])); c.appendChild(l); }
      var t = el('span', 'al-cap'); t.appendChild(el('strong', '', a.title)); t.appendChild(el('small', '', a.items ? plural(a.items, 'файл', 'файла', 'файлов') : 'пусто')); c.appendChild(t);
      c.addEventListener('click', function () { openAlbum(a); }); grid.appendChild(c);
    });
    body.appendChild(grid);
    if (!list.length) { body.appendChild(el('p', 'al-note', own ? 'Соберите фото и видео по темам: семья, путешествия, работа. Для каждого альбома вы решаете, кто его видит.' : 'Открытых альбомов пока нет.')); }
  }
  /* создать или изменить альбом */
  function edit(a) {
    var b = sheetOpen(a ? 'Изменить альбом' : 'Новый альбом'), acc = a ? a.access : 'all';
    var name = el('input', 'rm-find'); name.type = 'text'; name.id = 'alName'; name.maxLength = 40; name.placeholder = 'Название альбома'; name.value = a ? a.title : ''; name.setAttribute('aria-label', 'Название альбома'); b.appendChild(name);
    b.appendChild(el('p', 'rm-meta', 'Или выберите готовую тему:'));
    var chips = el('div', 'al-chips');
    TOPICS.forEach(function (t) { var c = el('button', 'al-chip', t); c.type = 'button'; c.addEventListener('click', function () { name.value = t; Array.prototype.forEach.call(chips.children, function (x) { x.classList.toggle('on', x === c); }); }); chips.appendChild(c); });
    b.appendChild(chips);
    b.appendChild(el('p', 'rm-cap', 'Кто видит альбом'));
    var g = el('div', 'rm-grp');
    Object.keys(ACCESS).forEach(function (k) {
      var r = el('button', 'rm-line al-acc'); r.type = 'button'; r.setAttribute('role', 'radio'); r.setAttribute('data-acc', k);
      var t = el('span', 'rm-line-t'); t.appendChild(document.createTextNode(ACCESS[k][0])); t.appendChild(el('small', '', ACCESS[k][1])); r.appendChild(t); r.appendChild(el('i', 'al-dot'));
      r.addEventListener('click', function () { acc = k; draw(); }); g.appendChild(r);
    });
    function draw() { Array.prototype.forEach.call(g.children, function (r) { r.setAttribute('aria-checked', r.getAttribute('data-acc') === acc ? 'true' : 'false'); }); } draw();
    b.appendChild(g);
    var save = el('button', 'big-btn', a ? 'Сохранить' : 'Создать альбом'); save.type = 'button'; save.id = 'alSave';
    save.addEventListener('click', function () {
      var t = name.value.trim(); if (!t) { toast('Дайте альбому название или выберите тему.'); name.focus(); return; }
      save.disabled = true;
      SRV.albumSave(a ? a.id : null, t, acc).then(function (id) {
        sheetClose();
        if (a) { a.title = t; a.access = acc; if (cur && cur.id === a.id) { albumHead(); } return load(); }
        var fresh = { id: id, title: t, access: acc, cover: '', items: 0 }; list.unshift(fresh); openAlbum(fresh);
      }).catch(function (e) { save.disabled = false; toast(why(e)); });
    });
    b.appendChild(save);
  }

  /* ---------- один альбом ---------- */
  function albumHead() { head(cur.title, (cur.items ? plural(cur.items, 'файл', 'файла', 'файлов') : 'пусто') + ' · ' + ACCESS[cur.access][0].toLowerCase()); $('alMore').hidden = !own; }
  function openAlbum(a) {
    cur = a; items = []; albumHead();
    body.className = 'al-body in'; body.textContent = ''; body.appendChild(el('p', 'al-note', 'Загружаю…'));
    loadItems();
  }
  function loadItems() {
    var id = cur.id;
    return SRV.albumList(id).then(function (rows) {
      if (!cur || cur.id !== id) { return; } items = rows; cur.items = rows.length; albumHead();
      return SRV.albumUrls(rows.map(function (x) { return x.thumb; })).then(function (m) { for (var k in m) { urls[k] = m[k]; } drawItems(); }, function () { drawItems(); });
    }).catch(function (e) { body.textContent = ''; body.appendChild(el('p', 'al-note', why(e))); });
  }
  function drawItems() {
    body.textContent = '';
    var grid = el('div', 'al-tiles');
    if (own) {
      var add = el('button', 'al-tile add'); add.type = 'button'; add.id = 'alAdd'; add.appendChild(el('span', 'al-plus', '+')); add.appendChild(el('small', '', 'Фото и видео'));
      add.addEventListener('click', function () { if (!busy) { $('alFile').click(); } }); grid.appendChild(add);
    }
    items.forEach(function (x, i) {
      var t = el('button', 'al-tile' + (x.kind === 'video' ? ' video' : '')); t.type = 'button'; t.setAttribute('aria-label', x.kind === 'video' ? 'Видео' : 'Фото');
      if (x.thumb && urls[x.thumb]) { var im = el('img'); im.loading = 'lazy'; im.decoding = 'async'; im.alt = ''; im.src = urls[x.thumb]; t.appendChild(im); }
      if (x.kind === 'video') { var p = el('span', 'al-play'); p.innerHTML = PLAY; t.appendChild(p); }
      t.addEventListener('click', function () { view(i); }); grid.appendChild(t);
    });
    body.appendChild(grid);
    if (!items.length) { body.appendChild(el('p', 'al-note', own ? 'Альбом пуст. Нажмите «+» и выберите сразу несколько фото или видео.' : 'В этом альбоме пока ничего нет.')); }
  }
  /* меню альбома */
  $('alMore').addEventListener('click', function () {
    if (!cur) { return; } var a = cur, b = sheetOpen(a.title), g = el('div', 'rm-grp'); b.appendChild(g);
    function line(label, cls, fn) { var r = el('button', 'rm-line' + (cls ? ' ' + cls : '')); r.type = 'button'; r.appendChild(el('span', 'rm-line-t', label)); r.addEventListener('click', fn); g.appendChild(r); return r; }
    line('Изменить название и доступ', '', function () { edit(a); }).id = 'alEdit';
    var d = line('Удалить альбом', 'danger', function () {
      if (!d.getAttribute('data-sure')) { d.setAttribute('data-sure', '1'); d.querySelector('.rm-line-t').textContent = 'Удалятся все фото и видео. Нажмите ещё раз'; return; }
      var paths = []; items.forEach(function (x) { paths.push(x.path); if (x.thumb) { paths.push(x.thumb); } });
      SRV.albumDelete(a.id).then(function () { if (paths.length) { SRV.albumFilesRemove(paths); } sheetClose(); cur = null; toast('Альбом удалён.'); open(who, own); }).catch(function (e) { toast(why(e)); });
    }); d.id = 'alDelete';
  });

  /* ---------- загрузка: фото сжимается на телефоне, для сетки делается маленькая копия ---------- */
  var MAX_VIDEO = 50;
  function canvasBlob(src, w, h, side, q) {
    var k = Math.min(1, side / Math.max(w, h)), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k)), cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    var g = cv.getContext('2d'); if (!g) { return Promise.reject(new Error('нет холста')); } g.drawImage(src, 0, 0, cw, ch);
    return new Promise(function (ok, bad) { cv.toBlob(function (b) { if (b) { ok({ blob: b, w: cw, h: ch }); } else { bad(new Error('пусто')); } }, 'image/jpeg', q); });
  }
  function prepPhoto(f) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(f), im = new Image();
      im.onerror = function () { URL.revokeObjectURL(url); bad(new Error('Это фото не открылось.')); };
      im.onload = function () {
        Promise.all([canvasBlob(im, im.width, im.height, 1600, 0.820), canvasBlob(im, im.width, im.height, 360, 0.700)]).then(function (r) { URL.revokeObjectURL(url); ok({ kind: 'photo', main: r[0].blob, mime: 'image/jpeg', ext: 'jpg', thumb: r[1].blob, w: r[0].w, h: r[0].h }); }, function (e) { URL.revokeObjectURL(url); bad(e); });
      };
      im.src = url;
    });
  }
  function prepVideo(f) {
    return new Promise(function (ok, bad) {
      var ext = /webm/.test(f.type) ? 'webm' : (/quicktime/.test(f.type) ? 'mov' : (/mp4/.test(f.type) ? 'mp4' : ''));
      if (!ext) { bad(new Error('Такое видео не подходит: нужен обычный файл MP4.')); return; }
      if (f.size / 1048576 > MAX_VIDEO) { bad(new Error('Видео больше ' + MAX_VIDEO + ' МБ. Обрежьте его или снимите короче.')); return; }
      var url = URL.createObjectURL(f), v = document.createElement('video'), done = false;
      function fin(th) { if (done) { return; } done = true; var w = v.videoWidth || 0, h = v.videoHeight || 0; URL.revokeObjectURL(url); ok({ kind: 'video', main: f, mime: f.type, ext: ext, thumb: th || null, w: w, h: h }); }
      /* кадр для обложки: если телефон не дал его снять, видео всё равно загрузится, просто без картинки в сетке */
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onloadeddata = function () { try { v.currentTime = Math.min(0.500, (v.duration || 1) / 2); } catch (e) { fin(null); } };
      v.onseeked = function () { canvasBlob(v, v.videoWidth, v.videoHeight, 360, 0.700).then(function (r) { fin(r.blob); }, function () { fin(null); }); };
      v.onerror = function () { fin(null); }; window.setTimeout(function () { fin(null); }, 5000); v.src = url;
    });
  }
  $('alFile').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files || []); this.value = ''; if (!files.length || !cur || busy) { return; }
    var a = cur, done = 0, failed = 0, firstErr = '', bar = el('p', 'al-progress'); bar.id = 'alProgress'; body.insertBefore(bar, body.firstChild); busy = true;
    function step(i) {
      if (i >= files.length || !cur || cur.id !== a.id) { return Promise.resolve(); }
      bar.textContent = 'Загружаю ' + (i + 1) + ' из ' + files.length + '…';
      var f = files[i], stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      return (/^video\//.test(f.type) ? prepVideo(f) : (/^image\//.test(f.type) ? prepPhoto(f) : Promise.reject(new Error('Можно добавить фото или видео.'))))
        .then(function (x) {
          return SRV.albumUpload(a.id, x.main, stamp + '.' + x.ext, x.mime).then(function (path) {
            return (x.thumb ? SRV.albumUpload(a.id, x.thumb, stamp + '.t.jpg', 'image/jpeg').catch(function () { return ''; }) : Promise.resolve(''))
              .then(function (th) { return SRV.albumAdd(a.id, path, th, x.kind, x.w, x.h).catch(function (e) { SRV.albumFilesRemove([path, th].filter(Boolean)); throw e; }); });
          });
        })
        .then(function () { done += 1; }, function (e) { failed += 1; if (!firstErr) { firstErr = why(e); } })
        .then(function () { return step(i + 1); });
    }
    step(0).then(function () {
      busy = false; if (bar.parentNode) { bar.parentNode.removeChild(bar); }
      toast(failed ? 'Загружено: ' + done + '. Не получилось: ' + failed + '. ' + firstErr : 'Загружено: ' + done + '.');
      if (cur && cur.id === a.id) { loadItems(); }
    });
  });

  /* ---------- просмотр на весь экран ---------- */
  function view(i) {
    at = i; viewer.hidden = false; show();
  }
  function show() {
    var x = items[at], stage = $('alStage'); if (!x) { viewClose(); return; }
    stage.textContent = ''; $('alCount').textContent = (at + 1) + ' из ' + items.length; $('alDel').hidden = !own; $('alDel').removeAttribute('data-sure'); $('alDel').textContent = 'Удалить';
    $('alPrev').hidden = at === 0; $('alNext').hidden = at >= items.length - 1;
    if (x.thumb && urls[x.thumb] && x.kind !== 'video') { var pre = el('img', 'pre'); pre.alt = ''; pre.src = urls[x.thumb]; stage.appendChild(pre); }
    var id = x.id;
    (urls[x.path] ? Promise.resolve() : SRV.albumUrls([x.path]).then(function (m) { for (var k in m) { urls[k] = m[k]; } })).then(function () {
      if (viewer.hidden || !items[at] || items[at].id !== id) { return; }
      if (!urls[x.path]) { toast('Файл не открылся. Возможно, альбом закрыли.'); return; }
      var n;
      if (x.kind === 'video') { n = el('video'); n.controls = true; n.playsInline = true; n.setAttribute('playsinline', ''); n.autoplay = true; n.preload = 'auto'; if (x.thumb && urls[x.thumb]) { n.poster = urls[x.thumb]; } n.src = urls[x.path]; stage.textContent = ''; stage.appendChild(n); }
      else { n = el('img', 'full'); n.alt = ''; n.onload = function () { var p = stage.querySelector('.pre'); if (p) { stage.removeChild(p); } }; n.src = urls[x.path]; stage.appendChild(n); }
    }).catch(function () { toast('Нет связи: файл не загрузился.'); });
  }
  function viewClose() { viewer.hidden = true; $('alStage').textContent = ''; }
  function go(d) { var n = at + d; if (n < 0 || n >= items.length) { return; } at = n; show(); }
  $('alViewX').addEventListener('click', viewClose);
  $('alPrev').addEventListener('click', function () { go(-1); });
  $('alNext').addEventListener('click', function () { go(1); });
  var sx = 0, sy = 0;
  viewer.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  viewer.addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.500) { go(dx < 0 ? 1 : -1); } }, { passive: true });
  $('alDel').addEventListener('click', function () {
    var x = items[at]; if (!x) { return; }
    if (!this.getAttribute('data-sure')) { this.setAttribute('data-sure', '1'); this.textContent = 'Точно удалить?'; return; }
    SRV.albumItemDelete(x.id).then(function () { items.splice(at, 1); cur.items = items.length; albumHead(); drawItems(); if (!items.length) { viewClose(); } else { at = Math.min(at, items.length - 1); show(); } }).catch(function (e) { toast(why(e)); });
  });

  /* ---------- назад ---------- */
  function back() {
    if (!viewer.hidden) { viewClose(); return true; }
    if (!sheet.hidden) { sheetClose(); return true; }
    if (page.hidden) { return false; }
    if (cur) { cur = null; head('Альбомы', own ? 'Ваши фото и видео по темам' : (who.name || '')); $('alMore').hidden = true; body.className = 'al-body'; body.textContent = ''; drawList(); load(); return true; }
    page.hidden = true; return true;
  }
  $('alBack').addEventListener('click', back);

  /* ================= друзья ================= */
  /* Список: сверху заявки ко мне («Принять» и «Отклонить»), ниже друзья, в конце мои заявки без ответа. */
  function friends(onChange) {
    var b = sheetOpen('Друзья'), note = el('p', 'rm-meta', 'Загружаю…'); b.appendChild(note);
    SRV.friendList().then(function (rows) {
      note.textContent = rows.length ? '' : 'Друзей пока нет. Откройте страницу человека и нажмите «В друзья».'; note.hidden = !note.textContent;
      var caps = { 'in': 'Хотят дружить', ok: 'Друзья', out: 'Вы отправили заявку' }, last = '', g = null;
      rows.forEach(function (x) {
        if (x.state !== last) { last = x.state; b.appendChild(el('p', 'rm-cap', caps[x.state])); g = el('div', 'rm-grp people'); b.appendChild(g); }
        var r = el('div', 'rm-man'), ini = el('span', 'rm-ini', (x.name || '?').charAt(0).toUpperCase()); ini.style.background = x.state === 'in' ? '#FBBF24' : '#38BDF8'; r.appendChild(ini);
        var t = el('button', 'rm-si-t al-fname'); t.type = 'button'; t.appendChild(el('strong', '', x.name)); t.appendChild(el('small', '', [x.handle ? '@' + x.handle : '', x.city].filter(Boolean).join(' · '))); r.appendChild(t);
        t.addEventListener('click', function () { SRV.person(x.person).then(function (p) { if (p) { sheetClose(); window.APP_ME.show(p); } }); });
        function act(label, cls, fn) { var k = el('button', cls, label); k.type = 'button'; k.addEventListener('click', function () { k.disabled = true; fn().then(function () { if (onChange) { onChange(); } friends(onChange); }).catch(function (e) { k.disabled = false; toast(why(e)); }); }); r.appendChild(k); }
        if (x.state === 'in') { act('Отклонить', 'rm-ask-no', function () { return SRV.friendRemove(x.person); }); act('Принять', 'rm-ask-yes', function () { return SRV.friendAsk(x.person).then(function () { toast(x.name + ' теперь ваш друг.'); }); }); }
        else { act(x.state === 'ok' ? 'Убрать' : 'Отозвать', 'rm-ask-no', function () { return SRV.friendRemove(x.person); }); }
        g.appendChild(r);
      });
    }).catch(function (e) { note.hidden = false; note.textContent = why(e); });
  }

  /* подготовка файла (сжатие фото, кадр из видео) нужна и странице дела */
  function prep(f) { return /^video\//.test(f.type) ? prepVideo(f) : (/^image\//.test(f.type) ? prepPhoto(f) : Promise.reject(new Error('Можно добавить фото или видео.'))); }
  window.APP_ALBUMS = { prep: prep, open: open, back: back, hide: function () { page.hidden = true; viewClose(); sheetClose(); }, _state: function () { return { open: !page.hidden, album: cur ? cur.title : '', items: items.length, list: list.length, own: own }; } };
  window.APP_FRIENDS = { open: friends };
})();
