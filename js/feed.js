/* Главный экран: лента «Рядом» и сфера СЭМа с разделами на орбите.
   Первое касание сферы раскрывает разделы, второе включает микрофон. Нижней панели больше нет. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var orb = $('orb'), sphere = $('orbSphere'), veil = $('orbVeil'), hint = $('orbHint'), list = $('fdList');
  var planets = Array.prototype.slice.call(orb.querySelectorAll('.orb-pl'));
  var fromFeed = false, loadedAt = 0, cur = 'feed';
  function load(k, d) { try { var v = window.localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* память занята */ } }

  /* ---------- орбита ---------- */
  function isOpen() { return orb.classList.contains('open'); }
  function say(t) { hint.textContent = t || ''; hint.hidden = !t; }
  function open() {
    orb.classList.add('open'); sphere.setAttribute('aria-expanded', 'true'); sphere.setAttribute('aria-label', 'Сказать СЭМу');
    planets.forEach(function (p, i) { p.style.transitionDelay = (i * 0.04) + 's'; p.style.transform = 'translate(' + p.getAttribute('data-x') + 'px,' + p.getAttribute('data-y') + 'px) scale(1)'; p.classList.toggle('cur', p.getAttribute('data-go') === cur); });
    say('Ещё раз на сферу — сказать СЭМу');
  }
  function close() {
    orb.classList.remove('open'); sphere.setAttribute('aria-expanded', 'false'); sphere.setAttribute('aria-label', 'СЭМ: открыть разделы');
    planets.forEach(function (p) { p.style.transitionDelay = '0s'; p.style.transform = ''; }); say('');
  }
  sphere.addEventListener('click', function () {
    if (!isOpen()) { open(); return; }
    close(); $('dockMic').click();
  });
  veil.addEventListener('click', close);
  function hideAll() {
    if (window.APP_ME) { window.APP_ME.hide(); }
    if (window.APP_CHAT) { window.APP_CHAT.hide(); }
    ['deals', 'request', 'flow', 'comm', 'biz', 'bizView', 'assistant', 'post'].forEach(function (id) { var n = $(id); if (n) { n.hidden = true; } });
  }
  function go(where) {
    close(); cur = where; fromFeed = false; hideAll();
    if (where === 'feed') { if (Date.now() - loadedAt > 60000) { refresh(); } return; }
    if (where === 'comm') { window.APP_COMM.open(); return; }
    if (where === 'chats') { $('dockPeople').click(); return; }
    if (where === 'me') { $('meBtn').click(); }
  }
  planets.forEach(function (p) { p.addEventListener('click', function () { go(p.getAttribute('data-go')); }); });

  /* Сфера прячется там, где внизу своё поле или своя кнопка: чат, формы, разговор со СЭМом. */
  var HIDE = ['chat', 'meEdit', 'biz', 'request', 'flow', 'voiceSheet', 'assistant', 'post'];
  function sync() {
    var hide = HIDE.some(function (id) { var n = $(id); return n && !n.hidden; });
    orb.hidden = hide; if (hide) { close(); }
    document.documentElement.toggleAttribute('data-orb', !hide);
    var top = ['people', 'me', 'comm', 'deals'].filter(function (id) { var n = $(id); return n && !n.hidden; })[0];
    cur = top === 'people' ? 'chats' : (top || 'feed');
    sphere.classList.toggle('armed', $('dockMic').classList.contains('armed'));
    var news = $('dockPeople').classList.contains('news');
    planets.forEach(function (p) { if (p.getAttribute('data-go') === 'chats') { p.classList.toggle('news', news); } });
    sphere.classList.toggle('news', news || $('dockDeals').classList.contains('news'));
    $('fdDeals').classList.toggle('news', $('dockDeals').classList.contains('news'));
    var pic = $('meBtnPic'), me = $('orbMe'); if (pic && me) { me.innerHTML = pic.innerHTML; }
  }
  if (window.MutationObserver) {
    var mo = new MutationObserver(sync);
    HIDE.concat(['people', 'me', 'comm', 'deals']).forEach(function (id) { var n = $(id); if (n) { mo.observe(n, { attributes: true, attributeFilter: ['hidden'] }); } });
    ['dockMic', 'dockPeople', 'dockDeals'].forEach(function (id) { mo.observe($(id), { attributes: true, attributeFilter: ['class'] }); });
    mo.observe($('meBtnPic'), { childList: true, subtree: true, characterData: true });
  }
  sync();
  $('fdDeals').addEventListener('click', function () { close(); window.APP_DEALS.openList(); });

  /* ---------- лента ---------- */
  var TINTS = [['#0B2340', '#1F5C8C'], ['#2B1840', '#7A3E8C'], ['#3B1F0E', '#8A4A1C'], ['#0F2A26', '#1D7A66'], ['#2A1020', '#8C2F4F'], ['#14213D', '#3F51B5']];
  function tint(key) { var h = 0, s = String(key || ''); for (var i = 0; i < s.length; i += 1) { h = (h * 31 + s.charCodeAt(i)) % 997; } var t = TINTS[h % TINTS.length]; return 'linear-gradient(165deg,' + t[0] + ' 0%,' + t[1] + ' 55%,#05070F 100%)'; }
  function action(text, fn, main) { var b = el('button', 'fd-btn' + (main ? ' main' : ''), text); b.type = 'button'; b.addEventListener('click', function (e) { e.stopPropagation(); fn(); }); return b; }
  function share(title) {
    var url = window.location.href.split('?')[0].split('#')[0];
    if (navigator.share) { navigator.share({ title: title, text: title + ' — в приложении СЭМ', url: url }).catch(function () { /* человек передумал */ }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(function () { if (window.APP_SAM) { window.APP_SAM.toast('Ссылка на приложение скопирована.'); } }); }
  }
  function card(o) {
    var c = el('article', 'fd-card'); c.style.background = tint(o.key);
    if (o.photo) { var bg = el('div', 'fd-photo'); var im = el('img'); im.src = o.photo; im.alt = ''; im.decoding = 'async'; bg.appendChild(im); c.appendChild(bg); }
    var side = el('div', 'fd-side');
    var sh = el('button', 'fd-act'); sh.type = 'button'; sh.setAttribute('aria-label', 'Поделиться');
    sh.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5"></path></svg>';
    sh.addEventListener('click', function (e) { e.stopPropagation(); share(o.title); }); side.appendChild(sh); c.appendChild(side);
    var t = el('div', 'fd-text');
    var who = el('div', 'fd-who'); who.appendChild(el('span', '', o.title)); if (o.tag) { who.appendChild(el('span', 'fd-tag' + (o.gold ? ' gold' : ''), o.tag)); } t.appendChild(who);
    if (o.sub) { t.appendChild(el('div', 'fd-sub', o.sub)); }
    if (o.body) { t.appendChild(el('p', 'fd-body', o.body)); }
    if (o.lines && o.lines.length) { var ul = el('div', 'fd-lines'); o.lines.forEach(function (x) { var r = el('div', 'fd-line'); r.appendChild(el('span', '', x.t)); if (x.p) { r.appendChild(el('strong', '', 'от ' + x.p + ' ман.')); } ul.appendChild(r); }); t.appendChild(ul); }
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
  function peopleCard(list) {
    var c = el('article', 'fd-card fd-people'); c.style.background = tint('люди');
    var t = el('div', 'fd-text'); t.appendChild(el('div', 'fd-who', 'Новые люди в городе')); t.appendChild(el('div', 'fd-sub', 'Коснитесь, чтобы открыть страницу или написать'));
    var row = el('div', 'fd-faces');
    list.slice(0, 8).forEach(function (p) {
      var b = el('button', 'fd-face'); b.type = 'button';
      var pic = el('span', 'fd-face-pic'); if (p.photo) { var im = el('img'); im.src = p.photo; im.alt = ''; im.decoding = 'async'; pic.appendChild(im); } else { pic.textContent = (p.name || 'Я').charAt(0).toUpperCase(); }
      b.appendChild(pic); b.appendChild(el('span', '', p.name)); if (p.city) { b.appendChild(el('i', '', p.city)); }
      b.addEventListener('click', function () { fromFeed = true; window.APP_ME.show(p); }); row.appendChild(b);
    });
    t.appendChild(row); c.appendChild(t); return c;
  }
  function emptyCard() {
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
  function postCard(p) {
    var shop = p.shop ? shopsById[p.shop] : null, man = p.person ? peopleById[p.person] : null; if (!shop && !man) { return null; }
    var size = /_(\d+)x(\d+)\./.exec(p.photo) || [0, 3, 4], tp = topic(p.topic), btns = [];
    if (shop) { btns.push(action('Открыть страницу', function () { fromFeed = true; window.APP_BIZ.view(shop); }, true)); }
    else if (mine.indexOf(p.id) < 0) { btns.push(action('Написать', function () { fromFeed = true; window.APP_CHAT.openWith(man); }, true)); btns.push(action('Страница', function () { fromFeed = true; window.APP_ME.show(man); })); }
    var c = card({ key: p.id, photo: p.url, title: shop ? shop.name : man.name, tag: shop ? 'Дело' : '', gold: !!shop, sub: [tp.name, p.city, ago(p.created_at)].filter(Boolean).join(' · '), body: p.body, buttons: btns });
    c.classList.add('fd-post'); if (+size[1] > +size[2] * 1.15) { c.classList.add('wide'); }
    var side = c.querySelector('.fd-side');
    if (mine.indexOf(p.id) >= 0) {
      side.appendChild(sideBtn('Удалить публикацию', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5"></path></svg>', function (b) {
        twice(b, 'Коснитесь ещё раз, чтобы удалить публикацию.', function () { SRV.removePost(p).then(function () { c.remove(); if (window.APP_SAM) { window.APP_SAM.toast('Публикация удалена.'); } }).catch(function () { if (window.APP_SAM) { window.APP_SAM.toast('Не получилось удалить: нет связи.'); } }); });
      }));
    } else {
      side.appendChild(sideBtn('Пожаловаться', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V4M6 5h10l-1.500 3.500L16 12H6"></path></svg>', function (b) {
        twice(b, 'Коснитесь ещё раз, чтобы пожаловаться на публикацию.', function () { SRV.reportPost(p.id, '').then(function () { c.remove(); if (window.APP_SAM) { window.APP_SAM.toast('Спасибо. Вы больше не увидите эту публикацию, мы её проверим.'); } hide(p.id); }).catch(function () { if (window.APP_SAM) { window.APP_SAM.toast('Жалоба не отправилась: нет связи.'); } }); });
      }));
    }
    return c;
  }
  function hidden() { return load('feed.hidden', []); }
  function hide(id) { var h = hidden(); h.push(id); save('feed.hidden', h.slice(-200)); }

  /* дела и люди идут вперемешку, чтобы лента не была одним списком */
  function mix(a, b) { var out = [], i = 0; while (i < a.length || i < b.length) { if (i < a.length) { out.push(a[i]); } if (i < b.length) { out.push(b[i]); } i += 1; } return out; }
  function draw(data) {
    list.textContent = '';
    shopsById = {}; peopleById = {}; data.shops.forEach(function (x) { shopsById[x.id] = x; }); data.people.concat(data.postPeople || []).forEach(function (x) { peopleById[x.id] = x; });
    if (data.me) { peopleById[data.me.id] = data.me; }
    mine = data.mine || []; canPost = !!data.posts; $('fdNew').hidden = !canPost;
    var gone = hidden(), posts = (data.posts || []).filter(function (x) { return gone.indexOf(x.id) < 0; }).map(postCard).filter(Boolean);
    /* сначала публикации, потом страницы для работы, у которых публикаций в ленте нет */
    var seen = {}; (data.posts || []).forEach(function (x) { if (x.shop) { seen[x.shop] = 1; } });
    var cards = posts.concat(data.shops.filter(function (x) { return !seen[x.id]; }).map(shopCard));
    if (data.people.length) { cards.splice(Math.min(2, cards.length), 0, peopleCard(data.people)); }
    if (!cards.length) { cards = [emptyCard()]; }
    cards.forEach(function (c) { list.appendChild(c); });
    if (cards.length > 1) { list.appendChild(el('p', 'fd-end', 'Вы посмотрели всё рядом. Загляните позже.')); }
  }
  var DEMO = { shops: [{ id: 'd1', name: 'Кафе «Айна»', kind: 'cafe', city: 'Ашхабад', area: 'Мир 2', about: 'Сегодня плов на углях. Столики до 21:00.', items: [{ t: 'Плов', p: '30' }, { t: 'Манты', p: '25' }], photo: '' }],
    people: [{ id: 'd2', handle: 'selbi', name: 'Сельби', city: 'Ашхабад', about: 'Закат над Копетдагом сегодня.', tags: [], photo: '' }] };
  function refresh() {
    loadedAt = Date.now();
    if (!ONLINE) { draw(DEMO); Array.prototype.slice.call(list.querySelectorAll('.fd-who')).forEach(function (w) { w.appendChild(el('span', 'fd-tag', 'Пример')); }); return; }
    if (!list.children.length) { list.appendChild(el('p', 'fd-wait', 'Загружаю ленту…')); }
    Promise.all([SRV.feed(), SRV.posts().catch(function () { return null; }), SRV.shops().catch(function () { return []; }), SRV.myCard ? SRV.myCard().catch(function () { return null; }) : null]).then(function (x) {
      var d = x[0]; if (x[1]) { d.posts = x[1].list; d.mine = x[1].mine; d.postPeople = x[1].people; } if (x[2].length) { d.shops = x[2].slice(0, 30); x[2].forEach(function (q) { shopsById[q.id] = q; }); d.allShops = x[2]; } d.me = x[3]; return d;
    }).then(function (d) { draw(d); (d.allShops || []).forEach(function (q) { shopsById[q.id] = q; }); }).catch(function () { loadedAt = 0; if (!list.querySelector('.fd-card')) { list.textContent = ''; list.appendChild(el('p', 'fd-wait', 'Нет связи с сервером. Лента появится, когда связь вернётся.')); } });
  }
  refresh();
  window.setInterval(function () { if (document.visibilityState === 'visible' && cur === 'feed' && Date.now() - loadedAt > 120000) { refresh(); } }, 30000);

  /* ---------- новая публикация ---------- */
  var po = null, sending = false;
  function poInfo(t, warn) { var n = $('poInfo'); n.textContent = t || ''; n.hidden = !t; n.classList.toggle('warn', !!warn); }
  function poDraw() {
    var tp = $('poTopics'), who = $('poWho'); tp.textContent = ''; who.textContent = '';
    window.APP_COMM.topics().forEach(function (t) { var b = el('button', 'po-chip' + (po.topic === t.id ? ' on' : ''), t.name); b.type = 'button'; b.style.setProperty('--c', t.color); b.addEventListener('click', function () { po.topic = t.id; poDraw(); }); tp.appendChild(b); });
    po.from.forEach(function (f) { var b = el('button', 'po-chip' + (po.who === f.id ? ' on' : ''), f.name); b.type = 'button'; b.style.setProperty('--c', f.id ? '#E9D9A6' : '#7DD3FC'); b.addEventListener('click', function () { po.who = f.id; poDraw(); }); who.appendChild(b); });
    $('poWhoH').hidden = who.hidden = po.from.length < 2;
    $('poSend').disabled = !(po.blob && po.topic) || sending; $('poSend').textContent = sending ? 'Публикую…' : (!po.blob ? 'Сначала выберите фото' : (!po.topic ? 'Выберите тему' : 'Опубликовать'));
  }
  function poOpen() {
    var hasPage = !!(window.APP_ME && window.APP_ME.ready && window.APP_ME.ready()), shops = window.APP_BIZ ? window.APP_BIZ.pages() : [];
    if (!hasPage && !shops.length) { if (window.APP_SAM) { window.APP_SAM.toast('Сначала заполните свою страницу: имя и @имя. Так люди увидят, кто автор.'); } window.APP_ME.edit(); return; }
    var from = []; if (hasPage) { from.push({ id: '', name: 'От себя' }); } shops.forEach(function (x) { from.push({ id: x.id, name: x.name }); });
    po = { blob: null, w: 0, h: 0, topic: '', who: from[0].id, from: from }; sending = false;
    $('poText').value = ''; $('poPhotoIn').textContent = 'Выбрать фото'; $('poPhoto').classList.remove('has'); poInfo(''); close(); hideAll(); poDraw(); $('post').hidden = false; $('poBody').scrollTop = 0;
  }
  $('fdNew').addEventListener('click', poOpen);
  $('poBack').addEventListener('click', function () { $('post').hidden = true; });
  $('poPhoto').addEventListener('click', function () { $('poFile').click(); });
  $('poFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = ''; if (!f || !po) { return; }
    if (!/^image\//.test(f.type)) { poInfo('Это не фото. Видео появится позже.', true); return; }
    var url = URL.createObjectURL(f), img = new Image();
    img.onload = function () {
      var k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas'), q = [0.8, 0.7, 0.6, 0.5], i = 0;
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      (function next() { c.toBlob(function (b) { if (b && b.size > 1000000 && i < q.length - 1) { i += 1; next(); return; } if (!b || b.size > 1000000) { poInfo('Это фото слишком тяжёлое. Попробуйте другое.', true); return; }
        po.blob = b; po.w = c.width; po.h = c.height; var n = $('poPhotoIn'); n.textContent = ''; var im = el('img'); im.src = URL.createObjectURL(b); im.alt = 'Выбранное фото'; n.appendChild(im); $('poPhoto').classList.add('has'); poInfo(''); poDraw(); }, 'image/jpeg', q[i]); }());
    };
    img.onerror = function () { URL.revokeObjectURL(url); poInfo('Это фото не открылось. Попробуйте другое.', true); };
    img.src = url;
  });
  $('poSend').addEventListener('click', function () {
    if (!po || !po.blob || !po.topic || sending) { return; }
    sending = true; poDraw(); poInfo('');
    var hex = ''; for (var i = 0; i < 32; i += 1) { hex += Math.floor(Math.random() * 16).toString(16); }
    var city = ''; try { city = (JSON.parse(window.localStorage.getItem('me.profile') || '{}') || {}).city || ''; } catch (e) { city = ''; }
    var shop = po.who ? window.APP_BIZ.pages().filter(function (x) { return x.id === po.who; })[0] : null;
    SRV.createPost({ file: hex + '_' + po.w + 'x' + po.h + '.jpg', blob: po.blob, topic: po.topic, body: $('poText').value.trim(), shop: po.who || null, city: shop ? shop.city : city }).then(function () {
      sending = false; $('post').hidden = true; cur = 'feed'; loadedAt = 0; refresh(); list.scrollTop = 0; if (window.APP_SAM) { window.APP_SAM.toast('Опубликовано.'); }
    }).catch(function (e) {
      sending = false; poDraw(); var why = String((e && e.message) || '') + ' ' + String((e && e.code) || '');
      poInfo(/posts_limit|P0001/.test(why) ? 'Сегодня вы уже опубликовали 20 раз. Продолжите завтра.' : (/row-level|42501|23514/.test(why) ? 'Сервер не принял публикацию. Проверьте, что ваша страница заполнена.' : 'Нет связи с сервером. Фото и подпись на месте: нажмите «Опубликовать» ещё раз.'), true);
    });
  });

  /* Первое знакомство: сфера один раз сама раскрывает разделы. */
  /* в автоматических проверках знакомство не мешает нажатиям, если проверка не просит его явно */
  if (!load('orb.told', false) && (!navigator.webdriver || load('orb.force', false))) {
    window.setTimeout(function () { if (orb.hidden || isOpen()) { return; } save('orb.told', true); open(); say('Это разделы. Коснитесь сферы ещё раз, чтобы сказать СЭМу.'); }, 1400);
  }

  window.APP_FEED = { refresh: refresh, go: go, open: open, close: close,
    /* экран, открытый из ленты, при закрытии возвращает в ленту */
    claim: function () { var f = fromFeed; fromFeed = false; return f; } };
}());
