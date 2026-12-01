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
    return { name: d.name || '', about: d.about || '', city: d.city || '', photo: d.photo || '', tags: d.tags || [], nets: d.nets || {}, pins: d.pins || [],
      vis: { tags: !d.vis || d.vis.tags !== false, nets: !d.vis || d.vis.nets !== false, pins: !d.vis || d.vis.pins !== false } };
  }
  var me = load();
  function save() { try { window.localStorage.setItem(KEY, JSON.stringify(me)); return true; } catch (e) { note('meInfo', 'Не получилось сохранить: на устройстве нет места.', true); return false; } }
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
    var done = [!!me.photo, !!me.name, !!me.about, !!me.city, me.tags.length > 0, Object.keys(me.nets).length > 0, me.pins.length > 0].filter(Boolean).length;
    var pct = Math.round(done / 7 * 100);
    $('meRing').style.setProperty('--p', pct);
    $('meFill').textContent = pct >= 100 ? 'Страница заполнена' : 'Заполнено на ' + pct + '%';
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
    $('meName').value = me.name; $('meAbout').value = me.about; $('meCity').value = me.city;
    drawPhoto(); drawTags(); drawNets(); drawPins(); drawVis(); fill();
  }

  /* Фото уменьшается до 320 точек: этого хватает для круга и не занимает память. */
  function shrink(file, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var side = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 320;
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320);
      URL.revokeObjectURL(url); done(c.toDataURL('image/jpeg', 0.82));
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
    $(x[0]).addEventListener('input', function () { me[x[1]] = this.value.replace(/\s+/g, ' ').replace(/^\s/, '').slice(0, this.maxLength); save(); fill(); if (x[1] === 'name') { drawPhoto(); } });
  });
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
  function drawView(p) {
    shown = p;
    var own = !p.demo, pic = $('pfPic');
    $('pfDemo').hidden = own; $('pfOn').hidden = !p.online;
    pic.textContent = '';
    if (p.photo) { var im = el('img'); im.src = p.photo; im.alt = ''; pic.appendChild(im); } else { pic.textContent = (p.name || 'Я').trim().charAt(0).toUpperCase(); }
    pic.className = 'pf-pic' + (p.demo ? ' demo' : '');
    $('pfName').textContent = p.name || 'Ваше имя';
    $('pfName').classList.toggle('blank', !p.name);
    $('pfSub').textContent = [p.city, p.online ? 'в сети' : ''].filter(Boolean).join(' · ');
    $('pfSub').hidden = !$('pfSub').textContent;
    $('pfAbout').textContent = p.about || (own ? 'Расскажите о себе в двух словах: так вас легче запомнить.' : '');
    $('pfAbout').classList.toggle('blank', !p.about);
    var st = $('pfStats'); st.textContent = '';
    [['Публикации', p.stats ? p.stats[0] : 0], ['Подписчики', p.stats ? p.stats[1] : 0], ['Подписки', p.stats ? p.stats[2] : 0]].forEach(function (x) {
      var c = el('div', 'pf-stat'); c.appendChild(el('strong', '', num(x[1]))); c.appendChild(el('span', '', x[0])); st.appendChild(c);
    });
    var act = $('pfActions'); act.textContent = '';
    if (own) {
      act.appendChild(btn(p.name ? 'Изменить страницу' : 'Заполнить страницу', 'pf-main', openEdit));
      act.appendChild(btn('Пример страницы', 'pf-ghost', function () { tab = 'posts'; drawView(DEMO); $('pfBody').scrollTop = 0; }));
    } else {
      act.appendChild(btn('Написать', 'pf-main', soon('Чат между людьми появится на следующем шаге.')));
      act.appendChild(btn('Подписаться', 'pf-ghost', soon('Подписки появятся вместе с лентой.')));
    }
    var al = $('pfAlbums'); al.textContent = '';
    (p.albums || []).forEach(function (a) {
      var b = btn('', 'pf-album', soon('Альбомы появятся вместе с публикациями.'));
      var r = el('span', 'pf-album-pic ' + a[1]); if (a[2]) { r.appendChild(el('span', 'pf-lock', '')); }
      b.appendChild(r); b.appendChild(el('span', 'pf-album-name', a[0])); b.setAttribute('aria-label', 'Альбом ' + a[0] + (a[2] ? ', только для своих' : ''));
      al.appendChild(b);
    });
    if (own) { var add = btn('', 'pf-album add', soon('Альбомы появятся вместе с публикациями.')); add.appendChild(el('span', 'pf-album-pic', '+')); add.appendChild(el('span', 'pf-album-name', 'Альбом')); al.appendChild(add); }
    var tg = $('pfTags'); tg.textContent = '';
    if (own ? true : true) { (p.tags || []).forEach(function (t) { tg.appendChild(el('span', 'pf-chip', t)); }); }
    tg.hidden = !(p.tags && p.tags.length);
    var nt = $('pfNets'); nt.textContent = '';
    NETS.forEach(function (n) { var has = p.nets && p.nets[n.id]; if (!has) { return; } var a = el('a', 'pf-net'); a.href = n.url(has); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.appendChild(el('strong', '', n.name)); a.appendChild(el('span', '', '@' + has)); nt.appendChild(a); });
    nt.hidden = !nt.childNodes.length;
    drawTab();
  }
  function drawTab() {
    var p = shown, own = !p.demo, grid = $('pfGrid'), pins = $('pfPins'), empty = $('pfEmpty');
    Array.prototype.forEach.call(view.querySelectorAll('[data-tab]'), function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === tab ? 'true' : 'false'); });
    grid.textContent = ''; pins.textContent = ''; grid.hidden = tab !== 'posts'; pins.hidden = tab !== 'pins'; empty.hidden = true;
    if (tab === 'posts') {
      (p.posts || []).forEach(function (cls, i) { var t = el('div', 'pf-tile ' + cls); t.style.animationDelay = (i * 0.04) + 's'; grid.appendChild(t); });
      if (!(p.posts || []).length) { empty.hidden = false; empty.textContent = own ? 'Здесь будут ваши фото и видео. Публикации появятся на следующих шагах.' : 'Публикаций пока нет.'; }
    } else {
      drawPins(pins, p.pins || [], false);
      if (!(p.pins || []).length) { empty.hidden = false; empty.textContent = own ? 'Сюда можно закрепить свои лучшие публикации из Telegram, Instagram и TikTok. Нажмите «Изменить страницу».' : 'В витрине пока пусто.'; }
    }
  }
  Array.prototype.forEach.call(view.querySelectorAll('[data-tab]'), function (b) { b.addEventListener('click', function () { tab = b.getAttribute('data-tab'); drawTab(); }); });

  function hideOthers() {
    if (window.APP_SAM) { window.APP_SAM.stop(); }
    ['assistant', 'deals', 'request', 'flow'].forEach(function (id) { var n = $(id); if (n) { n.hidden = true; } });
  }
  function open() { hideOthers(); page.hidden = true; tab = 'posts'; drawView(me); view.hidden = false; $('pfBody').scrollTop = 0; space.style.setProperty('--sy', '0px'); }
  function openDemo() { hideOthers(); page.hidden = true; tab = 'posts'; drawView(DEMO); view.hidden = false; $('pfBody').scrollTop = 0; }
  function openEdit() { editing = ''; draw(); view.hidden = true; page.hidden = false; page.querySelector('.page-body').scrollTop = 0; }
  function close() { if (shown && shown.demo && !fromPeople) { drawView(me); $('pfBody').scrollTop = 0; return; } fromPeople = false; view.hidden = true; page.hidden = true; }
  var fromPeople = false;
  /* Земля уходит вверх медленнее текста: появляется глубина, как при взгляде из иллюминатора. */
  var space = view.querySelector('.pf-space');
  $('pfBody').addEventListener('scroll', function () { space.style.setProperty('--sy', Math.round(this.scrollTop * 0.55) + 'px'); }, { passive: true });
  $('meBtn').addEventListener('click', open);
  $('meClose').addEventListener('click', close);
  $('meEditClose').addEventListener('click', open);
  $('dockPeople').addEventListener('click', function () { fromPeople = true; openDemo(); });
  drawPhoto();

  window.APP_ME = { hide: function () { view.hidden = true; page.hidden = true; fromPeople = false; }, open: open, close: close, demo: openDemo, edit: openEdit, readPost: readPost, nets: NETS };
})();
