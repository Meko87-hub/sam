/* Главный экран: лента «Рядом» и сфера DaiFu с разделами на орбите.
   Первое касание сферы раскрывает разделы, второе включает микрофон. Нижней панели больше нет. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var orb = $('orb'), sphere = $('orbSphere'), veil = $('orbVeil'), hint = $('orbHint'), list = $('fdList');
  /* в любом окне: пока что-то прокручивается, сфера полупрозрачная; через секунду после остановки — снова обычная */
  (function () {
    var t = 0;
    document.addEventListener('scroll', function () {
      if (!orb) { return; } if (!orb.classList.contains('dim')) { orb.classList.add('dim'); }
      window.clearTimeout(t); t = window.setTimeout(function () { orb.classList.remove('dim'); }, 1000);
    }, { capture: true, passive: true });
  }());
  var planets = Array.prototype.slice.call(orb.querySelectorAll('.orb-pl'));
  var fromFeed = false, loadedAt = 0, cur = 'feed';
  function load(k, d) { try { var v = window.localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* память занята */ } }

  /* ---------- орбита ---------- */
  function isOpen() { return orb.classList.contains('open'); }
  function say(t) { hint.textContent = t || ''; hint.hidden = !t; }
  function open() {
    orb.classList.add('open'); sphere.setAttribute('aria-expanded', 'true'); sphere.setAttribute('aria-label', 'Сказать DaiFu');
    /* Разделы встают дугой над сферой, от каждого к сфере идёт тонкий луч. Радиус подстраивается под ширину экрана. */
    var R = Math.max(124, Math.min(178, window.innerWidth / 2 - 42)), n = planets.length, NS = 'http://www.w3.org/2000/svg', svg = $('orbLines'); svg.textContent = '';
    var arc = document.createElementNS(NS, 'path'); arc.setAttribute('d', 'M' + (-R) + ' 0A' + R + ' ' + R + ' 0 0 1 ' + R + ' 0'); arc.setAttribute('class', 'orb-arc'); svg.appendChild(arc);
    planets.forEach(function (p, i) {
      var a = Math.PI - Math.PI * i / (n - 1), cx = Math.cos(a), cy = -Math.sin(a), x = Math.round(cx * R), y = Math.round(cy * R);
      p.style.transitionDelay = (i * 0.04) + 's'; p.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(1)'; p.classList.toggle('cur', p.getAttribute('data-go') === cur);
      var l = document.createElementNS(NS, 'line'), len = R - 29 - 40; l.setAttribute('x1', cx * 40); l.setAttribute('y1', cy * 40); l.setAttribute('x2', cx * (R - 29)); l.setAttribute('y2', cy * (R - 29));
      l.style.strokeDasharray = len; l.style.strokeDashoffset = len; l.style.transitionDelay = (0.1 + i * 0.04) + 's'; svg.appendChild(l);
    });
    svg.getBoundingClientRect(); Array.prototype.forEach.call(svg.querySelectorAll('line'), function (l) { l.style.strokeDashoffset = 0; });
    document.documentElement.classList.add('orb-open');   // строка «DaiFu слушает» поднимается над разделами
  }
  function close() {
    orb.classList.remove('open'); sphere.setAttribute('aria-expanded', 'false'); sphere.setAttribute('aria-label', 'DaiFu: открыть разделы');
    planets.forEach(function (p) { p.style.transitionDelay = '0s'; p.style.transform = ''; }); say(''); document.documentElement.classList.remove('orb-open');
  }
  sphere.addEventListener('click', function () {
    if (!isOpen()) { open(); return; }
    close(); $('dockMic').click();
  });
  veil.addEventListener('click', close);
  function hideAll() {
    if (window.APP_ME) { window.APP_ME.hide(); }
    if (window.APP_CHAT) { window.APP_CHAT.hide(); }
    ['deals', 'request', 'flow', 'comm', 'groups', 'room', 'rmSheet', 'rmZoom', 'rmPop', 'biz', 'bizView', 'assistant', 'post', 'adView'].forEach(function (id) { var n = $(id); if (n) { n.hidden = true; } });
  }
  function go(where) {
    if (where === 'post') { close(); if ($('fdNew').hidden) { say('Объявления включатся после обновления базы.'); window.setTimeout(function () { say(''); }, 2600); } else { var onShelf = !$('comm').hidden; hideAll(); $('comm').hidden = !onShelf; cur = onShelf ? 'new' : 'feed'; window.APP_ADS.open(); } return; }
    close(); cur = where; fromFeed = false; hideAll();
    if (where === 'feed') { if (Date.now() - loadedAt > 60000) { refresh(); } return; }
    if (where === 'new') { window.APP_COMM.open(); cur = 'new'; return; }
    if (where === 'comm') { if (window.APP_ROOMS) { window.APP_ROOMS.open(); } else { $('groups').hidden = false; } return; }
    if (where === 'find') { window.APP_COMM.open({ find: true }); cur = 'new'; window.setTimeout(function () { $('cmFind').focus(); }, 80); return; }
    if (where === 'chats') { $('dockPeople').click(); return; }
    if (where === 'calls') { cur = 'feed'; if (window.APP_DIAL) { window.APP_DIAL.open('', 'last'); } return; }
    if (where === 'me') { $('meBtn').click(); }
  }
  planets.forEach(function (p) { p.addEventListener('click', function () { go(p.getAttribute('data-go')); }); });

  /* Сфера прячется там, где внизу своё поле или своя кнопка: чат, формы, разговор со DaiFu. */
  var HIDE = ['chat', 'meEdit', 'biz', 'request', 'flow', 'voiceSheet', 'assistant', 'post', 'adView', 'fdSheet', 'room', 'rmSheet'];
  function sync() {
    var hide = HIDE.some(function (id) { var n = $(id); return n && !n.hidden; });
    orb.hidden = hide; if (hide) { close(); }
    document.documentElement.toggleAttribute('data-orb', !hide);
    var top = ['people', 'me', 'comm', 'groups', 'deals'].filter(function (id) { var n = $(id); return n && !n.hidden; })[0];
    cur = top === 'people' ? 'chats' : (top === 'comm' ? 'new' : (top === 'groups' ? 'comm' : (top || 'feed')));
    sphere.classList.toggle('armed', $('dockMic').classList.contains('armed'));
    var news = $('dockPeople').classList.contains('news');
    planets.forEach(function (p) { if (p.getAttribute('data-go') === 'chats') { p.classList.toggle('news', news); } });
    sphere.classList.toggle('news', news || $('dockDeals').classList.contains('news'));
    var dl = document.querySelector('#pfRail [data-act=deals]'); if (dl) { dl.classList.toggle('news', $('dockDeals').classList.contains('news')); }
    var pic = $('meBtnPic'), me = $('orbMe'); if (pic && me) { me.innerHTML = pic.innerHTML; }
  }
  if (window.MutationObserver) {
    var mo = new MutationObserver(sync);
    HIDE.concat(['people', 'me', 'comm', 'deals']).forEach(function (id) { var n = $(id); if (n) { mo.observe(n, { attributes: true, attributeFilter: ['hidden'] }); } });
    ['dockMic', 'dockPeople', 'dockDeals'].forEach(function (id) { mo.observe($(id), { attributes: true, attributeFilter: ['class'] }); });
    mo.observe($('meBtnPic'), { childList: true, subtree: true, characterData: true });
  }
  sync();

  /* ---------- лента ---------- */
  var TINTS = [['#0B2340', '#1F5C8C'], ['#2B1840', '#7A3E8C'], ['#3B1F0E', '#8A4A1C'], ['#0F2A26', '#1D7A66'], ['#2A1020', '#8C2F4F'], ['#14213D', '#3F51B5']];
  function tint(key) { var h = 0, s = String(key || ''); for (var i = 0; i < s.length; i += 1) { h = (h * 31 + s.charCodeAt(i)) % 997; } var t = TINTS[h % TINTS.length]; return 'linear-gradient(165deg,' + t[0] + ' 0%,' + t[1] + ' 55%,#05070F 100%)'; }
  function action(text, fn, main) { var b = el('button', 'fd-btn' + (main ? ' main' : ''), text); b.type = 'button'; b.addEventListener('click', function (e) { e.stopPropagation(); fn(); }); return b; }
  /* Ролик уходит файлом: его можно выложить в TikTok или отправить другу. Подпись со ссылкой на приложение заранее
     кладётся в буфер, потому что TikTok чужой текст не берёт: человек вставляет её в описание сам. */
  var sharing = false;
  function shareVideo(title, vurl, url) {
    url = url || window.location.href.split('?')[0].split('#')[0];
    var note = title + '. Все объявления города — в приложении DaiFu: ' + url;
    if (sharing) { return; }
    if (!navigator.share || !navigator.canShare || !window.File) { share(title, url); return; }
    sharing = true; if (window.APP_SAM) { window.APP_SAM.toast('Готовлю видео…'); }
    fetch(vurl).then(function (r) { if (!r.ok) { throw new Error('нет файла'); } return r.blob(); }).then(function (b) {
      var ext = /webm/.test(b.type) ? 'webm' : (/quicktime/.test(b.type) ? 'mov' : 'mp4'), f = new window.File([b], 'sam-video.' + ext, { type: b.type || 'video/mp4' });
      if (!navigator.canShare({ files: [f] })) { throw new Error('файлом нельзя'); }
      var copied = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(note).catch(function () {}) : Promise.resolve();
      return copied.then(function () { if (window.APP_SAM) { window.APP_SAM.toast('Подпись со ссылкой скопирована: вставьте её в описание ролика.'); } return navigator.share({ files: [f], title: title, text: note }); });
    }).catch(function (e) { if (!e || e.name !== 'AbortError') { share(title, url); } }).then(function () { sharing = false; });
  }
  function share(title, url) {
    url = url || window.location.href.split('?')[0].split('#')[0];
    if (navigator.share) { navigator.share({ title: title, text: title + ' — в приложении DaiFu', url: url }).catch(function () { /* человек передумал */ }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(function () { if (window.APP_SAM) { window.APP_SAM.toast('Ссылка на приложение скопирована.'); } }); }
  }
  function card(o) {
    var c = el('article', 'fd-card'); c.style.background = tint(o.key);
    if (o.photo || o.video) {
      /* Картинка на весь экран. Широкое фото встаёт во всю ширину целиком, а за ним — его же размытая копия, чтобы не было пустых полей.
         Если фото несколько, они листаются вбок; сверху счётчик «2 / 5». */
      var bg = el('div', 'fd-photo'), more = o.more || [];
      var slide = function (url, wide, lazy) {
        var sl = el('div', 'fd-slide' + (wide ? ' wide' : ''));
        if (url) { var bk = el('img', 'bk'); bk.alt = ''; bk.decoding = 'async'; if (lazy) { bk.loading = 'lazy'; } bk.src = url; sl.appendChild(bk); }
        if (url) { var im = el('img', 'fg'); im.alt = ''; im.decoding = 'async'; if (lazy) { im.loading = 'lazy'; } im.src = url; sl.appendChild(im); }
        return sl;
      };
      var first = slide(o.photo, !!o.wide, false); if (o.video) { clip(c, first, o.video, o.photo); if (o.logo && window.APP_LOGO) { window.APP_LOGO.overlay(first, o.logo); } }
      if (!more.length) { bg.appendChild(first); }
      else {
        var strip = el('div', 'fd-strip'), total = more.length + 1, cnt = el('span', 'fd-count', '1 / ' + total); strip.appendChild(first);
        more.forEach(function (x) { strip.appendChild(slide(x.url, !!x.wide, true)); });
        strip.addEventListener('scroll', function () { var k = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)); cnt.textContent = (Math.min(total - 1, Math.max(0, k)) + 1) + ' / ' + total; }, { passive: true });
        bg.appendChild(strip); bg.classList.add('gal'); c.appendChild(cnt); c.classList.add('fd-many');
      }
      /* на весь экран: кнопка в углу фото; в открытом объявлении — ещё и касание самого фото */
      if (window.APP_VIEW) {
        var media = [{ url: o.photo || '', video: o.video || '' }].concat(more.map(function (x) { return { url: x.url }; }));
        var cur = function () { var st = bg.querySelector('.fd-strip'); return st ? Math.round(st.scrollLeft / Math.max(1, st.clientWidth)) : 0; };
        var full = function () {
          var v = bg.querySelector('video'), was = v && !v.paused; if (v) { v.pause(); c.classList.add('held'); }
          window.APP_VIEW.open(media, cur(), { onClose: function (k) { var st = bg.querySelector('.fd-strip'); if (st) { st.scrollLeft = k * st.clientWidth; } if (v && was && !c.closest('#adBody')) { c.classList.remove('held'); run(v); } } });
        };
        var fb = el('button', 'fd-full'); fb.type = 'button'; fb.setAttribute('aria-label', 'На весь экран');
        fb.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
        fb.addEventListener('click', function (e) { e.stopPropagation(); full(); }); bg.appendChild(fb);
        bg.addEventListener('click', function (e) { if (!c.closest('#adBody') || e.target.closest('button')) { return; } e.stopPropagation(); full(); });
      }
      c.appendChild(bg);
    }
    var side = el('div', 'fd-side');
    var sh = el('button', 'fd-act'); sh.type = 'button'; sh.setAttribute('aria-label', 'Поделиться');
    sh.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5"></path></svg>';
    sh.addEventListener('click', function (e) { e.stopPropagation(); if (o.video) { shareVideo(o.title, o.video, o.link || ''); } else { share(o.title, o.link || ''); } }); side.appendChild(sh); c.appendChild(side);
    var t = el('div', 'fd-text');
    var who = el('div', 'fd-who'); who.appendChild(el('span', '', o.title)); if (o.tag) { who.appendChild(el('span', 'fd-tag' + (o.gold ? ' gold' : ''), o.tag)); } t.appendChild(who);
    if (o.sub) { t.appendChild(el('div', 'fd-sub', o.sub)); }
    if (o.body) { t.appendChild(el('p', 'fd-body', o.body)); }
    if (o.price) { t.appendChild(el('div', 'fd-price', o.price)); }
    if (o.facts && o.facts.length) { var fl = el('div', 'fd-facts'); o.facts.forEach(function (x) { var r = el('span', 'fd-fact'); r.appendChild(el('i', '', x[0])); r.appendChild(document.createTextNode(' ' + x[1])); fl.appendChild(r); }); t.appendChild(fl); }
    if (o.lines && o.lines.length) { var ul = el('div', 'fd-lines'); o.lines.forEach(function (x) { var r = el('div', 'fd-line'); r.appendChild(el('span', '', x.t)); if (x.p) { r.appendChild(el('strong', '', window.APP_BIZ && window.APP_BIZ.price ? window.APP_BIZ.price(x) : 'от ' + x.p + ' ' + window.APP_REGION.sign(x.c))); } ul.appendChild(r); }); t.appendChild(ul); }
    if (o.buttons && o.buttons.length) { var bs = el('div', 'fd-btns'); o.buttons.forEach(function (b) { bs.appendChild(b); }); t.appendChild(bs); }
    c.appendChild(t);
    return c;
  }
  function shopCard(p) {
    var kind = window.APP_BIZ ? window.APP_BIZ.kindName(p.kind) : '';
    return card({ key: p.kind + p.name, photo: p.photo, title: p.name, tag: 'Дело', gold: true, sub: [kind, p.city, p.area].filter(Boolean).join(' · '), body: p.about, lines: (p.items || []).slice(0, 3),
      buttons: [action('Открыть', function () { fromFeed = true; window.APP_BIZ.view(p); }, true)] });
  }
  /* Люди в ленте не занимают весь экран своим фото: личное фото — не публикация. Новые люди стоят одной скромной карточкой. */
  /* Люди города: большие стеклянные карточки в один ряд, листаются вбок. Касание по карточке — страница человека,
     кнопка внизу — подписаться, не заходя на страницу. */
  /* почему человек в списке: только настоящая причина из базы (файл 88) */
  function whyText(p) {
    var w = p.why, n = +p.n || 0;
    if (w === 'inviter') { return 'Позвал вас в DaiFu'; } if (w === 'invitee') { return 'Пришёл по вашей ссылке'; }
    if (w === 'chat') { return 'Вы переписывались'; } if (w === 'follows_you') { return 'Подписан на вас'; }
    if (w === 'mutual' && n) { var m10 = n % 10, m100 = n % 100; return n + ' ' + (m10 === 1 && m100 !== 11 ? 'общий знакомый' : 'общих знакомых'); }
    return '';
  }
  var maybe = [], maybeAsked = false, cityPeople = [];
  function peopleCard(list) {
    var c = el('article', 'fd-card fd-people'); c.style.background = tint('люди');
    /* сначала те, с кем есть настоящая связь; затем новые люди города */
    var me = load('me.profile', {}) || {}, ids = {}, all = [];
    maybe.concat(list).forEach(function (p) { if (p && p.id && p.id !== me.id && !ids[p.id]) { ids[p.id] = 1; all.push(p); } });
    var known = all.some(function (p) { return p.why; });
    var t = el('div', 'fd-text'); t.appendChild(el('div', 'fd-who', known ? 'Возможно, вы знакомы' : 'Люди вашего города')); t.appendChild(el('div', 'fd-sub', 'Откройте страницу или подпишитесь одним касанием'));
    var row = el('div', 'fd-faces');
    all.slice(0, 12).forEach(function (p) {
      var card = el('div', 'fd-face'); card.setAttribute('data-man', p.id || '');
      var open = el('button', 'fd-face-open'); open.type = 'button'; open.setAttribute('aria-label', 'Открыть страницу: ' + (p.name || 'человек'));
      var pic = el('span', 'fd-face-pic'); if (p.photo) { var im = el('img'); im.src = p.photo; im.alt = ''; im.decoding = 'async'; pic.appendChild(im); } else { pic.textContent = (p.name || 'Я').charAt(0).toUpperCase(); }
      open.appendChild(pic); open.appendChild(el('b', 'fd-face-n', p.name || 'Без имени'));
      if (p.handle) { open.appendChild(el('span', 'fd-face-h', '@' + p.handle)); }
      if (p.city) { open.appendChild(el('i', 'fd-face-c', p.city)); }
      var wy = whyText(p) || (known ? 'Новый в городе' : ''); if (wy) { open.appendChild(el('em', 'fd-face-w' + (p.why ? ' real' : ''), wy)); }
      open.addEventListener('click', function () { fromFeed = true; window.APP_ME.show(p); }); card.appendChild(open);
      var fb = el('button', 'fd-face-follow'); fb.type = 'button';
      var paint = function () { var on = follows.people.indexOf(p.id) >= 0; fb.classList.toggle('on', on); fb.textContent = on ? 'Вы подписаны' : 'Подписаться'; fb.setAttribute('aria-pressed', on ? 'true' : 'false'); };
      fb.addEventListener('click', function (e) {
        e.stopPropagation(); if (feedOff) { toast('Подписки включатся после обновления базы.'); return; }
        var put = follows.people.indexOf(p.id) < 0; follows.people = follows.people.filter(function (x) { return x !== p.id; }); if (put) { follows.people.push(p.id); } paint(); pool.forEach(function (x) { paintFollow(x.el); });
        if (put) { toast('Вы подписались: ' + (p.name || 'человек') + '. Публикации — во вкладке «Подписки».'); }
        SRV.follow('person', p.id, put).catch(function (er) { follows.people = follows.people.filter(function (x) { return x !== p.id; }); if (!put) { follows.people.push(p.id); } paint(); toast(er && er.noFn ? 'Подписки включатся после обновления базы.' : 'Не получилось: нет связи.'); });
      });
      card._paint = paint; paint(); card.appendChild(fb); row.appendChild(card);
    });
    /* последняя карточка — позвать своих: ссылка, QR, СМС или контакты телефона */
    if (window.APP_AUTH && window.APP_AUTH.invite) {
      var iv = el('button', 'fd-face fd-face-invite'); iv.type = 'button'; iv.id = 'fdInvite';
      iv.appendChild(el('span', 'fd-face-plus', '+')); iv.appendChild(el('b', 'fd-face-n', 'Позвать знакомых')); iv.appendChild(el('i', 'fd-face-c', 'Ссылка, QR-код или контакты телефона'));
      iv.addEventListener('click', function () { window.APP_AUTH.invite(); }); row.appendChild(iv);
    }
    t.appendChild(row); c.appendChild(t); c._repaint = function () { Array.prototype.forEach.call(row.children, function (x) { if (x._paint) { x._paint(); } }); }; return c;
  }
  function emptyCard() {
    var c = emptyBase(); c.classList.add('fd-sky');
    return c;
  }
  function emptyBase() {
    return card({ key: 'empty', title: 'Здесь будет лента вашего города', sub: 'Дела, люди и новости рядом с вами',
      body: 'Пока здесь тихо. Станьте первым: расскажите о себе или о своём деле, и вас увидят все, кто откроет приложение.',
      buttons: [action('Страница для работы', function () { fromFeed = true; window.APP_BIZ.start(); }, true), action('Моя страница', function () { $('meBtn').click(); })] });
  }
  /* ---------- публикации ---------- */
  var mine = [], shopsById = {}, peopleById = {}, canPost = false;
  function topic(id) { var t = window.APP_COMM ? window.APP_COMM.topics().filter(function (x) { return x.id === id; })[0] : null; return t || { name: '', color: '#CBD5E1' }; }
  function ago(iso) { var m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); if (m < 2) { return 'только что'; } if (m < 60) { return m + ' мин назад'; } if (m < 1440) { return Math.round(m / 60) + ' ч назад'; } var d = Math.round(m / 1440); return d < 30 ? d + ' дн назад' : new Date(iso).toLocaleDateString('ru-RU'); }
  function sideBtn(label, svg, fn) { var b = el('button', 'fd-act'); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = svg; b.addEventListener('click', function (e) { e.stopPropagation(); fn(b); }); return b; }
  /* опасные действия в два касания: первое спрашивает, второе выполняет */
  function twice(b, ask, run) { if (b.getAttribute('data-sure')) { b.removeAttribute('data-sure'); b.classList.remove('sure'); run(); return; } b.setAttribute('data-sure', '1'); b.classList.add('sure'); if (window.APP_SAM) { window.APP_SAM.toast(ask); } window.setTimeout(function () { b.removeAttribute('data-sure'); b.classList.remove('sure'); }, 4000); }
  /* ===== Ролик в ленте =====
     Играет только тот ролик, который сейчас на экране, и только пока открыта сама лента. Сначала без звука (так требует телефон);
     звук включается кнопкой и запоминается до закрытия приложения. Касание ролика — пауза. Сам файл начинает грузиться, только когда карточка показалась. */
  var sound = false, playing = null;
  var SPK = { on: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a7.500 7.500 0 010 11"/></svg>',
    off: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/></svg>' };
  function clip(c, bg, src, poster) {
    var v = el('video'); v.loop = true; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'none'; if (poster) { v.poster = poster; } v.setAttribute('data-src', src);
    bg.appendChild(v); c.classList.add('fd-clip');
    var mark = el('span', 'fd-playmark'); mark.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.500v13l11-6.500z"/></svg>'; c.appendChild(mark);
    var sp = el('button', 'fd-sound'); sp.type = 'button'; sp.innerHTML = SPK.off; sp.setAttribute('aria-label', 'Включить звук');
    sp.addEventListener('click', function (e) { e.stopPropagation(); sound = !sound; paintSound(); if (playing) { playing.muted = !sound; } }); c.appendChild(sp);
    var bar = el('i', 'fd-vbar'); c.appendChild(bar);
    v.addEventListener('timeupdate', function () { if (v.duration) { bar.style.transform = 'scaleX(' + Math.min(1, v.currentTime / v.duration) + ')'; } });
    v.addEventListener('playing', function () { c.classList.add('run'); c.classList.remove('held'); });
    v.addEventListener('pause', function () { c.classList.remove('run'); });
    /* касание картинки: пауза или продолжить. Кнопки и текст под роликом работают как обычно. */
    c.addEventListener('click', function (e) {
      if (e.target.closest('button, a, .fd-text, .fd-side')) { return; }
      if (v.paused) { c.classList.remove('held'); run(v); } else { c.classList.add('held'); v.pause(); }
    });
    if (watch) { watch.observe(c); }
  }
  function paintSound() { Array.prototype.forEach.call(list.querySelectorAll('.fd-sound'), function (b) { b.innerHTML = sound ? SPK.on : SPK.off; b.setAttribute('aria-label', sound ? 'Выключить звук' : 'Включить звук'); }); }
  function run(v) {
    if (playing && playing !== v) { playing.pause(); }
    if (!v.getAttribute('src')) { v.src = v.getAttribute('data-src'); }
    playing = v; v.muted = !sound;
    var p = v.play(); if (p && p.catch) { p.catch(function () { v.muted = true; var q = v.play(); if (q && q.catch) { q.catch(function () { /* телефон не дал начать сам: человек запустит касанием */ }); } }); }
  }
  function quiet() { if (playing) { playing.pause(); } }
  function feedShown() { return !$('feed').hidden && !document.hidden && !document.querySelector('.page:not([hidden])') && !document.getElementById('intro'); }
  var watch = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target.querySelector('video'); if (!v) { return; }
      if (e.isIntersecting && e.intersectionRatio >= 0.600) { if (feedShown() && !e.target.classList.contains('held')) { run(v); } }
      else { v.pause(); if (playing === v) { playing = null; } e.target.classList.remove('held'); }
    });
  }, { root: list, threshold: [0, 0.600] }) : null;
  /* лента скрылась под другой страницей или приложение свернули — ролик молчит; вернулись — продолжает */
  window.setInterval(function () {
    if (!feedShown()) { if (playing && !playing.paused) { playing.pause(); playing.setAttribute('data-wait', '1'); } return; }
    if (playing && playing.paused && playing.getAttribute('data-wait')) { playing.removeAttribute('data-wait'); run(playing); }
  }, 500);
  /* Карточка из фото и видео страницы дела: под ней сразу действие — открыть страницу. */
  function mediaCard(m) {
    var shop = shopsById[m.shop]; if (!shop || (!m.url && !m.vurl)) { return null; }
    var c = card({ key: 'm' + m.id, logo: m.vurl && /-lg\.[a-z0-9]+$/i.test(m.path || '') ? m.shop : '', photo: m.url, video: m.vurl || '', wide: m.w > m.h * 1.150, title: shop.name, tag: 'Дело', gold: true,
      sub: [window.APP_BIZ ? window.APP_BIZ.kindName(shop.kind) : '', shop.city, shop.area].filter(Boolean).join(' · '), body: shop.about || '',
      lines: (shop.items || []).slice(0, 3), buttons: [action('Открыть страницу', function () { fromFeed = true; window.APP_BIZ.view(shop); }, true)] });
    c.classList.add('fd-post', 'fd-media'); if (m.w > m.h * 1.150) { c.classList.add('wide'); }
    return c;
  }
  /* Уходим со страницы объявления или из ленты в чат либо на чью-то страницу. Окно объявления на это время прячется,
     иначе оно остаётся лежать поверх чата; при возврате «назад» оно открывается снова на том же месте. */
  var adHeld = false, adUnder = '';
  function leave() {
    fromFeed = true;
    if (!$('adView').hidden) { adHeld = true; $('adView').hidden = true; adUnder = !$('comm').hidden ? 'comm' : ''; if (adUnder) { $('comm').hidden = true; } }
  }
  /* ссылка, которая открывает приложение сразу на этой публикации */
  function plink(p) { return window.location.href.split('?')[0].split('#')[0] + '?p=' + encodeURIComponent(p.id); }
  function postCard(p) {
    var shop = p.shop ? shopsById[p.shop] : null, man = p.person ? peopleById[p.person] : null; if (!shop && !man) { return null; }
    var size = /_(\d+)x(\d+)\./.exec(p.photo || '') || [0, 3, 4], tp = topic(p.topic), btns = [], isAd = !!p.sub, name = shop ? shop.name : man.name;
    var facts = (p.facts || []).filter(function (x) { return x && x[0] && x[0].charAt(0) !== '_' && x[1] && !(p.topic === 'jobs' && x[0] === 'Район'); }), unit = ((p.facts || []).filter(function (x) { return x && x[0] === '_unit'; })[0] || [])[1] || '';
    /* работа: страна, регион и город — тремя отдельными строками */
    if (p.topic === 'jobs' && isAd) { var hid = function (k) { return ((p.facts || []).filter(function (x) { return x && x[0] === k; })[0] || [])[1] || ''; }, fp = window.APP_PLACE && p.city ? window.APP_PLACE.find(p.city) : null; [['Страна', hid('_country') || (fp ? fp.country : '')], ['Регион', hid('_region') || (fp ? fp.region : '')], ['Город', p.city || '']].forEach(function (x) { if (x[1]) { facts.push(x); } }); }
    var price = typeof p.price === 'number' ? ((unit === 'от' ? 'от ' : '') + String(p.price).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + (p.cur || '') + (unit && unit !== 'от' ? ' ' + unit : '')) : '';
    if (shop) { btns.push(action('Открыть страницу', function () { leave(); window.APP_BIZ.view(shop); }, true)); }
    else if (mine.indexOf(p.id) >= 0 && p.vurl) { btns.push(action('Видео для TikTok', function () { shareVideo(isAd ? (p.title || name) : name, p.vurl, plink(p)); }, true)); }
    else if (mine.indexOf(p.id) < 0) { btns.push(action('Написать', function () { leave(); window.APP_CHAT.openWith(man); }, true)); btns.push(action('Страница', function () { leave(); window.APP_ME.show(man); })); }
    /* товар можно положить в корзину; у своих объявлений кнопки нет */
    var urlOnly = function (s) { s = String(s || ''); return /^https?:/.test(s) && s.length < 400 ? s : ''; };
    var cartBtn = (isAd && mine.indexOf(p.id) < 0 && window.APP_CART) ? window.APP_CART.button(p, shop ? { kind: 'shop', id: shop.id, name: shop.name, photo: urlOnly(shop.url) } : { kind: 'man', id: man.id, name: man.name, photo: urlOnly(man.photo) }) : null;
    if (cartBtn) { btns.splice(Math.min(1, btns.length), 0, cartBtn); }
    /* позвонить по объявлению: кнопка появляется, только если автор принимает звонки от меня */
    if (isAd && mine.indexOf(p.id) < 0 && window.APP_CALL && window.APP_CALL.button) { btns.push(shop ? window.APP_CALL.button('shop', { id: shop.id, name: shop.name, photo: urlOnly(shop.url) }) : window.APP_CALL.button('man', man)); }
    /* артист со Сцены: первой стоит «Пригласить», у своего объявления — «Мои занятые даты» */
    if (STG && STG.is(p)) {
      var own = mine.indexOf(p.id) >= 0;
      btns.forEach(function (b0) { b0.classList.remove('main'); });
      if (own) { btns.unshift(action('Мои занятые даты', function () { STG.dates(p, true); }, true)); }
      else { var fd = action('Свободные даты', function () { STG.dates(p, false, name); }); btns.unshift(fd); var inv = action('Пригласить', function () { STG._man = man || null; STG.invite(p, shop ? { shop: shop } : { man: man }); }, true); inv.classList.add('sg-invite'); btns.unshift(inv); }
    }
    var rateOf = (isAd && window.APP_RATING) ? (shop ? ['shop', shop.id] : (man && man.id ? ['man', man.id] : null)) : null;
    var wideOf = function (f) { var z = /_(\d+)x(\d+)\./.exec(f || ''); return !!z && +z[1] > +z[2] * 1.150; };
    var c = card({ key: p.id, logo: p.vurl && p.shop && (p.facts || []).some(function (x) { return x && x[0] === '_logo'; }) ? p.shop : '', link: plink(p), photo: p.url, video: p.vurl || '', wide: wideOf(p.photo), more: (p.more || []).map(function (x) { return { url: x.url, wide: wideOf(x.file) }; }), title: isAd ? (p.title || tp.name) : name, tag: shop ? 'Дело' : '', gold: !!shop,
      sub: [isAd ? name : '', isAd ? String(p.sub).split(' › ').pop() : tp.name, placeOf(p), ago(p.created_at)].filter(Boolean).join(' · '), price: price, facts: isAd ? facts.slice(0, 8) : null, body: p.body, buttons: btns });
    if (isAd) { c.classList.add('fd-ad'); }
    if (rateOf) { window.APP_RATING.place(c.querySelector('.fd-who'), 'ad', rateOf[0], rateOf[1]); }   // рейтинг продавца рядом с именем
    /* Подпись объявления в ленте: три короткие строки и одна от себя, в левом нижнем углу на полупрозрачной подложке.
       Видео остаётся открытым; полные сведения открываются по нажатию на подпись. */
    if (isAd && p.topic !== 'promo') {
      var cut = function (t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/[\s,.;:·-]+$/, '') + '…' : t; };
      var tx0 = c.querySelector('.fd-text'), cap = el('button', 'fd-cap'); cap.type = 'button'; cap.setAttribute('aria-label', 'Открыть объявление: ' + (p.title || tp.name));
      cap.appendChild(el('b', 'fd-cap-t', cut(p.title || tp.name, 40)));
      cap.appendChild(el('span', 'fd-cap-p', price || 'Цена по договорённости'));
      var skip = { 'Я': 1, 'Кто вы': 1, 'Район': 1, 'Доставка': 1, 'Название': 1 }, head3 = facts.filter(function (x) { return !skip[x[0]] && String(p.title || '').indexOf(x[1]) < 0 && String(x[1]).length <= 22; }).slice(0, 3).map(function (x) { return x[1]; });
      var keyLine = head3.concat([placeOf(p)]).filter(Boolean).join(' · '); if (keyLine) { cap.appendChild(el('span', 'fd-cap-k', keyLine)); }
      if (p.body) { cap.appendChild(el('span', 'fd-cap-n', cut(p.body, 80))); }
      cap.addEventListener('click', function (e) { e.stopPropagation(); if (c.closest('#adBody')) { return; } var full = postCard(p); if (!full) { return; } showAd(full, p); });
      tx0.insertBefore(cap, tx0.firstChild); c.classList.add('has-cap');
    }
    c.classList.add('fd-post'); if (+size[1] > +size[2] * 1.15) { c.classList.add('wide'); }
    var side = c.querySelector('.fd-side');
    c.setAttribute('data-post', p.id); c.setAttribute('data-topic', p.topic || '');
    /* колонка как в TikTok: автор с «+», лайк, комментарии, избранное, поделиться */
    side.textContent = ''; side.classList.add('fd-tt');
    side.appendChild(author(p));
    side.appendChild(sideNum('Нравится', HEART, 'fd-like', function (b) { like(c, p, !b.classList.contains('on')); }));
    side.appendChild(sideNum('Комментарии', BUBBLE, 'fd-cmt', function () { openComments(c, p); }));
    side.appendChild(sideNum('В избранное', FLAG, 'fd-save', function () { keep(c, p); }));
    var sh2 = sideNum('Поделиться', ARROW, 'fd-share', function () { spread(c, p, isAd ? (p.title || tp.name) : name); }); side.appendChild(sh2);
    if (starsOff) { side.querySelector('.fd-like').hidden = true; } if (feedOff) { ['.fd-cmt', '.fd-save', '.fd-follow'].forEach(function (q) { var n = side.querySelector(q); if (n) { n.hidden = true; } }); }
    paintCounts(c); paintFollow(c);
    if (mine.indexOf(p.id) >= 0 && !promoOff) { side.appendChild(sideBtn('Поднять', ROCKET, function () { boostSheet(p); })); }
    if ((p.facts || []).some(function (f) { return f && f[0] === '_promo'; })) { c.classList.add('fd-promo'); }
    if (!p.video && (p.facts || []).some(function (f) { return f && f[0] === '_illus'; })) { var il = el('span', 'fd-illus', 'Иллюстрация · не фото товара'); c.appendChild(il); }
    if (mine.indexOf(p.id) >= 0) {
      side.appendChild(sideBtn('Удалить публикацию', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5"></path></svg>', function (b) {
        twice(b, 'Коснитесь ещё раз, чтобы удалить публикацию.', function () { SRV.removePost(p).then(function () { c.remove(); if (window.APP_SAM) { window.APP_SAM.toast('Публикация удалена.'); } }).catch(function () { if (window.APP_SAM) { window.APP_SAM.toast('Не получилось удалить: нет связи.'); } }); });
      }));
    } else if (!p.sub) {
      side.appendChild(sideBtn('Пожаловаться', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V4M6 5h10l-1.500 3.500L16 12H6"></path></svg>', function (b) {
        twice(b, 'Коснитесь ещё раз, чтобы пожаловаться на публикацию.', function () { SRV.reportPost(p.id, '').then(function () { c.remove(); if (window.APP_SAM) { window.APP_SAM.toast('Спасибо. Вы больше не увидите эту публикацию, мы её проверим.'); } hide(p.id); }).catch(function () { if (window.APP_SAM) { window.APP_SAM.toast('Жалоба не отправилась: нет связи.'); } }); });
      }));
    }
    /* У объявлений флажка жалобы на панели нет. Жалоба остаётся тихой строкой в самом низу страницы объявления: без неё нельзя убирать обман и запрещённое. */
    if (p.sub && mine.indexOf(p.id) < 0) {
      var tx = c.querySelector('.fd-text'), rp = el('button', 'fd-report', 'Пожаловаться на объявление'); rp.type = 'button';
      rp.addEventListener('click', function (e) { e.stopPropagation(); twice(rp, 'Коснитесь ещё раз, чтобы пожаловаться на объявление.', function () { SRV.reportPost(p.id, '').then(function () { c.remove(); if (window.APP_SAM) { window.APP_SAM.toast('Спасибо. Вы больше не увидите это объявление, мы его проверим.'); } hide(p.id); if (!$('adView').hidden && !$('adBody').firstChild) { $('adView').hidden = true; } }).catch(function () { if (window.APP_SAM) { window.APP_SAM.toast('Жалоба не отправилась: нет связи.'); } }); }); });
      if (tx) { tx.appendChild(rp); }
    }
    return c;
  }
  /* ================= страница объявления ================= */
  var simSrc = null;
  function isWeb() { return document.documentElement.classList.contains('web'); }
  function showAd(c, p) { var b = $('adBody'); b.textContent = ''; b.appendChild(c); if (isWeb() && p && p.sub) { dress(c, p); } $('adView').hidden = false; b.scrollTop = 0; }
  /* На ноутбуке: слева фото с миниатюрами, описание, характеристики и похожие объявления; справа цена, продавец и кнопки — они всегда на виду */
  function dress(c, p) {
    var tx = c.querySelector('.fd-text'), side = c.querySelector('.fd-side'), ph = c.querySelector('.fd-photo'), C = window.APP_COMM; if (!tx || !C) { return; }
    var shop = p.shop ? shopsById[p.shop] : null, man = p.person ? peopleById[p.person] : null, who = shop || man || {}, own = mine.indexOf(p.id) >= 0;
    var parts = String(p.sub).split(' › '), g = C.groups().filter(function (x) { return x.id === p.topic; })[0], cm = g ? g.s.filter(function (x) { return x.n === parts[0]; })[0] : null, su = cm ? cm.u.filter(function (x) { return x.n === parts[1]; })[0] : null;
    var pic = function () { return (cm && su && C.pic.sub(cm, su)) || (cm && C.pic.com(cm)) || (g ? 'img/tiles/' + g.id + '-1.webp' : ''); };
    c.classList.add('ad-web');
    /* путь: назад и разделы, по которым можно уйти на соседние объявления */
    var cr = el('nav', 'adw-cr'); cr.setAttribute('aria-label', 'Где это объявление'); var bk = el('button', 'adw-back', '‹ Назад'); bk.type = 'button'; bk.id = 'adwBack'; bk.addEventListener('click', function () { $('adClose').click(); }); cr.appendChild(bk);
    var hop = function (a, b2) { return function () { if (window.APP_WEB) { window.APP_WEB.go('new'); } C.shelf(p.topic, a, b2); }; };
    if (g) { [[g.n, hop()], [parts[0], hop(parts[0])], [parts[1], hop(parts[0], parts[1])]].forEach(function (x, i) { if (!x[0] || (i === 1 && !cm) || (i === 2 && !su)) { return; } if (i) { cr.appendChild(el('i', '', '›')); } var b3 = el('button', 'adw-crumb', x[0]); b3.type = 'button'; b3.addEventListener('click', x[1]); cr.appendChild(b3); }); }
    var L = el('div', 'adw-l'), R = el('aside', 'adw-r'), box = el('div', 'adw-ph');
    /* фото нет — честная картинка раздела с подписью, а не пустое место */
    if (!ph) { ph = el('div', 'fd-photo adw-ill'); var im0 = el('img'); im0.alt = ''; im0.src = pic(); ph.appendChild(im0); ph.appendChild(el('span', 'adw-illn', 'Картинка раздела · продавец не добавил фото')); }
    box.appendChild(ph); ['.fd-count', '.fd-illus', '.fd-sound'].forEach(function (q) { var n = c.querySelector(q); if (n && n.parentNode === c) { box.appendChild(n); } }); L.appendChild(box);
    var strip = ph.querySelector('.fd-strip');
    if (strip) {
      var n = strip.children.length, at = function () { return Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)); }, to = function (i) { strip.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * strip.clientWidth, behavior: 'smooth' }); };
      var th = el('div', 'adw-th'); th.id = 'adwThumbs'; th.setAttribute('aria-label', 'Фотографии');
      Array.prototype.forEach.call(strip.children, function (sl, i) { var f = sl.querySelector('img.fg, video'), b4 = el('button', i ? '' : 'on'); b4.type = 'button'; b4.setAttribute('aria-label', 'Фото ' + (i + 1) + ' из ' + n); var t = el('img'); t.alt = ''; t.loading = 'lazy'; t.src = (f && (f.poster || f.src)) || p.url || ''; b4.appendChild(t); b4.addEventListener('click', function () { to(i); }); th.appendChild(b4); });
      var arrow = function (d, label, path) { var a = el('button', 'adw-ar ' + (d < 0 ? 'l' : 'r')); a.type = 'button'; a.setAttribute('aria-label', label); a.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>'; a.addEventListener('click', function (e) { e.stopPropagation(); to(at() + d); }); box.appendChild(a); return a; };
      var aL = arrow(-1, 'Предыдущее фото', 'M15 5l-7 7 7 7'), aR = arrow(1, 'Следующее фото', 'M9 5l7 7-7 7'), sync = function () { var k = at(); aL.disabled = k <= 0; aR.disabled = k >= n - 1; Array.prototype.forEach.call(th.children, function (b5, i) { b5.classList.toggle('on', i === k); }); };
      strip.addEventListener('scroll', function () { window.requestAnimationFrame(sync); }, { passive: true }); sync(); L.appendChild(th); c._step = function (d) { to(at() + d); };
    }
    var sect = function (title, node, id) { var s2 = el('section', 'adw-sec'); if (id) { s2.id = id; } s2.appendChild(el('h3', '', title)); s2.appendChild(node); L.appendChild(s2); return s2; };
    var body = tx.querySelector('.fd-body'), facts = tx.querySelector('.fd-facts'); if (body) { sect('Описание', body); }
    if (facts) { sect('Характеристики', facts, 'adwFacts'); }
    /* похожие: сначала с той же полки, потом из того же сообщества */
    var seen2 = {}, gone = hidden(), pre = parts[0] + ' › ', sim = (simSrc || []).concat(Object.keys(postsById).map(function (k) { return postsById[k]; })).filter(function (x) { if (!x || !x.sub || x.id === p.id || seen2[x.id] || x.topic !== p.topic || gone.indexOf(x.id) >= 0 || !(x.shop ? shopsById[x.shop] : peopleById[x.person])) { return false; } seen2[x.id] = 1; return x.sub === p.sub || String(x.sub).indexOf(pre) === 0; });
    sim.sort(function (a, b6) { return (b6.sub === p.sub) - (a.sub === p.sub); }); sim = sim.slice(0, 4);
    if (sim.length) {
      var gr = el('div', 'adw-sim'); sim.forEach(function (x) { var b7 = el('button', 'adw-sc'); b7.type = 'button'; var i2 = el('img'); i2.alt = ''; i2.loading = 'lazy'; i2.src = x.url || pic(); b7.appendChild(i2); var t2 = el('span'); t2.appendChild(el('strong', '', x.title || 'Объявление')); var pr = window.APP_FEED.price(x); t2.appendChild(el('b', pr ? '' : 'none', pr || 'Цена по договорённости')); t2.appendChild(el('small', '', [placeOf(x), ago(x.created_at)].filter(Boolean).join(' · '))); b7.appendChild(t2); b7.addEventListener('click', function () { var c2 = postCard(x); if (c2) { showAd(c2, x); } }); gr.appendChild(b7); });
      sect('Похожие объявления', gr, 'adwSim');
    }
    /* справа: название, цена, продавец, кнопки */
    var price = tx.querySelector('.fd-price'), sub = tx.querySelector('.fd-sub'), btns = tx.querySelector('.fd-btns'), rep = tx.querySelector('.fd-report'), cap = tx.querySelector('.fd-cap'); if (cap) { cap.remove(); }
    if (!price) { price = el('div', 'fd-price none', 'Цена по договорённости'); } if (sub) { sub.textContent = [placeOf(p), ago(p.created_at)].filter(Boolean).join(' · '); }
    var wh = tx.querySelector('.fd-who'); tx.insertBefore(price, wh.nextSibling);
    var sel = el('div', 'adw-seller'), sb = el('button', 'adw-who'); sb.type = 'button'; sb.id = 'adwWho'; var av = el('span', 'adw-ava' + (shop ? ' biz' : '')); if (/^(https?:|data:)/.test(who.photo || '')) { var ai = el('img'); ai.alt = ''; ai.src = who.photo; av.appendChild(ai); } else { av.textContent = String(who.name || '?').charAt(0).toUpperCase(); } sb.appendChild(av);
    var st = el('span', 'adw-wt'); st.appendChild(el('strong', '', who.name || 'Продавец')); st.appendChild(el('small', '', own ? 'Это ваше объявление' : (shop ? 'Бизнес-страница' : (who.handle ? '@' + who.handle : 'Продавец')))); sb.appendChild(st); sb.appendChild(el('i', '', '›')); sb.title = 'Открыть страницу';
    sb.addEventListener('click', function () { var a2 = side && side.querySelector('.fd-ava'); if (a2) { a2.click(); } }); sel.appendChild(sb);
    var fo = side && side.querySelector('.fd-follow'); if (fo && !fo.hidden && !own) { var fb2 = el('button', 'adw-fol', 'Подписаться'); fb2.type = 'button'; fb2.id = 'adwFol'; fb2.addEventListener('click', function () { fo.click(); fb2.textContent = 'Вы подписаны'; fb2.disabled = true; }); sel.appendChild(fb2); }
    if (btns) { Array.prototype.forEach.call(btns.children, function (x) { if (x.textContent === 'Страница') { x.remove(); } }); } tx.insertBefore(sel, btns || rep || null);
    if (side) { side.classList.add('adw-acts'); var T = { 'fd-like': 'Нравится', 'fd-cmt': 'Отзывы', 'fd-save': 'В избранное', 'fd-share': 'Поделиться' }; Array.prototype.forEach.call(side.querySelectorAll('.fd-act'), function (b8) { Object.keys(T).forEach(function (k) { if (b8.classList.contains(k)) { b8.setAttribute('data-t', T[k]); } }); }); tx.insertBefore(side, rep || null); }
    if (!own) { var tip = el('p', 'adw-tip', 'Платите продавцу напрямую, когда увидели товар. Не переводите предоплату незнакомым людям.'); tx.insertBefore(tip, rep || null); }
    R.appendChild(tx); c.appendChild(cr); c.appendChild(L); c.appendChild(R);
  }
  document.addEventListener('keydown', function (e) {
    if (!isWeb() || $('adView').hidden || e.ctrlKey || e.metaKey || e.altKey) { return; } var t = e.target, c = $('adBody').firstChild; if (!c || !c.classList.contains('ad-web') || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) { return; }
    if (document.querySelector('.fv:not([hidden]), #fdSheet:not([hidden]), #fdPop:not([hidden]), .cartp:not([hidden]), .call:not([hidden]):not(.mini)') || document.documentElement.classList.contains('ws-open')) { return; }
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && c._step) { e.preventDefault(); c._step(e.key === 'ArrowRight' ? 1 : -1); } else if (e.key === 'Escape') { e.preventDefault(); $('adClose').click(); }
  });
  function hidden() { return load('feed.hidden', []); }
  function hide(id) { var h = hidden(); h.push(id); save('feed.hidden', h.slice(-200)); }

  /* дела и люди идут вперемешку, чтобы лента не была одним списком */
  function mix(a, b) { var out = [], i = 0; while (i < a.length || i < b.length) { if (i < a.length) { out.push(a[i]); } if (i < b.length) { out.push(b[i]); } i += 1; } return out; }
  function draw(data) {
    list.textContent = '';
    shopsById = {}; peopleById = {}; data.shops.forEach(function (x) { shopsById[x.id] = x; }); data.people.concat(data.postPeople || []).forEach(function (x) { peopleById[x.id] = x; });
    if (data.me) { peopleById[data.me.id] = data.me; }
    mine = data.mine || []; canPost = !!data.posts; $('fdNew').hidden = !canPost;
    var gone = hidden(); postsById = {}; (data.posts || []).forEach(function (x) { postsById[x.id] = x; });
    /* сначала публикации, потом страницы для работы, у которых публикаций в ленте нет */
    var seen = {}; (data.posts || []).forEach(function (x) { if (x.shop) { seen[x.shop] = 1; } });
    var liked = load('feed.likes', {}), H6 = 6 * 3600000;
    pool = (data.posts || []).filter(function (x) { return gone.indexOf(x.id) < 0; }).map(function (x) {
      var c = postCard(x); if (!c) { return null; }
      var promo = (x.facts || []).some(function (f) { return f && (f[0] === '_promo' || f[0] === '_old'); });
      return { el: c, id: x.id, p: x, topic: x.topic, person: x.person, shopId: x.shop, promo: promo, stage: !!STG && STG.is(x), skind: STG ? STG.kind(x) : '', v: !!x.vurl, bare: !!x.sub && !x.vurl && (!x.url || (x.facts || []).some(function (f) { return f && f[0] === '_illus'; })) && !promo && mine.indexOf(x.id) < 0, t: new Date(x.created_at).getTime() + Math.min(liked[x.topic] || 0, 5) * H6 };
    }).filter(Boolean).sort(function (a, b) { return b.t - a.t; });
    /* фото и видео со страниц дел встают в ленту по времени вместе с публикациями */
    (data.media || []).forEach(function (m) { var mc = mediaCard(m); if (mc) { seen[m.shop] = 1; pool.push({ el: mc, topic: '', shopId: m.shop, v: !!m.vurl, t: new Date(m.created_at).getTime() }); } });
    pool.sort(function (a, b) { return (b.t || 0) - (a.t || 0); });
    data.shops.filter(function (x) { return !seen[x.id]; }).forEach(function (x) { pool.push({ el: shopCard(x), topic: '', shopId: x.id }); });
    cityPeople = data.people || []; people = (cityPeople.length || maybe.length) ? peopleCard(cityPeople) : null;
    if (SRV.peopleMaybe && !maybeAsked) { maybeAsked = true; SRV.peopleMaybe().then(function (l) { maybe = l || []; if (maybe.length) { people = peopleCard(cityPeople); if (tab === 'all' && !savedMode) { render(); } } }, function () { /* без файла 88 остаются люди города */ }); }
    tabs(); render(); loadCounts(); loadMine(); if (tab === 'friends') { loadFriends(); }
    openLinked();
  }
  /* Человек пришёл по ссылке на публикацию (?p=…), например из описания ролика в TikTok: открываем её сразу. */
  var linked = (/[?&]p=([A-Za-z0-9_-]{4,60})/.exec(window.location.search) || [])[1] || '';
  function openLinked() {
    if (!linked) { return; }
    var id = linked, p = postsById[id]; linked = '';
    try { window.history.replaceState(null, '', window.location.pathname); } catch (e) { /* не страшно */ }
    if (!p) { if (window.APP_SAM) { window.APP_SAM.toast('Этой публикации уже нет. Посмотрите другие в ленте.'); } return; }
    var c = postCard(p); if (!c) { return; }
    showAd(c, p);
  }
  /* ---------- вкладки: Друзья · Подписки · Для вас · Акции, флажок «Избранное» ---------- */
  var pool = [], people = null, tab = load('feed.tab', 'all'), savedMode = false, follows = { people: [], shops: [] }, friends = [], saves = [], feedOff = false;
  if (['friends', 'subs', 'all', 'stage', 'promo'].indexOf(tab) < 0) { tab = 'all'; }
  var STG = window.APP_STAGE;
  var SHORT = { food: 'Еда', grocery: 'Продукты', malls: 'Торговые центры', clothes: 'Одежда', beauty: 'Красота', health: 'Здоровье', home: 'Дом', tech: 'Техника', build: 'Стройка', masters: 'Мастера', auto: 'Авто', realty: 'Недвижимость', gifts: 'Подарки', services: 'Услуги', sport: 'Спорт', fun: 'Развлечения', kids: 'Дети', jobs: 'Работа', travel: 'Путешествия', biz: 'Для дела', pets: 'Животные', neighbors: 'Соседи', life: 'Город' };
  /* интересы из страницы человека («спорт», «машины») превращаются в темы ленты */
  var WORDS = { auto: /маш|авто|car|руль/i, sport: /спорт|футбол|бег|фитнес|тенн|бокс/i, food: /еда|кух|готов|плов|ресторан|кафе/i, beauty: /красот|макияж|ногт|маник|бьюти/i, clothes: /одежд|мод|стил/i, travel: /путеш|туризм|поезд/i, realty: /недвиж|квартир|дом/i, tech: /техн|гаджет|телефон|комп/i, kids: /дет|учёб|учеб|школ/i, pets: /живот|собак|кош|кот/i, fun: /развлеч|кино|музык|игр/i, jobs: /работ|ваканс/i };
  function interests() {
    var tags = ((load('me.profile', {}) || {}).tags || []).join(' '), out = [];
    Object.keys(WORDS).forEach(function (k) { if (WORDS[k].test(tags)) { out.push(k); } });
    var lk = load('feed.likes', {}); Object.keys(lk).sort(function (a, b) { return lk[b] - lk[a]; }).slice(0, 3).forEach(function (k) { if (lk[k] > 0 && out.indexOf(k) < 0) { out.push(k); } });
    return out;
  }
  function inTab(x) {
    if (savedMode) { return !!x.id && saves.indexOf(x.id) >= 0; }
    if (tab === 'all') { return true; }
    if (tab === 'promo') { return !!x.promo; }
    if (tab === 'stage') { return !!x.stage && (!STG.filter() || x.skind === STG.filter()); }
    if (tab === 'friends') { return !!x.person && friends.indexOf(x.person) >= 0; }
    if (tab === 'subs') { var t = interests(); return (!!x.person && follows.people.indexOf(x.person) >= 0) || (!!x.shopId && follows.shops.indexOf(x.shopId) >= 0) || (!!x.id && t.indexOf(x.topic) >= 0); }
    return true;
  }
  function tabs() {
    Array.prototype.forEach.call($('fdTabs').children, function (b) { var on = !savedMode && b.getAttribute('data-tab') === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $('fdTabs').classList.toggle('dim', savedMode); $('fdSaved').classList.toggle('on', savedMode); $('fdSaved').setAttribute('aria-pressed', savedMode ? 'true' : 'false');
  }
  Array.prototype.forEach.call($('fdTabs').children, function (b) { b.addEventListener('click', function () { tab = b.getAttribute('data-tab'); save('feed.tab', tab); savedMode = false; tabs(); render(); list.scrollTop = 0; if (tab === 'friends') { loadFriends(); } if (tab === 'stage' && STG) { STG.intro(); } }); });
  $('fdSaved').addEventListener('click', function () { savedMode = !savedMode; tabs(); render(); list.scrollTop = 0; });
  $('fdFind').addEventListener('click', function () { go('find'); });
  function render() {
    quiet(); playing = null; list.textContent = '';
    if (STG) { var sb = $('fdStage'); if (!sb) { sb = el('div', 'fd-stagebar'); sb.id = 'fdStage'; $('feed').appendChild(sb); } STG.bar(sb, tab === 'stage' && !savedMode, function () { render(); list.scrollTop = 0; }); }
    var grid = isWeb() && savedMode; list.classList.toggle('fd-savedgrid', grid); if (grid) { drawSaved(); return; }
    var shown = pool.filter(inTab);
    /* «Для вас»: люди идут в ленту за видео. Сначала всё с видео, потом остальное. Объявление без своего фото и видео (в том числе с картинкой раздела) в ленту
       не попадает: оно стоит на своей полке в каталоге и находится поиском. */
    if (tab === 'all' && !savedMode) { shown = shown.filter(function (x) { return !x.bare; }); shown = shown.filter(function (x) { return x.v; }).concat(shown.filter(function (x) { return !x.v; })); }
    var items = shown.map(function (x) { return x.el; });
    if (tab === 'all' && !savedMode && people) { items.splice(Math.min(2, items.length), 0, people); }
    if (!items.length) { list.appendChild(pool.length || tab !== 'all' || savedMode ? emptyTab() : emptyCard()); return; }
    items.forEach(function (c) { list.appendChild(c); });
    list.appendChild(endCard()); paintSound();
  }
  /* Избранное на ноутбуке: не лента по одной карточке, а страница плиткой — видно всё сразу, лишнее убирается одним нажатием */
  var svKind = 'all';
  function drawSaved() {
    var all = pool.filter(function (x) { return x.p && x.id && saves.indexOf(x.id) >= 0; }).map(function (x) { return x.p; }), ads = all.filter(function (p) { return !!p.sub; }), C = window.APP_COMM;
    if (svKind === 'ads' && !ads.length || svKind === 'posts' && ads.length === all.length) { svKind = 'all'; }
    var box = el('div', 'sv'); box.id = 'svPage'; var top = el('div', 'sv-top'), tt = el('div', 'sv-tt'); 
    var n = all.length, d = n % 10, h = n % 100; tt.appendChild(el('p', '', n ? n + ' ' + (d === 1 && h !== 11 ? 'сохранённая публикация' : (d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'сохранённые публикации' : 'сохранённых публикаций')) : 'То, что вы отметили флажком')); top.appendChild(tt);
    if (ads.length && ads.length < all.length) { var ch = el('div', 'sv-chips'); [['all', 'Все', all.length], ['ads', 'Объявления', ads.length], ['posts', 'Публикации', all.length - ads.length]].forEach(function (k) { var b = el('button', 'sv-chip' + (svKind === k[0] ? ' on' : ''), k[1] + ' · ' + k[2]); b.type = 'button'; b.setAttribute('data-k', k[0]); b.setAttribute('aria-pressed', svKind === k[0] ? 'true' : 'false'); b.addEventListener('click', function () { svKind = k[0]; render(); }); ch.appendChild(b); }); top.appendChild(ch); }
    box.appendChild(top);
    if (!n) {
      var e = el('div', 'sv-none'); e.innerHTML = '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v17l-6-4-6 4z"/></svg>'; e.appendChild(el('strong', '', 'Здесь пока пусто')); e.appendChild(el('p', '', 'Нажмите «В избранное» у объявления или флажок у публикации в Ленте. Сохранённое появится здесь, чтобы вернуться к нему позже.'));
      var bs = el('div', 'sv-none-b'), b1 = el('button', 'pf-main', 'Смотреть объявления'); b1.type = 'button'; b1.id = 'svToAds'; b1.addEventListener('click', function () { if (window.APP_WEB) { window.APP_WEB.go('new'); } }); var b2 = el('button', 'pf-ghost', 'Открыть Ленту'); b2.type = 'button'; b2.id = 'svToFeed'; b2.addEventListener('click', function () { if (window.APP_WEB) { window.APP_WEB.go('feed'); } }); bs.appendChild(b1); bs.appendChild(b2); e.appendChild(bs); box.appendChild(e); list.appendChild(box); return;
    }
    var g = el('div', 'sv-grid'); g.id = 'svGrid';
    all.filter(function (p) { return svKind === 'all' || (svKind === 'ads') === !!p.sub; }).forEach(function (p) {
      var c = el('div', 'sv-card'), o = el('button', 'sv-o'); o.type = 'button'; o.setAttribute('data-id', p.id); var ph = el('span', 'sv-ph'), src = p.url || '';
      if (!src && p.sub && C) { var parts = String(p.sub).split(' › '), gg = C.groups().filter(function (x) { return x.id === p.topic; })[0], cm = gg ? gg.s.filter(function (x) { return x.n === parts[0]; })[0] : null, su = cm ? cm.u.filter(function (x) { return x.n === parts[1]; })[0] : null; src = (cm && su && C.pic.sub(cm, su)) || (cm && C.pic.com(cm)) || ''; if (src) { ph.classList.add('ill'); } }
      if (src) { var im = el('img'); im.alt = ''; im.loading = 'lazy'; im.src = src; ph.appendChild(im); } else { ph.classList.add('txt'); ph.textContent = String(p.body || p.title || '').slice(0, 120); }
      o.appendChild(ph); var t = el('span', 'sv-t'); t.appendChild(el('strong', '', p.title || String(p.body || 'Публикация').slice(0, 60))); var pr = window.APP_FEED.price(p); if (p.sub) { t.appendChild(el('b', pr ? '' : 'none', pr || 'Цена по договорённости')); }
      var who = (p.shop ? shopsById[p.shop] : peopleById[p.person]) || {}; t.appendChild(el('small', '', [who.name, placeOf(p), ago(p.created_at)].filter(Boolean).join(' · '))); o.appendChild(t);
      o.addEventListener('click', function () { var c2 = postCard(p); if (c2) { showAd(c2, p); } }); c.appendChild(o);
      var x = el('button', 'sv-x'); x.type = 'button'; x.title = 'Убрать из избранного'; x.setAttribute('aria-label', 'Убрать из избранного'); x.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      x.addEventListener('click', function () { x.disabled = true; window.APP_FEED.unsave(p.id); }); c.appendChild(x); g.appendChild(c);
    });
    box.appendChild(g); list.appendChild(box);
  }
  function emptyTab() {
    var T = savedMode ? ['Избранное пока пусто', 'Нажмите на флажок справа у публикации — она сохранится здесь.']
      : tab === 'friends' ? ['Здесь публикации друзей', 'Друзья — это люди, с которыми вы переписывались или которых закрепили. Найдите знакомых в разделе «Чаты».']
      : tab === 'subs' ? ['Здесь ваши подписки и интересы', 'Нажмите «+» на фото автора, чтобы подписаться. А интересы — спорт, машины — укажите на своей странице.']
      : tab === 'stage' ? (STG && STG.filter() ? ['Здесь пока никого', 'В этом виде артистов ещё нет. Посмотрите «Все» или выйдите первым.'] : ['Сцена открывается', 'Здесь будут артисты города: певцы, музыканты, ведущие, шоу. Вы артист? Выйдите первым — вас увидят все, кто готовит праздник.'])
      : tab === 'promo' ? ['Акций пока нет', 'Здесь будут скидки и распродажи от магазинов и мастеров города.'] : ['Здесь пока пусто', 'Станьте первым: ваша публикация будет здесь наверху.'];
    var btns = [];
    if (tab === 'friends' && !savedMode) { btns.push(action('Чаты', function () { go('chats'); }, true)); }
    if (tab === 'subs' && !savedMode) { btns.push(action('Указать интересы', function () { fromFeed = true; go('me'); if (window.APP_ME && window.APP_ME.edit) { window.APP_ME.edit(); } }, true)); }
    if (tab === 'stage' && !savedMode && STG && canPost) { btns.push(action('Выйти на Сцену', function () { STG.join(); }, true)); }
    if (savedMode || tab === 'all') { if (canPost) { btns.push(action('Опубликовать', function () { close(); window.APP_ADS.open(); }, true)); } }
    var c = card({ key: 'empty-' + tab + savedMode, title: T[0], body: T[1], buttons: btns }); c.classList.add('fd-emptytab'); var sd = c.querySelector('.fd-side'); if (sd) { sd.remove(); } return c;
  }
  /* Честный конец ленты: показали всё новое — так и говорим, без бесконечной прокрутки. */
  function endCard() {
    var c = card({ key: 'end', title: 'Вы посмотрели всё новое', body: 'Загляните позже — здесь появится свежее. А пока можно поделиться своим.',
      buttons: canPost ? [action('Опубликовать', function () { close(); window.APP_ADS.open(); }, true), action('Объявления', function () { go('new'); })] : [action('Объявления', function () { go('new'); }, true)] });
    c.classList.add('fd-endcard'); var s = c.querySelector('.fd-side'); if (s) { s.remove(); } return c;
  }
  function loadFriends() {
    if (!ONLINE || !SRV.chats) { return; }
    SRV.chats().then(function (l) {
      var ids = l.map(function (c) { return c.other && c.other.id; }).filter(Boolean);
      (load('me.saved', []) || []).forEach(function (x) { if (x.id && ids.indexOf(x.id) < 0) { ids.push(x.id); } });
      var ch = ids.join() !== friends.join(); friends = ids; if (ch && tab === 'friends' && !savedMode) { render(); }
    }).catch(function () { /* без связи друзей не видно */ });
  }
  function loadMine() {
    if (!ONLINE || !SRV.myFollows) { return; }
    Promise.all([SRV.myFollows().catch(function () { return null; }), SRV.mySaves().catch(function () { return null; })]).then(function (r) {
      if (r[0]) { follows = r[0]; } if (r[1]) { saves = r[1]; }
      pool.forEach(function (x) { paintFollow(x.el); });
      if (tab !== 'all' || savedMode) { render(); }
    });
  }
  /* ---------- правая колонка: автор, лайк, комментарии, избранное, поделиться ---------- */
  var HEART = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.700 7.900 3.800 4.500 7.200 4.500c2 0 3.500 1.100 4.800 2.800 1.300-1.700 2.800-2.800 4.800-2.800 3.400 0 5.500 3.400 4.400 6.600C19.500 15.900 12 20.500 12 20.500z"></path></svg>';
  var BUBBLE = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.500c4.900 0 8.500 3.300 8.500 7.400s-3.600 7.400-8.500 7.400c-1 0-2-.1-2.900-.4L4.500 20l1.200-3.700C4.300 15 3.500 13.100 3.500 10.900 3.500 6.800 7.100 3.500 12 3.500z"></path><path d="M8.500 11h.01M12 11h.01M15.500 11h.01" stroke-width="2.600" stroke-linecap="round"></path></svg>';
  var FLAG = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.500h12v17.500l-6-4-6 4z"></path></svg>';
  var ARROW = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M13.500 5v4C7 9 4 13 3.500 19c2-3 5-4.500 10-4.500V19l7-7z"></path></svg>';
  var counts = {}, stars = {};
  function num(n) { n = +n || 0; return n >= 1000 ? (Math.round(n / 100) / 10 + ' тыс.').replace('.', ',') : (n ? String(n) : ''); }
  function sideNum(label, svg, cls, fn) { var b = sideBtn(label, svg, fn); b.classList.add('fd-k', cls); b.appendChild(el('span', 'fd-n', '')); return b; }
  function author(p) {
    var shop = p.shop ? shopsById[p.shop] : null, man = p.person ? peopleById[p.person] : null, who = shop || man || {};
    var b = el('button', 'fd-ava'); b.type = 'button'; b.setAttribute('aria-label', 'Страница автора: ' + (who.name || ''));
    if (who.photo) { var im = el('img'); im.src = who.photo; im.alt = ''; b.appendChild(im); } else { b.appendChild(el('span', '', String(who.name || '?').charAt(0).toUpperCase())); }
    b.addEventListener('click', function (e) { e.stopPropagation(); leave(); if (shop) { window.APP_BIZ.view(shop); } else if (man) { window.APP_ME.show(man); } });
    var plus = el('button', 'fd-follow'); plus.type = 'button'; plus.setAttribute('aria-label', 'Подписаться'); plus.textContent = '+';
    plus.addEventListener('click', function (e) { e.stopPropagation(); doFollow(p, true); });
    var w = el('div', 'fd-avawrap'); w.appendChild(b); w.appendChild(plus); return w;
  }
  function isMineAuthor(p) { var me = load('me.profile', {}) || {}; return mine.indexOf(p.id) >= 0 || (p.person && me.id && p.person === me.id); }
  function followed(p) { return p.shop ? follows.shops.indexOf(p.shop) >= 0 : follows.people.indexOf(p.person) >= 0; }
  function paintFollow(c) { var id = c.getAttribute('data-post'), p = id ? postsById[id] : null, f = c.querySelector('.fd-follow'); if (!p || !f) { return; } f.hidden = feedOff || isMineAuthor(p) || followed(p); }
  function doFollow(p, put) {
    if (feedOff) { toast('Подписки включатся после обновления базы.'); return; }
    var kind = p.shop ? 'shop' : 'person', id = p.shop || p.person, key = p.shop ? 'shops' : 'people';
    follows[key] = follows[key].filter(function (x) { return x !== id; }); if (put) { follows[key].push(id); }
    pool.forEach(function (x) { paintFollow(x.el); }); if (put) { toast('Вы подписались. Новые публикации — во вкладке «Подписки».'); }
    SRV.follow(kind, id, put).catch(function (e) { follows[key] = follows[key].filter(function (x) { return x !== id; }); pool.forEach(function (x) { paintFollow(x.el); }); toast(e && e.noFn ? 'Подписки включатся после обновления базы.' : 'Не получилось: нет связи.'); });
  }
  function toast(t) { if (window.APP_SAM) { window.APP_SAM.toast(t); } }
  function paintCounts(c) {
    var id = c.getAttribute('data-post'), k = counts[id] || {}, s = stars[id] || {};
    var likes = k.likes !== undefined ? k.likes : (s.n || 0), liked = k.likes !== undefined ? k.liked : !!s.mine;
    var set = function (cls, n, on) { var b = c.querySelector('.' + cls); if (!b) { return; } b.querySelector('.fd-n').textContent = num(n); if (on !== undefined) { b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } };
    set('fd-like', likes, liked); set('fd-cmt', k.comments || 0); set('fd-save', k.saves || 0, k.saved !== undefined ? k.saved : saves.indexOf(id) >= 0); set('fd-share', k.shares || 0);
  }
  function hideExtra(hideLike) { Array.prototype.forEach.call(document.querySelectorAll('.fd-cmt, .fd-save, .fd-share-n, .fd-follow'), function (b) { b.hidden = true; }); if (hideLike) { Array.prototype.forEach.call(document.querySelectorAll('.fd-like'), function (b) { b.hidden = true; }); } }
  function loadCounts() {
    var ids = pool.map(function (x) { return x.id; }).filter(Boolean); if (!ONLINE || !ids.length || !SRV.postCounts) { return; }
    loadPromos(ids);
    SRV.postCounts(ids).then(function (r) {
      if (r !== null) { counts = r; pool.forEach(function (x) { if (x.id) { paintCounts(x.el); } }); return; }
      /* 14-feed.txt ещё не выполнен: лайки берём из 13-post-stars.txt, остальное прячем */
      feedOff = true; hideExtra(false);
      return SRV.postStars(ids).then(function (st) { if (st === null) { starsOff = true; hideExtra(true); return; } stars = st; pool.forEach(function (x) { if (x.id) { paintCounts(x.el); } }); });
    }).catch(function () { /* без связи числа просто не видны */ });
  }
  var starsOff = false;
  function burst(c) { var b = el('span', 'fd-burst'); b.innerHTML = HEART; c.appendChild(b); window.setTimeout(function () { b.remove(); }, 900); }
  function bump(id, field, flag, put) { var k = counts[id] = counts[id] || { likes: (stars[id] || {}).n || 0, liked: !!(stars[id] || {}).mine, saves: 0, saved: false, shares: 0, comments: 0 }; k[field] = Math.max(0, (k[field] || 0) + (put ? 1 : -1)); if (flag) { k[flag] = put; } return k; }
  function like(c, p, put) {
    if (starsOff) { toast('Лайки включатся после обновления базы.'); return; }
    var k = counts[p.id] || { liked: !!(stars[p.id] || {}).mine }; if (!!k.liked === put) { if (put) { burst(c); } return; }
    bump(p.id, 'likes', 'liked', put); paintCounts(c); if (put) { burst(c); }
    var lk = load('feed.likes', {}); lk[p.topic] = Math.max(0, (lk[p.topic] || 0) + (put ? 1 : -1)); save('feed.likes', lk);
    SRV.starPost(p.id, put).then(function (n) { if (typeof n === 'number') { counts[p.id].likes = n; paintCounts(c); } }).catch(function (e) {
      bump(p.id, 'likes', 'liked', !put); paintCounts(c); if (e && e.noFn) { starsOff = true; hideExtra(true); } toast(e && e.noFn ? 'Лайки включатся после обновления базы.' : 'Лайк не сохранился: нет связи.');
    });
  }
  function keep(c, p) {
    if (feedOff) { toast('Избранное включится после обновления базы.'); return; }
    var put = saves.indexOf(p.id) < 0; saves = put ? [p.id].concat(saves) : saves.filter(function (x) { return x !== p.id; });
    bump(p.id, 'saves', 'saved', put); paintCounts(c); toast(put ? 'Сохранено в избранное — флажок вверху справа.' : 'Убрано из избранного.');
    SRV.savePost(p.id, put).then(function (n) { if (typeof n === 'number') { counts[p.id].saves = n; paintCounts(c); } }).catch(function (e) {
      saves = !put ? [p.id].concat(saves) : saves.filter(function (x) { return x !== p.id; }); bump(p.id, 'saves', 'saved', !put); paintCounts(c); toast(e && e.noFn ? 'Избранное включится после обновления базы.' : 'Не сохранилось: нет связи.');
    });
  }
  /* «Поделиться»: сверху друзья и собеседники из DaiFu, одно касание — и публикация у человека в чате.
     Ниже — отправка в другие приложения: ролик уходит файлом, чтобы выложить его в TikTok. */
  var sendBox = null;
  function sendSheet(p, title, url) {
    if (!sendBox) { sendBox = el('div', 'fd-send'); sendBox.id = 'fdSend'; sendBox.hidden = true; document.body.appendChild(sendBox); sendBox.addEventListener('click', function (e) { if (e.target === sendBox) { sendBox.hidden = true; } }); }
    sendBox.textContent = ''; var card0 = el('div', 'fd-send-card'), head = el('div', 'fd-send-head'); head.appendChild(el('strong', '', 'Переслать другу'));
    var x = el('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', function () { sendBox.hidden = true; }); head.appendChild(x); card0.appendChild(head);
    var list = el('div', 'fd-send-list'); list.id = 'fdSendList'; list.appendChild(el('p', 'fd-send-note', 'Загружаю…')); card0.appendChild(list);
    var out = el('button', 'fd-send-out', p.vurl ? 'В другое приложение: TikTok, мессенджеры' : 'В другое приложение'); out.type = 'button'; out.id = 'fdSendOut';
    out.addEventListener('click', function () { sendBox.hidden = true; if (p.vurl) { shareVideo(title, p.vurl, url); } else { share(title, url); } }); card0.appendChild(out);
    sendBox.appendChild(card0); sendBox.hidden = false;
    SRV.chats().then(function (chats) {
      list.textContent = '';
      if (!chats.length) { list.appendChild(el('p', 'fd-send-note', 'Чатов пока нет. Напишите человеку с его страницы, и он появится здесь.')); return; }
      chats.slice(0, 30).forEach(function (ch) {
        var r = el('button', 'fd-send-row'); r.type = 'button'; var a = el('span', 'fd-send-ava'), o = ch.other || {};
        if (o.photo) { var im = el('img'); im.src = o.photo; im.alt = ''; a.appendChild(im); } else { a.textContent = (o.name || '?').charAt(0).toUpperCase(); }
        var t = el('span', 'fd-send-t'); t.appendChild(el('b', '', o.name || 'Человек')); if (o.handle) { t.appendChild(el('small', '', '@' + o.handle)); } r.appendChild(a); r.appendChild(t); r.appendChild(el('i', 'fd-send-go', 'Отправить'));
        r.addEventListener('click', function () {
          if (r.disabled) { return; } r.disabled = true;
          SRV.sendMessage(ch.id, '📌 ' + title + '\n' + plink(p)).then(function () { r.classList.add('done'); r.querySelector('.fd-send-go').textContent = 'Отправлено'; if (window.APP_SAM) { window.APP_SAM.toast('Отправлено: ' + (o.name || 'человеку')); } })
            .catch(function (e) { r.disabled = false; if (window.APP_SAM) { window.APP_SAM.toast((e && e.message) || 'Не получилось отправить. Проверьте связь.'); } });
        });
        list.appendChild(r);
      });
    }).catch(function () { list.textContent = ''; list.appendChild(el('p', 'fd-send-note', 'Не получилось загрузить чаты. Проверьте связь.')); });
  }
  function spread(c, p, title) {
    var me = load('me.profile', {}) || {}, base = window.location.href.split('?')[0].split('#')[0];
    var url = promos[p.id] && me.handle ? base + '?ref=' + encodeURIComponent(me.handle) + '&p=' + encodeURIComponent(p.id) : plink(p);
    sendSheet(p, title, url);
    if (feedOff || !SRV.sharePost) { return; }
    bump(p.id, 'shares', null, true); paintCounts(c);
    SRV.sharePost(p.id).then(function (n) { if (typeof n === 'number') { counts[p.id].shares = n; paintCounts(c); } }).catch(function () { /* счётчик не главное */ });
  }
  /* двойное касание по публикации — лайк, как в TikTok; по кнопкам не срабатывает */
  var lastTap = { t: 0, c: null };
  list.addEventListener('pointerup', function (e) {
    var c = e.target.closest('.fd-post'); if (!c || e.target.closest('button, a, input')) { lastTap.t = 0; return; }
    var now = Date.now();
    if (lastTap.c === c && now - lastTap.t < 320) { lastTap.t = 0; var id = c.getAttribute('data-post'), p = postsById[id]; if (p) { like(c, p, true); } return; }
    lastTap = { t: now, c: c };
  });
  /* ---------- комментарии: шторка снизу ---------- */
  var sheetPost = null, sheetCard = null;
  function ago2(iso) { return ago(iso); }
  function openComments(c, p) {
    if (feedOff) { toast('Комментарии включатся после обновления базы.'); return; }
    sheetPost = p; sheetCard = c; $('fdSheetList').textContent = ''; $('fdSheetList').appendChild(el('p', 'fd-sheet-empty', 'Загружаю…'));
    $('fdSheetTitle').textContent = 'Комментарии'; $('fdSheet').hidden = false; $('fdSheetIn').value = '';
    SRV.comments(p.id).then(function (l) { if (sheetPost !== p) { return; } if (l === null) { feedOff = true; $('fdSheet').hidden = true; toast('Комментарии включатся после обновления базы.'); return; } drawComments(l); })
      .catch(function () { $('fdSheetList').textContent = ''; $('fdSheetList').appendChild(el('p', 'fd-sheet-empty', 'Нет связи. Комментарии появятся, когда связь вернётся.')); });
  }
  function closeComments() { $('fdSheet').hidden = true; sheetPost = null; sheetCard = null; }
  function drawComments(l) {
    var box = $('fdSheetList'), me = load('me.profile', {}) || {}, myPost = sheetPost && mine.indexOf(sheetPost.id) >= 0; box.textContent = '';
    $('fdSheetTitle').textContent = 'Комментарии' + (l.length ? ' · ' + l.length : '');
    if (!l.length) { box.appendChild(el('p', 'fd-sheet-empty', 'Пока никто не написал. Будьте первым — по-доброму.')); return; }
    l.forEach(function (k) {
      var r = el('div', 'fd-cm'), who = k.who || { name: 'Человек', photo: '' }, canGo = !!(who.id && window.APP_ME), ava = el(canGo ? 'button' : 'span', 'fd-cm-ava');
      if (canGo) { ava.type = 'button'; ava.setAttribute('aria-label', 'Страница: ' + (who.name || 'человек')); }
      if (who.photo) { var im = el('img'); im.src = who.photo; im.alt = ''; ava.appendChild(im); } else { ava.textContent = String(who.name || '?').charAt(0).toUpperCase(); }
      var t = el('div', 'fd-cm-t'); var h = el('div', 'fd-cm-h'); var nmB = el('strong', canGo ? 'fd-cm-go' : '', who.name || 'Человек'); h.appendChild(nmB); h.appendChild(el('span', '', ago2(k.created_at)));
      if (canGo) { var goPage = function () { var own = me.id && who.id === me.id; closeComments(); if (own) { go('me'); } else { leave(); window.APP_ME.show(who); } }; ava.addEventListener('click', goPage); nmB.setAttribute('role', 'link'); nmB.tabIndex = 0; nmB.addEventListener('click', goPage); } t.appendChild(h); t.appendChild(el('p', '', k.body));
      var mineC = me.id && k.person === me.id, act = el('button', 'fd-cm-act', mineC || myPost ? 'Удалить' : 'Пожаловаться'); act.type = 'button';
      act.addEventListener('click', function () {
        if (mineC || myPost) { twice(act, 'Коснитесь ещё раз, чтобы удалить комментарий.', function () { SRV.removeComment(k.id).then(function (okk) { if (okk) { r.remove(); bumpC(-1); } }).catch(function () { toast('Не удалилось: нет связи.'); }); }); }
        else { twice(act, 'Коснитесь ещё раз, чтобы пожаловаться на комментарий.', function () { SRV.reportComment(k.id).then(function () { r.remove(); toast('Спасибо. Вы больше не увидите этот комментарий.'); }).catch(function () { toast('Не отправилось: нет связи.'); }); }); }
      });
      t.appendChild(act); r.appendChild(ava); r.appendChild(t); box.appendChild(r);
    });
    box.scrollTop = box.scrollHeight;
  }
  function bumpC(d) { if (!sheetPost) { return; } var k = counts[sheetPost.id] = counts[sheetPost.id] || { likes: 0, saves: 0, shares: 0, comments: 0 }; k.comments = Math.max(0, (k.comments || 0) + d); if (sheetCard) { paintCounts(sheetCard); } }
  $('fdSheetVeil').addEventListener('click', closeComments); $('fdSheetClose').addEventListener('click', closeComments);
  $('fdSheetForm').addEventListener('submit', function (e) {
    e.preventDefault(); var v = $('fdSheetIn').value.trim(); if (!v || !sheetPost) { return; }
    var me = load('me.profile', {}) || {}; if (!me.handle) { closeComments(); toast('Чтобы писать комментарии, заполните свою страницу.'); fromFeed = true; go('me'); if (window.APP_ME && window.APP_ME.edit) { window.APP_ME.edit(); } return; }
    $('fdSheetSend').disabled = true; var post = sheetPost;
    SRV.addComment(post.id, v).then(function () { $('fdSheetIn').value = ''; bumpC(1); return SRV.comments(post.id); }).then(function (l) { if (l && sheetPost === post) { drawComments(l); } })
      .catch(function (err) { toast(err && /грубые|Слишком много/.test(err.message) ? err.message : 'Не отправилось: нет связи.'); })
      .then(function () { $('fdSheetSend').disabled = false; });
  });

  /* ---------- акции и купоны ---------- */
  var promos = {}, boosts = {}, promoOff = false;
  var ROCKET = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c3 2 4.500 5.500 4.500 9.500l-2 3h-5l-2-3C7.500 8.500 9 5 12 3z"></path><path d="M9.500 15.500L7 19l3-.5M14.500 15.500L17 19l-3-.5M12 9.500h.01"></path></svg>';
  /* ссылка от друга: ?ref=имя — запоминаем на неделю, чтобы он получил скидку, когда мы купим */
  (function () { var m = /[?&]ref=([a-z0-9_]{4,20})/i.exec(window.location.search); if (m) { save('feed.ref', { h: m[1].toLowerCase(), t: Date.now() }); } }());
  function refName() { var r = load('feed.ref', null), me = load('me.profile', {}) || {}; return r && Date.now() - r.t < 7 * 86400000 && r.h !== me.handle ? r.h : ''; }
  function money(n, cur) { return String(Math.round(+n * 100) / 100).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + (cur || ''); }
  function dayText(iso) { var d = new Date(iso), M = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']; return d.getDate() + ' ' + M[d.getMonth()]; }
  function loadPromos(ids) {
    if (!SRV.promoInfo) { return; }
    var pids = pool.filter(function (x) { return x.promo; }).map(function (x) { return x.id; });
    var a = pids.length ? SRV.promoInfo(pids) : Promise.resolve({}), b = SRV.postBoosts(ids);
    Promise.all([a.catch(function () { return {}; }), b.catch(function () { return {}; })]).then(function (r) {
      if (r[0] === null || r[1] === null) { promoOff = true; Array.prototype.forEach.call(document.querySelectorAll('.fd-tt [aria-label="Поднять"]'), function (n) { n.hidden = true; }); }
      promos = r[0] || {}; boosts = r[1] || {};
      pool.forEach(function (x) { if (promos[x.id]) { paintPromo(x.el, promos[x.id]); } paintBoost(x); });
      var up = pool.filter(function (x) { return boosts[x.id] && boosts[x.id].up; });
      if (up.length) { pool = up.slice(0, 2).concat(pool.filter(function (x) { return up.slice(0, 2).indexOf(x) < 0; })); if (tab === 'all' && !savedMode && list.scrollTop < 40) { render(); } }
    });
  }
  function paintBoost(x) {
    var b = boosts[x.id] || {}; x.el.classList.toggle('fd-color', !!b.color);
    var who = x.el.querySelector('.fd-who'); if (!who) { return; } var t = who.querySelector('.fd-urgent');
    if (b.urgent && !t) { who.appendChild(el('span', 'fd-tag fd-urgent', 'Срочно')); } else if (!b.urgent && t) { t.remove(); }
  }
  function paintPromo(c, m) {
    var t = c.querySelector('.fd-text'); if (!t) { return; }
    var old = c.querySelector('.fd-promo-box'); if (old) { old.remove(); } var oldB = c.querySelector('.fd-badge'); if (oldB) { oldB.remove(); }
    var pct = Math.round((m.old_price - m.new_price) / m.old_price * 100), left = Math.max(0, m.max_coupons - m.taken), ended = new Date(m.ends_at) <= new Date();
    c.appendChild(el('span', 'fd-badge', '−' + pct + '%'));
    var box = el('div', 'fd-promo-box'), pr = el('div', 'fd-pp'); pr.appendChild(el('s', '', money(m.old_price, m.cur))); pr.appendChild(el('strong', '', money(m.new_price, m.cur))); pr.appendChild(el('em', '', 'вы экономите ' + money(m.old_price - m.new_price, m.cur))); box.appendChild(pr);
    box.appendChild(el('div', 'fd-pmeta', ended ? 'Акция закончилась' : 'Осталось ' + left + ' из ' + m.max_coupons + ' купонов · взяли ' + m.taken + ' · до ' + dayText(m.ends_at)));
    var bar = el('div', 'fd-pbar'), fill = el('i'); fill.style.width = Math.min(100, Math.round(m.taken / m.max_coupons * 100)) + '%'; bar.appendChild(fill); box.appendChild(bar);
    var id = c.getAttribute('data-post'), btn;
    if (m.my_code) { btn = action(m.my_used ? 'Купон использован' : 'Ваш купон: ' + m.my_code, function () { coupons(); }, !m.my_used); btn.classList.add('fd-code'); }
    else if (mine.indexOf(id) >= 0) { btn = null; box.appendChild(el('div', 'fd-pmeta', 'Это ваша акция. Купоны гасите в разделе «Я» → «Погасить купон».')); }
    else if (ended || !left) { btn = action(ended ? 'Акция закончилась' : 'Купоны закончились', function () {}, false); btn.disabled = true; }
    else { btn = action('Взять купон · −' + money(m.old_price - m.new_price, m.cur), function () { takeCoupon(c, id); }, true); }
    if (btn) { box.appendChild(btn); }
    if (m.friend_pct && !ended) { box.appendChild(el('div', 'fd-pmeta', 'Позовите друга по ссылке «Поделиться» — когда он купит, вы получите −' + m.friend_pct + '%.')); }
    var btns = t.querySelector('.fd-btns'); t.insertBefore(box, btns || null);
    /* цена и срок уже в блоке акции — повторять их выше не нужно */
    ['.fd-price', '.fd-facts'].forEach(function (q) { var n = t.querySelector(q); if (n && n.parentNode === t) { n.hidden = true; } });
  }
  function takeCoupon(c, id) {
    var me = load('me.profile', {}) || {}; if (!me.handle) { toast('Чтобы взять купон, заполните свою страницу: имя и @имя.'); fromFeed = true; go('me'); if (window.APP_ME && window.APP_ME.edit) { window.APP_ME.edit(); } return; }
    SRV.takeCoupon(id, refName()).then(function (code) {
      var m = promos[id]; m.my_code = code; m.taken += 1; paintPromo(c, m);
      toast('Купон ваш: ' + code + '. Покажите код продавцу — он в разделе «Я» → «Мои купоны».');
    }).catch(function (e) { toast(e && e.noFn ? 'Акции включатся после обновления базы.' : (e && /закончил|вашего дела|нет/.test(e.message) ? e.message : 'Купон не получился: нет связи.')); });
  }
  /* ---------- всплывающее окно снизу: купоны, погашение, поднятие ---------- */
  function pop(title) {
    var o = $('fdPop'); if (!o) { o = el('div', 'fd-sheet'); o.id = 'fdPop'; o.setAttribute('role', 'dialog'); var v = el('button', 'fd-sheet-veil'); v.type = 'button'; v.setAttribute('aria-label', 'Закрыть'); v.addEventListener('click', popClose); o.appendChild(v); var bx = el('div', 'fd-sheet-box'); var h = el('div', 'fd-sheet-head'); h.appendChild(el('strong', '', '')); var x = el('button', 'fd-tool'); x.type = 'button'; x.id = 'fdPopClose'; x.setAttribute('aria-label', 'Закрыть'); x.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>'; x.addEventListener('click', popClose); h.appendChild(x); bx.appendChild(h); var b2 = el('div', 'fd-sheet-list fd-pop'); b2.id = 'fdPopBody'; bx.appendChild(b2); o.appendChild(bx); document.body.appendChild(o); }
    o.querySelector('.fd-sheet-head strong').textContent = title; $('fdPopBody').textContent = ''; o.hidden = false; return $('fdPopBody');
  }
  function popClose() { var o = $('fdPop'); if (o) { o.hidden = true; } }
  function coupons() {
    var b = pop('Мои купоны'); b.appendChild(el('p', 'fd-sheet-empty', 'Загружаю…'));
    SRV.myCoupons().then(function (l) {
      b.textContent = ''; if (l === null) { b.appendChild(el('p', 'fd-sheet-empty', 'Купоны включатся после обновления базы.')); return; }
      var by = {}; l.forEach(function (k) { if (k.used_at && k.saved) { var c = k.cur || 'TMT'; by[c] = (by[c] || 0) + +k.saved; } });   // разные валюты не складываем
      var pig = el('div', 'cp-pig'); pig.appendChild(el('span', '', 'Вы сэкономили с DaiFu')); pig.appendChild(el('strong', '', Object.keys(by).map(function (c) { return money(by[c], c); }).join(' + ') || money(0, window.APP_REGION.cur()))); b.appendChild(pig);
      if (!l.length) { b.appendChild(el('p', 'fd-sheet-empty', 'Купонов пока нет. Загляните во вкладку «Акции» в ленте.')); return; }
      l.forEach(function (k) {
        var r = el('div', 'cp-row' + (k.used_at ? ' used' : '')), t = el('div', 'cp-t');
        t.appendChild(el('strong', '', k.reward ? '−' + k.pct + '% за друга · ' + (k.shop_name || '') : (k.title || 'Акция')));
        t.appendChild(el('span', '', k.reward ? 'На следующую покупку' : (k.shop_name || '') + ' · ' + money(k.new_price, k.cur) + ' вместо ' + money(k.old_price, k.cur)));
        t.appendChild(el('span', '', k.used_at ? 'Использован' + (k.saved ? ' · сэкономили ' + money(k.saved, k.cur) : '') : 'Действует до ' + dayText(k.expires_at)));
        r.appendChild(t); r.appendChild(el('span', 'cp-code', k.code)); b.appendChild(r);
      });
      b.appendChild(el('p', 'fd-sheet-rule', 'Покажите код продавцу. Он вводит его у себя, и скидка ваша.'));
    }).catch(function () { b.textContent = ''; b.appendChild(el('p', 'fd-sheet-empty', 'Нет связи. Купоны появятся, когда связь вернётся.')); });
  }
  function redeem() {
    var shops = window.APP_BIZ ? window.APP_BIZ.work(true) : [], b = pop('Погасить купон'), shop = shops[0] ? shops[0].id : null;
    if (!shops.length) { b.appendChild(el('p', 'fd-sheet-empty', 'Гасить купоны может владелец страницы для работы.')); return; }
    if (shops.length > 1) { var w = el('div', 'po-opts tight'); shops.forEach(function (x) { var o = el('button', 'po-opt' + (x.id === shop ? ' on' : ''), x.name); o.type = 'button'; o.addEventListener('click', function () { shop = x.id; Array.prototype.forEach.call(w.children, function (n) { n.classList.toggle('on', n === o); }); }); w.appendChild(o); }); b.appendChild(w); }
    var f = el('form', 'fd-sheet-form'), i = el('input'); i.id = 'cpCode'; i.maxLength = 6; i.autocomplete = 'off'; i.placeholder = 'Код купона, 6 знаков'; i.style.textTransform = 'uppercase'; var go2 = el('button', '', 'OK'); go2.type = 'submit'; f.appendChild(i); f.appendChild(go2); b.appendChild(f);
    var res = el('div', 'cp-res'); b.appendChild(res);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var v = i.value.trim().toUpperCase(); if (v.length !== 6) { res.className = 'cp-res bad'; res.textContent = 'В коде 6 знаков.'; return; }
      go2.disabled = true; res.className = 'cp-res'; res.textContent = 'Проверяю…';
      SRV.redeemCoupon(v, shop).then(function (r) {
        res.className = 'cp-res good'; res.textContent = r && r.reward ? 'Купон за друга: скидка −' + r.pct + '% на эту покупку.' : 'Купон погашен. «' + ((r && r.title) || 'Акция') + '»: скидка ' + money(r && r.saved, r && r.cur) + '.'; i.value = '';
      }).catch(function (err) { res.className = 'cp-res bad'; res.textContent = err && err.noFn ? 'Купоны включатся после обновления базы.' : (err && /купон|Купон|Срок|дела/.test(err.message) ? err.message : 'Нет связи. Попробуйте ещё раз.'); })
        .then(function () { go2.disabled = false; });
    });
    window.setTimeout(function () { i.focus(); }, 60);
  }
  var PAY = (window.APP_CONFIG && window.APP_CONFIG.payInfo) || 'Оплата по счёту от владельца приложения: реквизиты пришлёт оператор.';
  function boostSheet(p) {
    var b = pop('Продвинуть публикацию'), NAMES = { up: ['Поднять наверх', 'Первым в ленте «Для вас»'], color: ['Выделить цветом', 'Золотая рамка — заметнее в ленте'], urgent: ['Пометка «Срочно»', 'Красная метка рядом с именем'] };
    b.appendChild(el('p', 'fd-sheet-empty', 'Загружаю цены…'));
    SRV.boostPrices().then(function (l) {
      b.textContent = ''; if (l === null) { b.appendChild(el('p', 'fd-sheet-empty', 'Продвижение включится после обновления базы.')); return; }
      ['up', 'color', 'urgent'].forEach(function (k) {
        var x = l.filter(function (y) { return y.kind === k; })[0]; if (!x) { return; }
        var r = el('button', 'bo-row'); r.type = 'button'; var t = el('span', 'bo-t'); t.appendChild(el('strong', '', NAMES[k][0])); t.appendChild(el('span', '', NAMES[k][1] + ' · ' + x.days + ' ' + (x.days === 1 ? 'день' : (x.days < 5 ? 'дня' : 'дней')))); r.appendChild(t); r.appendChild(el('em', '', money(x.price, x.cur)));
        r.addEventListener('click', function () {
          r.disabled = true;
          SRV.orderBoost(p.id, k).then(function (oid) { payBoost(b, oid, NAMES[k][0], x); })
            .catch(function (e) { r.disabled = false; toast(e && e.noFn ? 'Продвижение включится после обновления базы.' : 'Заявка не отправилась: нет связи.'); });
        });
        b.appendChild(r);
      });
      b.appendChild(el('p', 'fd-sheet-rule', 'Платите только за выбранное: из кошелька сразу или через оператора.'));
    });
  }
  /* ---------- кошелёк: баланс в манатах, пополнение через оператора, оплата продвижения ---------- */
  var WICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 016.5 5H18v3"/><path d="M4 7.5V17a2 2 0 002 2h13a1 1 0 001-1V9a1 1 0 00-1-1H6.5A2.5 2.5 0 014 5.5"/><circle cx="16" cy="13.5" r="1.2"/></svg>';
  function txName(t) { return { topup: 'Пополнение', boost: 'Продвижение', refund: 'Возврат', bonus: 'Подарок' }[t.kind] || 'Операция'; }
  function payBoost(b, oid, name, x) {
    b.textContent = '';
    b.appendChild(el('p', 'bo-done', 'Заявка: «' + name + '», ' + money(x.price, x.cur) + '.'));
    var box = el('div', 'wl-pay'); box.appendChild(el('p', 'fd-sheet-empty', 'Проверяю кошелёк…')); b.appendChild(box);
    var viaOp = el('p', 'fd-sheet-rule', 'Или через оператора: ' + PAY + ' После оплаты публикация продвинется сама.'); b.appendChild(viaOp);
    if (x.cur !== 'TMT' || !SRV.walletMe) { box.textContent = ''; return; }
    SRV.walletMe().then(function (w) {
      box.textContent = ''; var bal = +w.balance;
      if (bal >= +x.price) {
        var go = el('button', 'wl-main', 'Оплатить из кошелька · ' + money(x.price, 'TMT')); go.type = 'button'; go.id = 'wlPayBoost';
        box.appendChild(go); box.appendChild(el('p', 'wl-note', 'На счету ' + money(bal, 'TMT') + '. Включится сразу.'));
        go.addEventListener('click', function () {
          go.disabled = true; go.textContent = 'Оплачиваю…';
          SRV.boostPayWallet(oid).then(function (left) {
            b.textContent = ''; b.appendChild(el('p', 'bo-done', 'Готово: «' + name + '» включено на ' + x.days + ' ' + (x.days === 1 ? 'день' : (x.days < 5 ? 'дня' : 'дней')) + '.'));
            b.appendChild(el('p', 'wl-note', 'В кошельке осталось ' + money(left, 'TMT') + '.')); loadedAt = 0; refresh();
          }).catch(function (e) { go.disabled = false; go.textContent = 'Оплатить из кошелька · ' + money(x.price, 'TMT'); toast(e && /Не хватает|оплачена|оператора/.test(e.message) ? e.message : 'Оплата не прошла: нет связи. Деньги не списаны.'); });
        });
      } else {
        box.appendChild(el('p', 'wl-note', 'В кошельке ' + money(bal, 'TMT') + ' — не хватает ' + money(+x.price - bal, 'TMT') + '.'));
        var up = el('button', 'wl-main ghost', 'Пополнить кошелёк'); up.type = 'button'; up.addEventListener('click', function () { topup(Math.max(20, Math.ceil(+x.price - bal))); }); box.appendChild(up);
      }
    }).catch(function () { box.textContent = ''; });
  }
  function wallet() {
    var b = pop('Кошелёк'); b.appendChild(el('p', 'fd-sheet-empty', 'Загружаю…'));
    SRV.walletMe().then(function (w) {
      b.textContent = '';
      var top = el('div', 'wl-top'), ic = el('span', 'wl-ic'); ic.innerHTML = WICON; top.appendChild(ic);
      var sum = el('div', 'wl-sum'); sum.appendChild(el('span', '', 'На счету')); var big = el('strong', '', money(w.balance, 'TMT')); big.id = 'wlBalance'; sum.appendChild(big); top.appendChild(sum); b.appendChild(top);
      var add = el('button', 'wl-main', 'Пополнить'); add.type = 'button'; add.id = 'wlAdd'; add.addEventListener('click', function () { topup(); });
      /* деньги принимает оператор в манатах: в других странах пополнить пока нельзя, и кнопка не должна обещать лишнего */
      b.appendChild(window.APP_REGION.cur() === 'TMT' ? add : el('p', 'fd-sheet-rule', 'Пополнение в вашей стране пока недоступно. Публиковать объявления можно бесплатно.'));
      (w.wait || []).forEach(function (t) {
        var r = el('div', 'wl-wait'), tt = el('div', 'wl-t'); tt.appendChild(el('strong', '', '+' + money(t.amount, 'TMT') + ' · ждёт оператора')); tt.appendChild(el('span', '', (t.method === 'cash' ? 'Наличными' : 'Переводом') + ' · ' + dayText(t.created_at))); r.appendChild(tt);
        var c = el('button', 'wl-x', 'Отменить'); c.type = 'button'; c.addEventListener('click', function () { if (!c.dataset.sure) { c.dataset.sure = '1'; c.textContent = 'Точно?'; return; } c.disabled = true; SRV.topupCancel(t.id).then(function () { wallet(); }).catch(function () { c.disabled = false; toast('Нет связи.'); }); }); r.appendChild(c);
        b.appendChild(r);
      });
      b.appendChild(el('h3', 'wl-h', 'История'));
      if (!(w.tx || []).length) { b.appendChild(el('p', 'fd-sheet-empty', 'Операций пока нет.')); }
      (w.tx || []).forEach(function (t) {
        var r = el('div', 'wl-tx'), tt = el('div', 'wl-t'); tt.appendChild(el('strong', '', txName(t))); tt.appendChild(el('span', '', (t.note ? t.note + ' · ' : '') + dayText(t.created_at))); r.appendChild(tt);
        r.appendChild(el('em', +t.amount > 0 ? 'plus' : 'minus', (+t.amount > 0 ? '+' : '−') + money(Math.abs(+t.amount), ''))); b.appendChild(r);
      });
      b.appendChild(el('p', 'fd-sheet-rule', 'Кошелёк — для продвижения публикаций. Баланс меняется только при пополнении и оплате; всё видно в истории.'));
    }).catch(function (e) { b.textContent = ''; b.appendChild(el('p', 'fd-sheet-empty', e && e.noFn ? 'Кошелёк включится после обновления базы.' : 'Нет связи. Попробуйте позже.')); });
  }
  function topup(want) {
    var b = pop('Пополнить кошелёк'), amount = want || 50, method = 'cash';
    var opts = el('div', 'po-opts tight wl-amounts'), inp = el('input', 'wl-in'); inp.id = 'wlAmount'; inp.type = 'number'; inp.inputMode = 'decimal'; inp.min = '5'; inp.max = '10000'; inp.placeholder = 'Своя сумма'; 
    var res = el('div', 'cp-res');
    function mark() { res.textContent = ''; Array.prototype.forEach.call(opts.children, function (o) { o.classList.toggle('on', +o.dataset.v === amount); }); }
    [20, 50, 100, 200].forEach(function (v) { var o = el('button', 'po-opt', v + ' TMT'); o.type = 'button'; o.dataset.v = v; o.addEventListener('click', function () { amount = v; inp.value = ''; mark(); }); opts.appendChild(o); });
    if ([20, 50, 100, 200].indexOf(amount) < 0) { inp.value = amount; }
    inp.addEventListener('input', function () { amount = +inp.value || 0; mark(); });
    b.appendChild(el('p', 'wl-lbl', 'Сумма')); b.appendChild(opts); b.appendChild(inp); mark();
    var ms = el('div', 'po-opts tight'); [['cash', 'Наличными'], ['bank', 'Переводом']].forEach(function (m) { var o = el('button', 'po-opt' + (m[0] === method ? ' on' : ''), m[1]); o.type = 'button'; o.addEventListener('click', function () { method = m[0]; Array.prototype.forEach.call(ms.children, function (z) { z.classList.toggle('on', z === o); }); }); ms.appendChild(o); });
    b.appendChild(el('p', 'wl-lbl', 'Как отдадите деньги')); b.appendChild(ms);
    var go = el('button', 'wl-main', 'Отправить заявку'); go.type = 'button'; go.id = 'wlSend'; b.appendChild(go); b.appendChild(res);
    b.appendChild(el('p', 'fd-sheet-rule', PAY + ' Баланс пополнится, когда оператор подтвердит, что деньги получены.'));
    go.addEventListener('click', function () {
      if (!(amount >= 5 && amount <= 10000)) { res.className = 'cp-res bad'; res.textContent = 'Сумма от 5 до 10 000 TMT.'; return; }
      go.disabled = true; res.className = 'cp-res'; res.textContent = 'Отправляю…';
      SRV.topupRequest(amount, method).then(function () {
        b.textContent = ''; b.appendChild(el('p', 'bo-done', 'Заявка на ' + money(amount, 'TMT') + ' отправлена.'));
        b.appendChild(el('p', 'fd-sheet-rule', PAY + ' Как только оператор подтвердит, деньги появятся в кошельке.'));
        var back = el('button', 'wl-main ghost', 'К кошельку'); back.type = 'button'; back.addEventListener('click', wallet); b.appendChild(back);
      }).catch(function (e) { go.disabled = false; res.className = 'cp-res bad'; res.textContent = e && e.noFn ? 'Кошелёк включится после обновления базы.' : (e && /заявки|Сумма|сумм/.test(e.message) ? e.message : 'Нет связи. Заявка не отправлена.'); });
    });
  }
  var postsById = {};
  var DEMO = { shops: [{ id: 'd1', name: 'Кафе «Айна»', kind: 'cafe', city: 'Ашхабад', area: 'Мир 2', about: 'Сегодня плов на углях. Столики до 21:00.', items: [{ t: 'Плов', p: '30' }, { t: 'Манты', p: '25' }], photo: '' }],
    people: [{ id: 'd2', handle: 'selbi', name: 'Сельби', city: 'Ашхабад', about: 'Закат над Копетдагом сегодня.', tags: [], photo: '' }] };
  function refresh() {
    loadedAt = Date.now();
    if (!ONLINE) { draw(DEMO); Array.prototype.slice.call(list.querySelectorAll('.fd-who')).forEach(function (w) { w.appendChild(el('span', 'fd-tag', 'Пример')); }); return; }
    if (!list.children.length) { list.appendChild(el('p', 'fd-wait', 'Загружаю ленту…')); }
    Promise.all([SRV.feed(), SRV.posts().catch(function () { return null; }), SRV.shops().catch(function () { return []; }), SRV.myCard ? SRV.myCard().catch(function () { return null; }) : null, SRV.feedMedia()]).then(function (x) {
      var d = x[0]; if (x[1]) { d.posts = x[1].list; d.mine = x[1].mine; d.postPeople = x[1].people; } if (x[2].length) { d.shops = x[2].slice(0, 30); x[2].forEach(function (q) { shopsById[q.id] = q; }); d.allShops = x[2]; } d.me = x[3]; d.media = x[4] || []; return d;
    }).then(function (d) { draw(d); (d.allShops || []).forEach(function (q) { shopsById[q.id] = q; }); }).catch(function () { loadedAt = 0; if (!list.querySelector('.fd-card')) { list.textContent = ''; list.appendChild(el('p', 'fd-wait', 'Нет связи с сервером. Лента появится, когда связь вернётся.')); } });
  }
  refresh();
  window.setInterval(function () { if (document.visibilityState === 'visible' && cur === 'feed' && Date.now() - loadedAt > 120000) { refresh(); } }, 30000);

  $('fdNew').addEventListener('click', function () { close(); window.APP_ADS.open(); });
  var heldPage = '';
  $('adClose').addEventListener('click', function () { $('adView').hidden = true; $('adBody').textContent = ''; adHeld = false; adUnder = ''; if (heldPage) { $(heldPage).hidden = false; heldPage = ''; } });

  /* Первое знакомство: сфера один раз сама раскрывает разделы. */
  /* в автоматических проверках знакомство не мешает нажатиям, если проверка не просит его явно */
  if (!load('orb.told', false) && (!navigator.webdriver || load('orb.force', false))) {
    window.setTimeout(function () { if (orb.hidden || isOpen() || document.documentElement.classList.contains('web')) { return; } save('orb.told', true); open(); say('Это разделы. Коснитесь сферы ещё раз, чтобы сказать DaiFu.'); }, 1400);
  }

  /* Город объявления; страна добавляется, только если она не та, где живёт читатель. */
  function placeOf(p) { var c = ((p.facts || []).filter(function (x) { return x && x[0] === '_country'; })[0] || [])[1] || ''; return c && p.city && c !== window.APP_REGION.name() ? c + ', ' + p.city : (p.city || ''); }
  window.APP_FEED = { leave: leave, place: placeOf, refresh: refresh, go: go, open: open, close: close,
    /* после публикации: лента сверху и свежая */
    /* избранное плиткой: окно настроек на ноутбуке */
    /* открыть «Избранное» свежим: после того как человек что-то сохранил в другом разделе */
    showSaved: function () { savedMode = true; tabs(); render(); list.scrollTop = 0; },
    saved: function () { return saves.map(function (id) { return pool.filter(function (x) { return x.id === id && x.p; })[0]; }).filter(Boolean).map(function (x) { return x.p; }); },
    unsave: function (id) { var c = list.querySelector('[data-id="' + id + '"]') || document.createElement('div'); if (saves.indexOf(id) >= 0) { keep(c, { id: id }); if (savedMode) { render(); } } return Promise.resolve(); },
    fresh: function (t) { hideAll(); cur = 'feed'; if (t) { tab = t; save('feed.tab', t); savedMode = false; tabs(); } loadedAt = 0; refresh(); list.scrollTop = 0; },
    coupons: coupons, redeem: redeem, wallet: wallet, topup: topup,
    /* объявление, открытое с полки сообщества */
    /* открыть публикацию по её номеру: так открывается объявление, пересланное в чат */
    openId: function (id, under) {
      return SRV.posts('', '', id).then(function (d) {
        var p = d && (d.list || []).filter(function (x) { return x.id === id; })[0];
        if (!p) { if (window.APP_SAM) { window.APP_SAM.toast('Этого объявления уже нет.'); } return false; }
        window.APP_FEED.view(p, d); if (under && !$(under).hidden) { $(under).hidden = true; heldPage = under; } return true;
      }).catch(function () { if (window.APP_SAM) { window.APP_SAM.toast('Не получилось открыть. Проверьте связь.'); } return false; });
    },
    view: function (p, data) { (data.people || []).forEach(function (x) { peopleById[x.id] = x; }); (data.shops || []).forEach(function (x) { shopsById[x.id] = x; }); if (data.me) { peopleById[data.me.id] = data.me; } mine = data.mine || mine; if (data.list) { simSrc = data.list; } var c = postCard(p); if (!c) { return; } showAd(c, p); },
    price: function (p) {
      var fact = function (k) { return ((p.facts || []).filter(function (x) { return x && x[0] === k; })[0] || [])[1] || ''; }, sp = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
      var u = fact('_unit'), r = fact('_rng'), to = fact('_to'); if (typeof p.price !== 'number') { return ''; }
      /* зарплата «от — до»: границы хранятся в цене и в скрытой строке объявления */
      if (r) { return (r === 'both' && to ? sp(p.price) + '–' + sp(to) : (r === 'to' ? 'до ' : 'от ') + sp(p.price)) + ' ' + (p.cur || '') + (u && u !== 'от' ? ' ' + u : ''); }
      return (u === 'от' ? 'от ' : '') + sp(p.price) + ' ' + (p.cur || '') + (u && u !== 'от' ? ' ' + u : '');
    },
    ago: ago,
    /* экран, открытый из ленты, при закрытии возвращает в ленту */
    claim: function () { var f = fromFeed; fromFeed = false; if (f && adHeld) { adHeld = false; if (adUnder) { $(adUnder).hidden = false; adUnder = ''; } if ($('adBody').firstChild) { $('adView').hidden = false; } } else if (!f) { adHeld = false; adUnder = ''; } return f; } };
}());
